# P01 · Séjoura

- **Nom d'origine (sur la capture) :** Reservo
- **Nouveau nom (provisoire) :** Séjoura
- **Capture(s) n° 16, 17, 18 :** `P01-sejoura-a.webp`, `P01-sejoura-b.webp`, `P01-sejoura-c.webp`
- **Lecture de la capture :** Hôtel : même métier. Le panneau « AI assistant » et son bouton ne sont PAS à reproduire.
- **Secteur :** Hôtellerie
- **Offre démontrée :** Plateforme de gestion
- **Dépôt :** `sejoura` · **Schéma PostgreSQL :** `sejoura`
- **Objectif :** Gérer réservations, chambres, séjours, recettes annexes.

Appliquer `00-socle.md` et `02-consignes-ia.md`. Hors périmètre : site vitrine, argent réel, service tiers réel.

## Résultat final
Les parcours des modules fonctionnent de bout en bout sur mobile et desktop, avec comptes de démo par rôle et données réinitialisables.

## Rôles (refus par défaut)
| Rôle | Droits |
|---|---|
| Directeur | tout dans son hôtel |
| Réception | clients, réservations, arrivées, départs, encaissements |
| Ménage | voir et changer l'état des chambres |

## Données principales
Toutes les tables métier ont `id`, `organizationId`, `createdAt`, `updatedAt`. Socle : `Organization`, `Membership(userId, role)`, `AuditLog`, `Job` si nécessaire.

- `Room(number, type, floor, rate, state)`
- `Guest(name, phone)`
- `Reservation(guestId, roomId, arrival, departure, status, total, paid)`
- `Payment(reservationId, amount, method, reference unique)`
- `ExtraSale(reservationId?, service, amount)`
- `HotelEvent(title, startsAt)`

Le détail des colonnes, index et contraintes est proposé en M0 puis validé.

## Dossiers
```text
src/app/(auth)/  src/app/(app)/  src/app/api/
src/modules/
  auth/
  rooms/
  reservations/
  stays/
  revenue/
  dashboard/

Dans chaque module, selon ses responsabilités :
  domain/ controllers/ services/ repositories/ dto/ types/ tests/{unit,integration}/ index.ts
src/shared/{auth,db,errors,ui,format}/
prisma/  e2e/  docs/
```
Chaque module suit la structure du socle (couches utiles seulement).

## Dépendances entre modules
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
```
(A --> B : A dépend de B.)

## Écrans
Pour chacun, `docs/contracts.md` fixe les données reçues, actions et erreurs.

- Tableau de bord : occupation, arrivées, recettes, événements
- Planning : chambres, périodes, statut de paiement
- Chambres : état par étage

## Modules, dans cet ordre

Pour chaque module métier : tests unitaires des règles et des DTO, tests d'intégration service, repository et base, contrôles SEC applicables du socle. Les critères `CA` sont obligatoires.

### M0 · Conception (aucun code métier)
- `schema.md`, `permissions.md`, `modules.md` (découpage et Mermaid), `contracts.md`, `acceptance.md`, `PROGRESS.md`, voir les consignes.
- **Acceptation :** chaque rôle et action a une permission écrite ; chaque écran a ses données ; chaque critère a un test prévu ; aucune dépendance circulaire.
- **Arrêt obligatoire :** accord écrit d'Eya avant M1.

### M1 · auth : comptes, organisations, rôles
- Mise en place du dépôt, de la CI, de la base et du seed ; connexion, déconnexion, appartenance, garde par rôle, audit.
- **CA-M1-1 :** CI verte sur dépôt neuf, et rouge sur un import interdit temporaire.
- **CA-M1-2 :** chaque cellule de la matrice des permissions disponible à ce stade a un test.
- **CA-M1-3 :** après déconnexion, expiration ou retrait de rôle, l'accès est refusé.
- **Tests :** unitaires (règles de rôles, DTO) et intégration (sessions sur Supabase local, repositories).
- **Sécurité :** SEC-01, 02, 03, 05, 06, 07, 08, 09, 10 ; pas d'auto-attribution de rôle.
- **Livrables :** PR, résultats des tests, README, `security.md`, `PROGRESS.md`.

### M2 · rooms : Chambres
- **Fonctionnalités :** Types, tarifs, états.
- **Règles métier (domain) :** Une chambre en maintenance n'est pas réservable.
- **Tests propres :** Transitions d'état valides et refusées. Plus : unitaires des règles, intégration service + base, 401 / 403 / autre organisation / entrée invalide.
- **Sécurité propre :** Tarifs modifiables par Directeur seul.
- **Critères d'acceptation :**
  - CA-M2-1 : Passer une chambre en maintenance la retire des disponibilités.
  - CA-M2-2 : Réserver une chambre en maintenance renvoie 409.
  - CA-M2-3 : La Réception qui modifie un tarif reçoit 403.
- **Terminé si :** chaque CA a un test nommé exécuté et réussi ; parcours utilisable à 360 px et sur desktop ; états vide et erreur présents ; CI verte ; `PROGRESS.md` à jour.
- **Livrables :** PR avec résultats des tests et captures, migration, seed, `PROGRESS.md`.

### M3 · reservations : Planning et réservations
- **Fonctionnalités :** Calendrier, création, déplacement, annulation, acompte.
- **Règles métier (domain) :** Intervalle [arrivée, départ) ; contrainte d'exclusion PostgreSQL ; départ > arrivée.
- **Tests propres :** Deux réservations simultanées : une seule réussit ; départ et arrivée le même jour acceptés. Plus : unitaires des règles, intégration service + base, 401 / 403 / autre organisation / entrée invalide.
- **Sécurité propre :** Ménage ne voit ni téléphone ni montants.
- **Critères d'acceptation :**
  - CA-M3-1 : Deux créations simultanées sur la même chambre et des dates qui se chevauchent : une réussit, l'autre reçoit 409.
  - CA-M3-2 : Une arrivée le jour du départ précédent est acceptée.
  - CA-M3-3 : Un départ antérieur ou égal à l'arrivée renvoie 400.
- **Terminé si :** chaque CA a un test nommé exécuté et réussi ; parcours utilisable à 360 px et sur desktop ; états vide et erreur présents ; CI verte ; `PROGRESS.md` à jour.
- **Livrables :** PR avec résultats des tests et captures, migration, seed, `PROGRESS.md`.

### M4 · stays : Arrivées, départs, ménage
- **Fonctionnalités :** Check-in, check-out, encaissements (espèces, Mobile Money simulé), chambre à nettoyer.
- **Règles métier (domain) :** Solde = total moins paiements, sans trop-perçu ; check-out avec solde dû interdit sauf dérogation Directeur motivée.
- **Tests propres :** Cycle complet réservé, arrivé, parti, à nettoyer, libre ; paiement partiel et en double. Plus : unitaires des règles, intégration service + base, 401 / 403 / autre organisation / entrée invalide.
- **Sécurité propre :** Dérogation auditée.
- **Critères d'acceptation :**
  - CA-M4-1 : Un check-out avec solde dû renvoie 409 ; la dérogation du Directeur exige un motif et apparaît dans l'audit.
  - CA-M4-2 : Un paiement supérieur au solde est refusé et une référence en double n'est comptée qu'une fois.
  - CA-M4-3 : Après le check-out, la chambre est « à nettoyer » ; le Ménage la passe à « libre ».
- **Terminé si :** chaque CA a un test nommé exécuté et réussi ; parcours utilisable à 360 px et sur desktop ; états vide et erreur présents ; CI verte ; `PROGRESS.md` à jour.
- **Livrables :** PR avec résultats des tests et captures, migration, seed, `PROGRESS.md`.

### M5 · revenue : Recettes et événements
- **Fonctionnalités :** Ventes restaurant, bar, salle, spa ; calendrier.
- **Règles métier (domain) :** Annulation par écriture inverse, jamais suppression.
- **Tests propres :** Totaux par jour et service exacts. Plus : unitaires des règles, intégration service + base, 401 / 403 / autre organisation / entrée invalide.
- **Sécurité propre :** Annulation réservée au Directeur.
- **Critères d'acceptation :**
  - CA-M5-1 : Une vente apparaît dans le total de son jour et de son service.
  - CA-M5-2 : Annuler crée une écriture inverse et conserve l'originale.
  - CA-M5-3 : La Réception qui annule reçoit 403.
- **Terminé si :** chaque CA a un test nommé exécuté et réussi ; parcours utilisable à 360 px et sur desktop ; états vide et erreur présents ; CI verte ; `PROGRESS.md` à jour.
- **Livrables :** PR avec résultats des tests et captures, migration, seed, `PROGRESS.md`.

### M6 · dashboard : indicateurs
- Indicateurs et graphiques des écrans ci-dessus, calculés depuis les modules (jamais codés en dur).
- **Tests :** unitaires (calculs et formats) et intégration (requêtes sur jeu de référence).
- **CA-M6-1 :** chaque indicateur égale la valeur du jeu de référence.
- **CA-M6-2 :** aucun chiffre d'une autre organisation ni d'une donnée interdite au rôle.
- **Sécurité :** SEC-01 à SEC-04 sur chaque lecture.
- **Validation :** chiffres exacts, listes paginées, lisible sur mobile.
- **Livrables :** PR, tests, captures.

### M7 · Finition : PWA, sécurité, démonstration
- PWA, remise à zéro de la démo, README complet avec Mermaid.
- **Tests :** e2e du scénario vidéo (mobile et desktop) ; installation Android et iOS à vérifier par Eya sur appareil.
- **Sécurité :** rejouer SEC-01 à SEC-10 et SM-1 à SM-3 ; `security.md` sans ligne vide. Tout `échoué` ou `non vérifié` est annoncé et interdit de dire « sécurisé ».
- **CA-M7-1 :** le scénario vidéo passe en e2e sur mobile et desktop.
- **CA-M7-2 :** un dépôt fraîchement cloné s'installe et se teste en suivant seulement le README.
- **Livrables :** version étiquetée `v1.0.0`, rapport de validation, limites connues, ZIP.

## Sécurité propre au métier
Pièces d'identité non collectées. Coordonnées clients limitées à la réception et au directeur.

| ID | Test à exécuter ; il doit réussir |
|---|---|
| SM-1 | Le Ménage appelle directement la lecture d'une réservation : 403, ni téléphone ni montant |
| SM-2 | Un montant ou un total envoyé par le navigateur est ignoré ou refusé |
| SM-3 | Un utilisateur de l'hôtel B ne lit ni ne modifie une réservation de l'hôtel A |

## Évolution possible (désactivée, hors développement initial)
Assistant de réception par IA, à envisager ultérieurement si les moyens le permettent. Ne créer ni bouton, ni route, ni clé, ni module.

## Cas limites à tester
Chevauchement, annulation avec acompte, changement de chambre, passage de minuit.
Chaque cas doit avoir une règle écrite (à proposer en M0) et un test.

## Données de démonstration
1 hôtel, 24 chambres, 60 réservations sur 45 jours.

## Scénario vidéo
1. Problème : Deux clients pour une chambre : le système bloque la seconde réservation.
2. Montrer le geste et le résultat dans l'application.
3. Dire ce que cela évite, préciser « démonstration », inviter à écrire.
