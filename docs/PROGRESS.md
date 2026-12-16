# Avancement

M0 validé par Eya : oui (date : 10/12/2026, sur sa demande écrite « Faut me faire le M1 »)

| Module | Statut | Critères réussis | Tests (commande, résultat) | Sécurité | PR / commit |
|---|---|---|---|---|---|
| M0 conception (v2, avec administrateur de plateforme) | validé | s.o. (documents) | s.o. : aucun code | s.o. | PR `docs/m0-design` |
| M1 auth (comptes, rôles, statuts, journal d'audit, paramètres) | validé (CI GitHub verte sur la PR #2, 14/12/2026 ; PR à fusionner) | CA-M1-1 à CA-M1-10 : voir `acceptance.md` (section « État M1 ») | `npm run check` : 100 tests unitaires + 64 tests d'intégration réussis (PostgreSQL 16 local, hors Supabase) ; `next build` réussi | voir `security.md` : SEC-A1 à A10 et A12 réussis ; SEC-06 (partie Supabase) et SEC-09 non vérifiés | PR `feat/m1-auth` à ouvrir |
| M2 rooms (chambres : types, tarifs, états) | livré, à valider par Eya | CA-M2-1, CA-M2-3, CA-M2-4, CA-M2-5 réussis ; CA-M2-2 : règle réussie côté chambres, test complet par la création de réservation en M3 (voir `acceptance.md`) | 215 tests unitaires + 85 tests d'intégration réussis en local (PostgreSQL 16) ; CI à confirmer sur la PR | SEC-01 à 05 sur les chambres, SEC-A11 (agrégats de plateforme) : réussis ; écran non rendu par l'assistant | PR `feat/m2-rooms` à ouvrir |
| M3 reservations | à faire | | | | |
| M4 stays | à faire | | | | |
| M5 revenue | à faire | | | | |
| M6 dashboard | à faire | | | | |
| M7 admin (espace plateforme) | à faire | | | | |
| M8 finition (PWA, sécurité, démonstration) | à faire | | | | |

## Décisions de M0 déjà prises par Eya
Q1 à Q22 : propositions par défaut validées, avec ses précisions (tuile « taux d'occupation » sans photo ; menu limité ; types Standard / Confort / Suite ; maintenance réservée au Directeur ; maintenance autorisée malgré réservations futures ; canal Direct / Téléphone / Plateforme ; pas d'heure d'arrivée prévue ; badge « client privilégié » ; acompte conservé à l'annulation avec justification et audit ; changement de chambre avant check-in seulement ; Ménage limité aux chambres ; événements gérés par le Directeur et lus par la Réception ; services annexes dont Transfert ; analyse = réservations créées, arrivées effectives, annulées ; écran Équipe minimal ; hôtel « Résidence Les Alizés », 24 chambres sur 3 étages ; Mobile Money simulé synchrone sans webhook ; formats français, FCFA, `jj/MM/aa`, lundi en premier ; objets appartenant à l'hôtel ; dépôt privé `sejoura`).

## Ajout demandé : Administrateur de la plateforme
Voir `adr/0001-platform-administrator.md`. Intégré dans `schema.md`, `permissions.md`, `modules.md`, `contracts.md`, `acceptance.md`.

## Décisions A1 à A8 (Eya : OK pour toutes)
A1 admin en M7 et finition en M8 · A2 l'administrateur ne modifie ni données d'hôtel ni rôles · A3 comptes administrateurs créés par commande serveur · A4 IP hachée · A5 journal non modifiable et vérifiable · A6 double authentification de l'administrateur hors V1 · A7 interventions de l'administration visibles par le Directeur · A8 aucune purge en V1.

## Aperçu visuel
Validé par Eya avec : pages Analytique, Paramètres, Support ajoutées au menu ; angles droits et bordures colorées pour les cartes colorées ; avatar et bouton de déconnexion dans la barre du haut.

## Questions ouvertes
Posées dans la conversation. Restent : coordonnées réelles du support (e-mail, WhatsApp, horaires) ; l'accès de la Réception à Analytique et le formulaire « Envoyer une demande » remplacé par un lien e-mail ou WhatsApp (propositions par défaut ci-dessus).

## Corrections de M2 après les premiers essais d'Eya (15/12/2026)
- Tarif refusé par le navigateur (« valeurs valides les plus proches ») : le champ avait un pas de 500 à partir de 100 ; le pas est maintenant de 100.
- Les changements (ajout de chambre, changement d'état, d'équipe, de nom) n'apparaissaient qu'après actualisation : les actions rechargent désormais les pages.
- Journal de l'hôtel : libellés et détails en français (ex. « Changement d'état d'une chambre : Chambre 108 : de « Libre » à « Maintenance » ») ; filtre « Chambres » ajouté ; 7 tests unitaires sur les libellés.
- Navigation mobile : menu déroulant (bouton à trois traits), en-tête compact ; écran de chargement aux couleurs de Séjoura (logo dans un anneau qui tourne) ; bouton « Réinitialiser les filtres » stylé ; espacement des étages corrigé.
- L'assistant a affiché lui-même les pages (faux serveur d'authentification local) à 1400 px et 360 px : aucun débordement horizontal. Les retouches de style fines sont reportées à un passage page par page, une fois toutes les pages construites.

## Écarts et limites de M2
- **CA-M2-2** (« réserver une chambre en maintenance renvoie 409 ») ne peut être testé de bout en bout qu'avec les réservations : M2 fournit `assertRoomBookable` (testée : 409 en maintenance, 404 autre hôtel) et M3 appellera cette règle depuis la création de réservation, avec son propre test nommé CA-M2-2.
- L'écran Chambres (tuiles par étage, filtres, actions, formulaires du Directeur, états vide / erreur / chargement) n'a pas été affiché par l'assistant : à contrôler à 360 px et sur ordinateur.
- Les chambres ne se suppriment pas (aucun droit DELETE) ; les modifier est possible, les retirer du service passe par la maintenance.
- Le seed ajoute 24 chambres à « Résidence Les Alizés » (certaines occupées, à nettoyer, en maintenance, à titre de démonstration) et 6 à l'hôtel de l'Océan ; `npm run db:migrate`, `db:grants` et `db:seed` sont à relancer.

## Écarts et limites de M1 (à connaître)
- **Prisma 7 avec adaptateur PostgreSQL** (client sans moteur natif). Les migrations sont du SQL écrit à la main (contraintes, triggers, droits) : à appliquer avec `prisma migrate deploy` uniquement. L'assistant n'a pas pu exécuter `prisma migrate deploy` (téléchargement des binaires Prisma impossible dans son environnement) : il a appliqué les mêmes fichiers SQL directement, et la CI GitHub exécute la vraie commande. Solution de secours fournie : `npm run db:migrate:sql`.
- **Supabase Auth non testé par l'assistant** : la connexion réelle, l'invitation par e-mail, l'expiration de session et SEC-09 (Data API) sont couverts par `tests/supabase/` et des vérifications manuelles à faire par Eya.
- **Ajout d'un membre** : pas de lien d'invitation par e-mail (il aurait exigé un écran de création de mot de passe non prévu en M1) ; le Directeur reçoit un mot de passe provisoire affiché une seule fois. Changement à valider par Eya.
- **Base hébergée** : les scripts passent par une exécution SQL directe (`npm run db:migrate`, relançable) ; la CLI Prisma (`db:migrate:prisma`) reste utilisée par la CI. Le schéma par défaut est fixé sur le rôle `sejoura_app` pour fonctionner derrière le pooler Supabase.
- **Dépendances** : `npm audit` (SEC-10) signalait 8 failles (dont 2 critiques et 4 élevées, dans vitest, Prisma CLI et Next.js). Corrigé : vitest 5, et versions de `effect` et `postcss` imposées par `overrides` dans `package.json` ; `npm audit --audit-level=high` renvoie 0 faille. Next.js reste en 15 (la correction native exigerait Next 16).
- **Next.js 15** (et non 16) pour s'en tenir à une API connue.
- `createOrganizationWithDirector` (création d'établissement avec premier Directeur) est reporté au module M7 ; M1 fournit suspension, réactivation, vérification du journal et jeton de plateforme.
- Seule la page de connexion a été rendue et vérifiée visuellement par l'assistant (bureau et 360 px, sans défilement horizontal). Les pages avec menu (Équipe, Paramètres) n'ont pas été affichées par lui : à contrôler par Eya contre l'aperçu.
- Un compte membre de plusieurs établissements : le plus ancien est utilisé en V1.

## Limites et points non vérifiés
- M0 ne contient aucun code : aucun test n'a été exécuté, aucun contrôle SEC n'est `réussi`.
- Les couleurs de `ui-reference.md` sont mesurées sur des captures compressées : approximatives jusqu'à la validation de l'aperçu visuel.
- La police des captures n'est pas identifiée avec certitude.
- Claude ne peut pas lancer Docker ni Supabase local dans son environnement : les tests qui en dépendent (sessions, Data API, base réelle) seront livrés avec les commandes à exécuter par Eya, et resteront `non vérifié` tant que le résultat n'a pas été reporté.
- Une chaîne de hachage détecte une altération du journal, elle ne l'empêche pas pour un administrateur de base de données ; revue indépendante nécessaire avant tout usage réel.
