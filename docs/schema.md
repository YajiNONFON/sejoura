# Séjoura · Schéma de données (M0, proposition à valider)

Schéma PostgreSQL : `sejoura` (non exposé par la Data API ; droits retirés à `anon` et `authenticated`).
Deux rôles PostgreSQL : `sejoura_migrator` (migrations) et `sejoura_app` (exécution, limité au schéma `sejoura`, **sans UPDATE ni DELETE sur `AuditLog`, `Payment`**).
Extensions : `pgcrypto` (uuid), `btree_gist` (contrainte d'exclusion).

## Conventions
- `id` : `uuid`, défaut `gen_random_uuid()`. `createdAt`, `updatedAt` : `timestamptz` (UTC).
- Montants : `integer` en FCFA (aucun décimal).
- Dates de séjour (`arrival`, `departure`) : type `date` = jour calendaire de l'hôtel (fuseau `Africa/Porto-Novo`). Aucune heure stockée dans ces colonnes.
- Toute table métier porte `organizationId` (FK `Organization`, `ON DELETE RESTRICT`) et toute requête de repository est filtrée par `organizationId`.
- Prisma ne sait pas exprimer la contrainte d'exclusion, les `CHECK` ni les droits : ils sont écrits en SQL dans la migration et testés.
- Aucun `DELETE` métier : annulation et inversion se font par statut ou écriture inverse.

## Enums
| Enum | Valeurs |
|---|---|
| `Role` (rôles d'hôtel) | `DIRECTOR`, `RECEPTION`, `HOUSEKEEPING` |
| `MembershipStatus` | `ACTIVE`, `REVOKED` |
| `AccountStatus` | `ACTIVE`, `SUSPENDED` (comptes) |
| `OrganizationStatus` | `ACTIVE`, `SUSPENDED` (établissements) |
| `ActorKind` | `MEMBER`, `PLATFORM_ADMIN`, `SYSTEM`, `ANONYMOUS` |
| `AuditOutcome` | `SUCCESS`, `DENIED`, `FAILED` |
| `AuditCategory` | `AUTH`, `SECURITY`, `ADMIN`, `MEMBER`, `ROOM`, `RESERVATION`, `STAY`, `PAYMENT`, `REVENUE`, `EVENT` |
| `RoomType` | `STANDARD`, `CONFORT`, `SUITE` |
| `RoomState` | `LIBRE`, `OCCUPEE`, `A_NETTOYER`, `MAINTENANCE` |
| `ReservationStatus` | `RESERVEE`, `ARRIVEE`, `PARTIE`, `ANNULEE` |
| `ReservationSource` | `DIRECT`, `TELEPHONE`, `PLATEFORME` |
| `PaymentMethod` | `CASH`, `MOBILE_MONEY_SIM` (simulé, « Démo ») |
| `ExtraService` | `RESTAURANT`, `BAR`, `SALLE`, `SPA`, `TRANSFERT` |

## Tables

### UserAccount (personne, globale : une ligne par compte Supabase Auth utilisé dans Séjoura)
| Colonne | Type | Contraintes |
|---|---|---|
| id | uuid | PK |
| userId | uuid | NOT NULL, UNIQUE : identifiant Supabase Auth (pas de FK : schéma `auth` non exposé) |
| email | text | NOT NULL (affiché à l'administrateur, jamais dans les journaux en clair) |
| fullName | text | NOT NULL |
| status | AccountStatus | NOT NULL, défaut `ACTIVE` |
| suspendedAt | timestamptz | NULL |
| suspendedReason | text | NULL (obligatoire si `SUSPENDED`) |
| lastLoginAt | timestamptz | NULL |
| createdAt, updatedAt | timestamptz | NOT NULL |

Un compte `SUSPENDED` est refusé (403) **dès la requête suivante**, quel que soit son rôle, hôtel ou plateforme.

### PlatformAdmin (rôle global, **distinct** de `Membership`)
| Colonne | Type | Contraintes |
|---|---|---|
| id | uuid | PK |
| userId | uuid | NOT NULL, UNIQUE, doit exister dans `UserAccount` |
| status | AccountStatus | NOT NULL, défaut `ACTIVE` |
| createdAt, updatedAt | timestamptz | NOT NULL |

- **Pas d'`organizationId`** : ce rôle n'appartient à aucun hôtel. Il ne passe jamais par `Membership`, donc n'est jamais « Directeur partout ».
- Aucune route web ne crée, ne modifie ni ne supprime une ligne `PlatformAdmin` : création uniquement par une commande d'exploitation exécutée avec le rôle de migration (`pnpm admin:create`, journalisée `SYSTEM`). Le rôle `sejoura_app` n'a que `SELECT` sur cette table.
- Un compte peut être administrateur de la plateforme **ou** membre d'hôtel, pas les deux (règle vérifiée à la création, évite qu'un administrateur cumule les pouvoirs).

### Organization
| Colonne | Type | Contraintes |
|---|---|---|
| id | uuid | PK |
| name | text | NOT NULL |
| slug | text | NOT NULL, UNIQUE |
| timezone | text | NOT NULL, défaut `Africa/Porto-Novo` |
| status | OrganizationStatus | NOT NULL, défaut `ACTIVE` |
| suspendedAt | timestamptz | NULL |
| suspendedReason | text | NULL (obligatoire si `SUSPENDED`) |
| createdAt, updatedAt | timestamptz | NOT NULL |

Un établissement `SUSPENDED` : toutes ses membres reçoivent 403 « Établissement suspendu » dès la requête suivante ; les données sont conservées intactes.

### Membership
| Colonne | Type | Contraintes |
|---|---|---|
| id | uuid | PK |
| organizationId | uuid | FK, NOT NULL |
| userId | uuid | NOT NULL (FK logique vers `UserAccount.userId`) |
| role | Role | NOT NULL (jamais un rôle de plateforme) |
| status | MembershipStatus | NOT NULL, défaut `ACTIVE` |
| revokedAt | timestamptz | NULL |
| createdAt, updatedAt | timestamptz | NOT NULL |

- UNIQUE (`organizationId`, `userId`) ; INDEX (`userId`, `status`) (résolution de l'appartenance à chaque requête).
- Aucun droit sans Membership `ACTIVE`, compte `ACTIVE` et établissement `ACTIVE`.
- Le rôle n'est jamais lu dans le jeton : il est relu en base à chaque requête.

### AuditLog (append-only, chaîné)
Journal unique pour les opérations des hôtels, de la plateforme et les événements de sécurité.
| Colonne | Type | Contraintes |
|---|---|---|
| id | uuid | PK |
| seq | bigint | NOT NULL, ordre strict dans la chaîne |
| organizationId | uuid | FK, **NULL** pour un événement de plateforme ou anonyme |
| actorKind | ActorKind | NOT NULL |
| actorUserId | uuid | NULL (anonyme ou système) |
| actorRole | text | NULL : rôle au moment de l'acte (`DIRECTOR`, `PLATFORM_ADMIN`…) |
| category | AuditCategory | NOT NULL |
| action | text | NOT NULL, forme `domaine.verbe` (ex. `reservation.cancel`, `auth.login.failed`) |
| outcome | AuditOutcome | NOT NULL |
| entityType | text | NULL |
| entityId | uuid | NULL |
| reason | text | NULL (obligatoire pour dérogation, annulation, intervention d'administration) |
| targetOrganizationId | uuid | NULL : établissement visé par une intervention d'administrateur |
| ipHash | text | NULL : HMAC de l'IP avec un secret serveur (jamais l'IP en clair) |
| userAgent | text | NULL, tronqué à 200 caractères |
| metadata | jsonb | NOT NULL, défaut `{}` ; **liste blanche de clés par action**, jamais mot de passe, jeton, clé, cookie, téléphone, e-mail en clair |
| prevHash | text | NOT NULL |
| hash | text | NOT NULL : SHA-256 de (`prevHash` + contenu canonique de la ligne) |
| createdAt | timestamptz | NOT NULL |

- **Protection** : le rôle `sejoura_app` n'a que `INSERT` et `SELECT` ; un trigger `BEFORE UPDATE OR DELETE OR TRUNCATE` lève une erreur pour tout rôle ; la chaîne `hash` permet de **détecter** une modification faite par un rôle privilégié (fonction de vérification d'intégrité, rejouée par l'administrateur).
- Une chaîne par `organizationId` (une pour la plateforme quand il est NULL) ; insertion sous verrou consultatif pour garder l'ordre.
- Les actes métier écrivent leur ligne **dans la même transaction** que le changement (pas de changement sans trace, pas de trace sans changement). Les refus (`DENIED`, `FAILED`) sont écrits hors transaction métier.
- INDEX (`organizationId`, `createdAt` DESC) ; (`actorUserId`, `createdAt` DESC) ; (`category`, `action`, `createdAt` DESC) ; (`outcome`, `createdAt` DESC) ; UNIQUE (`organizationId`, `seq`).
- Événements enregistrés (liste de départ) : connexion réussie / échouée / déconnexion ; accès refusé d'un utilisateur authentifié (403, objet d'un autre hôtel) ; dépassement de débit ; changement de rôle, ajout, retrait ; suspension et réactivation (compte, établissement) ; création d'établissement ; création, déplacement, annulation de réservation ; check-in, check-out, dérogation ; paiement ; vente et annulation de vente ; changement de tarif, d'état, entrée en maintenance ; création d'événement ; toute intervention d'un administrateur de plateforme.
- Les 401 anonymes ordinaires ne sont pas journalisés un par un (risque de saturation) : ils alimentent `RateLimitCounter` ; seul le franchissement du seuil crée un événement `security.rate_limited`.
- Durée de conservation : aucune purge en V1 (démonstration, données fictives).

### RateLimitCounter (débit persistant, hors mémoire)
`key` text, `windowStart` timestamptz, `count` integer. PK (`key`, `windowStart`). Incrément atomique par `INSERT … ON CONFLICT DO UPDATE`. Pas d'`organizationId` : clés techniques (IP, e-mail haché). Justifiée par SEC-08.

### Room
| Colonne | Type | Contraintes |
|---|---|---|
| id, organizationId, createdAt, updatedAt | | standard |
| number | text | NOT NULL |
| type | RoomType | NOT NULL |
| floor | integer | NOT NULL, CHECK `floor >= 0` |
| rate | integer | NOT NULL, CHECK `rate > 0` : tarif par nuit en FCFA |
| state | RoomState | NOT NULL, défaut `LIBRE` |

UNIQUE (`organizationId`, `number`) ; INDEX (`organizationId`, `floor`, `number`) ; INDEX (`organizationId`, `state`).

### Guest
| Colonne | Type | Contraintes |
|---|---|---|
| id, organizationId, createdAt, updatedAt | | standard |
| name | text | NOT NULL, longueur 1 à 120 |
| phone | text | NOT NULL, format normalisé (validé par DTO) |
| isPremium | boolean | NOT NULL, défaut `false` *(ajout hors fiche, validé : badge « Client privilégié »)* |

INDEX (`organizationId`, `name`) ; INDEX (`organizationId`, `phone`). Aucune pièce d'identité collectée.

### Reservation
| Colonne | Type | Contraintes |
|---|---|---|
| id, organizationId, createdAt, updatedAt | | standard |
| guestId | uuid | FK Guest, NOT NULL |
| roomId | uuid | FK Room, NOT NULL |
| arrival | date | NOT NULL |
| departure | date | NOT NULL |
| status | ReservationStatus | NOT NULL, défaut `RESERVEE` |
| source | ReservationSource | NULL |
| nightlyRate | integer | NOT NULL : tarif de la chambre figé à la création *(ajout, voir ci-dessous)* |
| total | integer | NOT NULL, CHECK `total >= 0` |
| paid | integer | NOT NULL, défaut 0, CHECK `paid >= 0 AND paid <= total` |
| checkedInAt, checkedOutAt | timestamptz | NULL |
| cancelledAt | timestamptz | NULL |
| cancellationNote | text | NULL |

Contraintes :
- `CHECK (departure > arrival)` (CA-M3-3).
- `EXCLUDE USING gist ("roomId" WITH =, daterange(arrival, departure, '[)') WITH &&) WHERE (status IN ('RESERVEE','ARRIVEE'))` : intervalle semi-ouvert, donc arrivée le jour du départ précédent acceptée (CA-M3-2) et deux créations simultanées : une seule réussit (CA-M3-1). Une violation est traduite en 409.
- `total` et `nightlyRate` sont **toujours calculés côté serveur** (`nuits × tarif`) ; toute valeur envoyée par le navigateur est refusée (SM-2).
- `paid` est une valeur dénormalisée, mise à jour **dans la même transaction** que l'insertion d'un `Payment` ; un test d'intégration vérifie `paid = SUM(Payment.amount)`.

Index : (`organizationId`, `roomId`, `arrival`) ; (`organizationId`, `status`, `arrival`) ; (`organizationId`, `status`, `departure`) ; (`organizationId`, `guestId`).

*Ajout `nightlyRate`* : sans lui, modifier le tarif d'une chambre changerait le total des réservations existantes. Validé.

### Payment (append-only)
| Colonne | Type | Contraintes |
|---|---|---|
| id, organizationId, createdAt | | standard (pas d'`updatedAt` : jamais modifié) |
| reservationId | uuid | FK, NOT NULL |
| amount | integer | NOT NULL, CHECK `amount > 0` |
| method | PaymentMethod | NOT NULL |
| reference | text | NOT NULL |
| createdBy | uuid | NOT NULL (userId de la session) |

UNIQUE (`organizationId`, `reference`) ; INDEX (`organizationId`, `reservationId`) ; INDEX (`organizationId`, `createdAt`).
Règle de doublon (CA-M4-2) : même référence, même réservation, même montant, rejouée → renvoie le paiement existant, **compté une seule fois** ; même référence avec une autre réservation ou un autre montant → 409.
Un paiement avant l'arrivée est un **acompte** (pas de colonne dédiée : déduit de la date).

### ExtraSale (append-only)
| Colonne | Type | Contraintes |
|---|---|---|
| id, organizationId, createdAt | | standard |
| reservationId | uuid | FK NULL |
| service | ExtraService | NOT NULL |
| amount | integer | NOT NULL, `<> 0` |
| soldAt | timestamptz | NOT NULL |
| reversesSaleId | uuid | FK vers ExtraSale, NULL, **UNIQUE** (on n'inverse qu'une fois) |
| createdBy | uuid | NOT NULL |

`CHECK ((reversesSaleId IS NULL AND amount > 0) OR (reversesSaleId IS NOT NULL AND amount < 0))`.
INDEX (`organizationId`, `soldAt`) ; INDEX (`organizationId`, `service`, `soldAt`).
Total par jour = somme des `amount` groupée par jour local (`soldAt AT TIME ZONE 'Africa/Porto-Novo'`) et par service ; l'écriture inverse est datée du jour de l'annulation.

### HotelEvent
| Colonne | Type | Contraintes |
|---|---|---|
| id, organizationId, createdAt, updatedAt | | standard |
| title | text | NOT NULL, 1 à 120 |
| startsAt | timestamptz | NOT NULL |
| createdBy | uuid | NOT NULL |

INDEX (`organizationId`, `startsAt`). La couleur d'une carte d'événement est purement visuelle (rotation bleu, rose, violet), non stockée.

### Job : absent (justifié)
Aucune tâche différée ni planifiée dans la V1 (pas de webhook, pas de relance, pas de cron). Si M4 en demande une, ajout par migration validée.

## Données dérivées (non stockées)
Statut de paiement d'une réservation : `Payé` (paid = total), `Partiel` (0 < paid < total), `Impayé` (paid = 0). Solde = total − paid. Taux d'occupation, arrivées, départs, séries : calculés par les modules.

## Jeu de démonstration (seed, réinitialisable)
2 hôtels fictifs (« Résidence Les Alizés » : 24 chambres sur 3 étages × 8, 60 réservations sur 45 jours, paiements et ventes cohérents ; un second hôtel plus petit pour les tests d'isolation), 3 comptes pour l'hôtel principal (Directeur, Réception, Ménage), 1 compte Administrateur de la plateforme, des événements d'audit variés (connexions réussies et échouées, accès refusés) pour montrer le journal. Données exclusivement fictives, mots de passe de démo documentés dans le README.
