# Séjoura · Modules et architecture (M0, version 2 : ajout du module `admin`)

Monolithe modulaire Next.js (socle §2). Flux unique : `page / action / route → controller → service → domain + repository`.

## Rôle de chaque module
| Module | Rôle | Tables possédées |
|---|---|---|
| `auth` | identité et accès : session, comptes, appartenance, rôles d'hôtel, **rôle global de plateforme**, statuts (compte, établissement), **journal d'audit chaîné**, événements de sécurité, limitation de débit, gestion des membres | UserAccount, PlatformAdmin, Organization, Membership, AuditLog, RateLimitCounter |
| `rooms` | chambres, types, tarifs, états et transitions, disponibilité d'état | Room |
| `reservations` | clients, planning, création / déplacement / annulation, acompte à la création | Guest, Reservation |
| `stays` | check-in / check-out, encaissements, solde, dérogation, chambre à nettoyer | Payment |
| `revenue` | ventes annexes, annulation par écriture inverse, événements | ExtraSale, HotelEvent |
| `dashboard` | indicateurs et graphiques de **l'hôtel** composés à partir des autres modules | aucune (lecture seule) |
| `admin` | espace d'administration de la **plateforme** : établissements, comptes, journal d'activité, sécurité, statistiques globales | aucune (passe par `auth` pour écrire, par des agrégats pour lire) |

Un module n'écrit que dans ses tables. Quand `stays` doit changer l'état d'une réservation ou d'une chambre, il appelle la fonction publique du module propriétaire (`reservations`, `rooms`) en lui passant la **transaction** ouverte par le service (`shared/db`), pour que l'ensemble réussisse ou échoue d'un bloc.

Écrans ajoutés après l'aperçu visuel : **Analytique** → module `dashboard` (M6) ; **Paramètres** → module `auth` (M1, comptes et nom de l'hôtel) ; **Support** → page statique de la finition (M8), sans module ni table.

## Couches utilisées par module
| Module | domain | controllers | services | repositories | dto | types | Couche absente, justification |
|---|---|---|---|---|---|---|---|
| auth | rôles, dernier Directeur | oui | oui | oui | oui | oui | |
| rooms | transitions d'état, réservabilité | oui | oui | oui | oui | oui | |
| reservations | intervalle, nuits, total, statut de paiement | oui | oui | oui | oui | oui | |
| stays | solde, check-out, cycle de séjour | oui | oui | oui | oui | oui | |
| revenue | totaux jour/service, écriture inverse | oui | oui | oui | oui | oui | |
| dashboard | indicateurs, séries, formats | oui | oui | **non** | oui | oui | pas de table propre : il lit uniquement via les `index.ts` des autres modules (aucun `repositories/` vide) |
| admin | règles de présentation des statistiques, validation des motifs | oui | oui | **non** | oui | oui | pas de table propre : écritures par les fonctions publiques d'`auth` (les tables d'identité et d'audit y restent), lectures par agrégats exposés par chaque module |

`shared/` : `auth` (lecture de session Supabase, validée côté serveur), `db` (client Prisma, transactions), `errors` (erreurs typées 400/401/403/404/409/429), `ui`, `format` (FCFA, dates `Africa/Porto-Novo`) et **`clock`** (horloge injectable pour tester le passage de minuit ; ajout au découpage de la fiche, à valider).

## API publique de chaque module (`index.ts`)
| Module | Exporte (principaux) |
|---|---|
| auth | `requireSession`, `requireRole`, `requirePlatformAdmin` (seul producteur du jeton `PlatformContext`), `getMembership`, `recordAudit`, `queryAuditLog(filtres)`, `verifyAuditIntegrity`, `suspendOrganization`, `reactivateOrganization`, `createOrganizationWithDirector`, `suspendAccount`, `reactivateAccount`, `listAccounts`, `listOrganizations`, contrôleurs de connexion et d'équipe |
| rooms | `listRooms`, `isRoomBookable`, `setRoomStateInTx`, contrôleurs chambres |
| reservations | `listPlanning`, `getReservation`, `createReservation`, `markCheckedInInTx`, `markDepartedInInTx`, `applyPaymentInTx`, contrôleurs |
| stays | `checkIn`, `checkOut`, `recordPayment`, `listArrivalsDepartures`, `getStayStatus` |
| revenue | `recordSale`, `reverseSale`, `totalsByDayAndService`, `listEvents`, `createEvent` |
| dashboard | contrôleur `getDashboard` |
| admin | contrôleurs `getPlatformOverview`, établissements, comptes, journal, sécurité |

**Fonctions de plateforme (agrégats seulement).** `rooms`, `reservations`, `stays` et `revenue` exposent chacun une fonction `getPlatformCounters(platformCtx, range)` qui exige le jeton `PlatformContext` (que seul `auth.requirePlatformAdmin` peut produire) et ne renvoie que des **comptages et totaux par établissement**, jamais un nom de client, un téléphone ni une ligne de paiement. Un test vérifie le contrat de ces fonctions (aucun champ personnel).

## Dépendances (A → B : A dépend de B)
La fiche fixe le graphe ci-dessous. **Deux ajouts sont signalés pour revalidation** (consigne : tout changement de découpage est signalé) :
1. `stays → rooms` : le check-in et le check-out changent l'état de la chambre. Sans cette arête, il faudrait passer par `reservations`, qui n'a pas de raison métier de piloter l'état d'une chambre. Aucun cycle créé.
2. `reservations → auth`, `stays → auth`, `revenue → auth`, `dashboard → auth` : tous les modules utilisent la session et le rôle d'`auth`. La fiche ne dessine que `rooms → auth` ; les autres sont rendues explicites ici (arêtes en pointillés).

```mermaid
graph LR
  rooms --> auth
  reservations --> rooms
  stays --> reservations
  revenue --> stays
  dashboard --> rooms
  dashboard --> reservations
  dashboard --> stays
  dashboard --> revenue
  stays -.->|ajout 1| rooms
  reservations -.->|ajout 2| auth
  stays -.-> auth
  revenue -.-> auth
  dashboard -.-> auth
  admin --> auth
  admin --> rooms
  admin --> reservations
  admin --> stays
  admin --> revenue
```

Aucune dépendance circulaire : `auth` ne dépend de personne ; **personne ne dépend de `admin`** ni de `dashboard`. L'ordre topologique est `auth → rooms → reservations → stays → revenue → dashboard → admin`, identique à l'ordre des modules. `admin` ne dépend pas de `dashboard` : les deux sont des consommateurs en bout de chaîne.

Pourquoi `revenue → stays` : une vente annexe peut être rattachée à une réservation, qui doit alors être en cours (`ARRIVEE`) ; `revenue` le demande à `stays.getStayStatus`.

Piège évité : `rooms` ne regarde jamais les réservations (sinon cycle `rooms ↔ reservations`). Mettre une chambre en maintenance alors qu'elle a des réservations futures est **permis** ; le planning les signale « chambre indisponible » (Q5).

## Règles d'architecture vérifiées en CI (dependency-cruiser)
- `domain/` n'importe ni Next, ni Prisma, ni Supabase, ni réseau.
- Seuls les `repositories/` importent Prisma.
- Un module n'en importe un autre que par son `index.ts`.
- Aucun cycle entre modules.
- Les pages et routes (`src/app/`) n'appellent que des controllers.
- M1 prouve que la CI échoue avec un import interdit temporaire (CA-M1-1).

**Séparation des deux espaces.** Le dossier `src/app/(app)/` sert les rôles d'hôtel, `src/app/(admin)/` sert l'administrateur de la plateforme. Le garde de chaque espace est dans le service (pas dans la mise en page) : un administrateur qui appelle une route d'hôtel reçoit 403 faute de `Membership` ; un rôle d'hôtel qui appelle `/admin` reçoit 403.

## Trajet d'une requête réelle (exemple : créer une réservation)
1. L'écran Planning appelle une Server Action `createReservationAction`.
2. L'action appelle `reservations.controller.createReservation(formData)`.
3. Le controller lit la session (`auth`), valide le corps avec le DTO Zod strict (champs inconnus refusés, `total`, `organizationId`, `role` interdits), puis appelle le service.
4. Le service vérifie rôle et organisation, ouvre une transaction, demande `rooms.isRoomBookable`, calcule le total avec `reservations.domain` (nuits × tarif), appelle le repository.
5. La base applique la contrainte d'exclusion ; en cas de chevauchement, le repository lève un conflit que le service traduit en **409** (message français sans détail interne).
6. Le controller renvoie la réponse typée ; l'écran affiche le succès ou l'erreur.

## Trajet d'une intervention d'administration (exemple : suspendre un établissement)
1. L'écran « Établissements » de l'espace admin appelle `suspendOrganizationAction`.
2. Le controller `admin` lit la session, valide le corps (identifiant de l'établissement, motif ≥ 10 caractères, champs inconnus refusés), appelle le service.
3. Le service `admin` appelle `auth.requirePlatformAdmin()` (relit `PlatformAdmin` et `UserAccount` en base, vérifie le statut) puis `auth.suspendOrganization(ctx, orgId, motif)`.
4. Dans **une seule transaction** : mise à jour de `Organization.status`, insertion d'une ligne `AuditLog` (`admin.organization.suspend`, `actorKind = PLATFORM_ADMIN`, établissement visé, motif, résultat `SUCCESS`) chaînée par hachage.
5. Dès la requête suivante, tout membre de cet établissement reçoit 403 « Établissement suspendu » et cet événement `DENIED` est lui aussi journalisé.

## Changement de découpage signalé (à valider)
- Nouveau module `admin` en **M7** ; la **Finition devient M8** (la fiche l'appelait M7).
- `auth` s'élargit : comptes, rôle global, statuts, journal chaîné et événements de sécurité (tout ce qui concerne l'identité et la traçabilité reste dans un seul module propriétaire des tables).
- Détail en `docs/adr/0001-platform-administrator.md`.
