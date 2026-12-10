# Séjoura · Matrice des permissions (M0, version 2 : ajout de l'Administrateur de la plateforme)

Règles générales (socle §4) :
- **Refus par défaut.** Toute action absente de ce tableau est refusée.
- Session, rôle et organisation sont vérifiés **côté serveur, dans le service**. Le rôle est relu en base (Membership `ACTIVE`) à chaque requête.
- `organizationId` et `userId` viennent de la session, jamais de la requête.
- Objet d'une autre organisation : **404**, base inchangée. Rôle insuffisant : **403**. Sans session : **401**.
- Propriété par utilisateur (SEC-04) : **sans objet** dans cette application, sauf pour le profil personnel (un utilisateur ne modifie pas le rôle d'un autre ni le sien). Les objets (réservations, chambres…) appartiennent à l'hôtel, pas à un utilisateur. Ce choix est à confirmer (Q21 de PROGRESS).

**Quatre rôles.** Trois rôles d'hôtel (Directeur, Réception, Ménage) portés par `Membership`, et un rôle **global** : **Administrateur de la plateforme** (porté par `PlatformAdmin`, sans hôtel). Ce n'est **pas** un Directeur de tous les hôtels : il n'a aucune `Membership`, donc **aucun accès** aux écrans ni aux endpoints métier d'un hôtel (planning, chambres, réservations, paiements, ventes, clients). Dans toutes les tables « hôtel » ci-dessous, la colonne Administrateur de la plateforme vaut **— (403)** ; elle n'est donc pas répétée. Voir la section dédiée en fin de document.

Légende : **O** autorisé · **—** refusé (403) · **lecture** lecture seule.

## auth (M1)
| Action | Directeur | Réception | Ménage | Remarque / propriété |
|---|---|---|---|---|
| Se connecter, se déconnecter | O | O | O | public pour la connexion, débit limité (SEC-08) |
| Lire son propre profil et rôle | O | O | O | depuis la session |
| Lister les membres de l'hôtel | O | — | — | |
| Ajouter un membre avec un rôle | O | — | — | e-mail ; pas d'auto-attribution |
| Changer le rôle d'un autre membre | O | — | — | jamais le sien ; au moins un Directeur actif doit rester |
| Retirer l'appartenance d'un membre | O | — | — | jamais la sienne ; effet dès la requête suivante |
| Lire le journal d'audit **de son hôtel** (filtres utilisateur, action, période) | O | — | — | y compris les interventions de l'administration, affichées « Administration Séjoura » (Q-A7) |

## rooms (M2)
| Action | Directeur | Réception | Ménage | Remarque |
|---|---|---|---|---|
| Lister / voir les chambres (numéro, type, étage, état) | O | O | O | |
| Voir le tarif d'une chambre | O | lecture | — | le Ménage ne voit aucun montant |
| Créer une chambre, changer type / étage / numéro | O | — | — | |
| Modifier un tarif | O | — | — | Réception : 403 (CA-M2-3) |
| `A_NETTOYER` → `LIBRE` | O | — | O | |
| `LIBRE` → `A_NETTOYER` | O | — | O | |
| Entrer en / sortir de `MAINTENANCE` | O | — | — | Q4 (à valider) |
| `LIBRE` → `OCCUPEE`, `OCCUPEE` → `A_NETTOYER` | automatique | automatique | — | uniquement par check-in / check-out (stays), jamais manuellement |

Transitions valides : `LIBRE→OCCUPEE`, `OCCUPEE→A_NETTOYER`, `A_NETTOYER→LIBRE`, `LIBRE→A_NETTOYER`, `LIBRE→MAINTENANCE`, `A_NETTOYER→MAINTENANCE`, `MAINTENANCE→LIBRE`. Toute autre (ex. `OCCUPEE→MAINTENANCE`, `OCCUPEE→LIBRE`) : 409.

## reservations (M3)
| Action | Directeur | Réception | Ménage | Remarque |
|---|---|---|---|---|
| Voir le planning et les réservations | O | O | — | Ménage : 403, ni téléphone ni montant (SM-1) |
| Lire une réservation (détail) | O | O | — | |
| Créer une réservation (+ acompte optionnel) | O | O | — | total calculé serveur |
| Déplacer (dates, chambre) avant l'arrivée | O | O | — | Q10 |
| Annuler une réservation `RESERVEE` | O | O | — | Q9 |
| Créer / modifier un client | O | O | — | |
| Lire le téléphone d'un client | O | O | — | |

## stays (M4)
| Action | Directeur | Réception | Ménage | Remarque |
|---|---|---|---|---|
| Check-in | O | O | — | |
| Encaisser (espèces, Mobile Money simulé) | O | O | — | refusé au-delà du solde |
| Lire les paiements d'une réservation | O | O | — | |
| Check-out avec solde nul | O | O | — | chambre → `A_NETTOYER` |
| Check-out avec solde dû, avec dérogation motivée | O | — | — | Réception : 409 sans dérogation possible ; dérogation auditée |
| Voir les chambres à nettoyer | O | O | O | sans nom de client |

## revenue (M5)
| Action | Directeur | Réception | Ménage | Remarque |
|---|---|---|---|---|
| Enregistrer une vente annexe | O | O | — | Q14 |
| Lire ventes et totaux | O | O | — | |
| Annuler une vente (écriture inverse) | O | — | — | Réception : 403 (CA-M5-3) |
| Lire les événements | O | O | — | Q13 |
| Créer / modifier un événement | O | — | — | Q13 |

## dashboard (M6)
| Indicateur | Directeur | Réception | Ménage |
|---|---|---|---|
| Occupation, hébergement, arrivées, clients du jour | O | O | — |
| Recettes annexes (totaux) | O | O | — |
| Événements | O | O | — |
| Analyse des réservations (graphique) | O | O | — |

Le Ménage n'a pas de tableau de bord : 403 sur toute lecture ; son écran d'accueil est **Chambres**. Chaque lecture du dashboard vérifie à nouveau la permission de chaque donnée (aucun chiffre interdit au rôle, CA-M6-2).

## Cas particuliers
- **Données masquées par rôle** : le Ménage reçoit un DTO de chambre sans `rate` ; le serveur ne l'envoie pas (masquer côté interface ne suffit jamais).
- **Dérogation de check-out** : motif obligatoire (≥ 10 caractères), écrit dans `AuditLog` (`checkout.override`) avec réservation, solde et motif.
- **Actions auditées** : changement de rôle, retrait de membre, modification de tarif, entrée / sortie de maintenance, annulation de réservation, dérogation, annulation de vente, connexion échouée répétée.
- **Aucune suppression** de réservation, paiement ni vente : statut ou écriture inverse.

## Administrateur de la plateforme (rôle global) : module `admin` (M7) et journal (M1)
Principes :
- Droit uniquement si la ligne `PlatformAdmin` est `ACTIVE`, le compte `UserAccount` est `ACTIVE`, et la session est valide côté Supabase, relu en base à chaque requête.
- Il ne peut **rien** faire en silence : chaque action de gestion exige un **motif** (≥ 10 caractères) et écrit une ligne d'audit (`actorKind = PLATFORM_ADMIN`, établissement visé, motif, résultat) **dans la même transaction**.
- Lecture de l'activité par **agrégats et journal** ; jamais de téléphone, ni détail de réservation, de paiement, de vente ni de tarif.
- Aucun endpoint ne permet de lui donner un rôle d'hôtel, ni de créer un autre administrateur.

| Action | Admin plateforme | Directeur | Réception | Ménage | Remarque |
|---|---|---|---|---|---|
| Voir la vue d'ensemble de la plateforme (statistiques générales) | O | — | — | — | agrégats uniquement |
| Lister les établissements, voir un établissement (nom, statut, nb de comptes, nb de chambres, activité récente) | O | — | — | — | compteurs fournis par les modules, sans donnée personnelle |
| Créer un établissement et inviter son premier Directeur | O | — | — | — | motif et audit ; l'invitation crée la `Membership` du Directeur |
| Modifier le nom d'un établissement | O | — | — | — | audité |
| Suspendre / réactiver un établissement | O | — | — | — | motif obligatoire ; effet à la requête suivante |
| Lister les comptes et leurs rôles (tous établissements) | O | — | — | — | e-mail visible pour l'administrateur ; jamais dans les journaux |
| Suspendre / réactiver un compte | O | — | — | — | motif obligatoire ; pas sur soi-même ; pas sur le dernier administrateur actif |
| Changer le rôle d'hôtel d'un membre | — | O (son hôtel) | — | — | l'administrateur ne modifie pas les rôles (Q-A2) |
| Consulter le journal d'activité, tous établissements | O | — | — | — | filtres : utilisateur, établissement, catégorie / action, période, résultat |
| Consulter les événements de sécurité (connexions échouées, accès refusés, débit dépassé, suspensions) | O | — | — | — | |
| Vérifier l'intégrité du journal | O | — | — | — | l'action est elle-même journalisée |
| Lire ou modifier des données métier d'un hôtel | **—** | O | selon matrice | selon matrice | 403 pour l'administrateur : aucun contournement |
| Créer, modifier, supprimer un `PlatformAdmin` depuis le web | **—** | — | — | — | impossible (commande d'exploitation seulement) |
| Modifier ou supprimer une ligne du journal | **—** | — | — | — | impossible pour tous (droits + trigger + chaîne de hachage) |

Réception et Ménage n'ont accès à aucun journal. Toute route `/admin` appelée par un rôle d'hôtel : **403** et événement `security.access_denied`.

## Règles de traçabilité (valables pour tous)
- Chaque ligne d'audit porte : qui (utilisateur, nature, rôle), quand (UTC, affiché `Africa/Porto-Novo`), quelle opération, quel objet, quel résultat, quel motif si exigé.
- Les métadonnées passent par une liste blanche par action ; une clé inconnue est écartée, une valeur ressemblant à un secret ou à un numéro de téléphone est remplacée par `[masqué]`.
- Les refus d'un utilisateur authentifié (403, objet d'un autre hôtel) sont journalisés `DENIED` ; ceux d'un visiteur anonyme sont comptés dans le compteur de débit.
