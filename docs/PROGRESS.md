# Avancement

M0 validé par Eya : non (date : )

| Module | Statut | Critères réussis | Tests (commande, résultat) | Sécurité | PR / commit |
|---|---|---|---|---|---|
| M0 conception (v2, avec administrateur de plateforme) | à valider | s.o. (documents) | s.o. : aucun code | s.o. | PR `docs/m0-conception` à ouvrir |
| M1 auth (comptes, rôles, statuts, journal d'audit) | à faire | | | | |
| M2 rooms | à faire | | | | |
| M3 reservations | à faire | | | | |
| M4 stays | à faire | | | | |
| M5 revenue | à faire | | | | |
| M6 dashboard | à faire | | | | |
| M7 admin (espace plateforme) | à faire | | | | |
| M8 finition (PWA, sécurité, démonstration) | à faire | | | | |

## Décisions de M0 déjà prises par Eya
Q1 à Q22 : propositions par défaut validées, avec ses précisions (tuile « taux d'occupation » sans photo ; menu limité ; types Standard / Confort / Suite ; maintenance réservée au Directeur ; maintenance autorisée malgré réservations futures ; canal Direct / Téléphone / Plateforme ; pas d'heure d'arrivée prévue ; badge « client privilégié » ; acompte conservé à l'annulation avec justification et audit ; changement de chambre avant check-in seulement ; Ménage limité aux chambres ; événements gérés par le Directeur et lus par la Réception ; services annexes dont Transfert ; analyse = réservations créées, arrivées effectives, annulées ; écran Équipe minimal ; hôtel « Résidence Les Alizés », 24 chambres sur 3 étages ; Mobile Money simulé synchrone sans webhook ; formats français, FCFA, `jj/MM/aa`, lundi en premier ; objets appartenant à l'hôtel ; dépôt privé `sejoura`).

## Ajout demandé : Administrateur de la plateforme
Voir `adr/0001-administrateur-plateforme.md`. Intégré dans `schema.md`, `permissions.md`, `modules.md`, `contracts.md`, `acceptance.md`.

## Questions ouvertes
Posées dans la conversation (réponses à reporter ici après validation) : Q-A1 à Q-A8 (numérotation M7 / M8, périmètre des interventions de l'administrateur, création des comptes administrateurs, adresse IP hachée, journal chaîné, authentification multi-facteurs, visibilité des interventions pour le Directeur, conservation des journaux). Et un point visuel : la police et les couleurs seront validées sur un aperçu.

## Limites et points non vérifiés
- M0 ne contient aucun code : aucun test n'a été exécuté, aucun contrôle SEC n'est `réussi`.
- Les couleurs de `ui-reference.md` sont mesurées sur des captures compressées : approximatives jusqu'à la validation de l'aperçu visuel.
- La police des captures n'est pas identifiée avec certitude.
- Claude ne peut pas lancer Docker ni Supabase local dans son environnement : les tests qui en dépendent (sessions, Data API, base réelle) seront livrés avec les commandes à exécuter par Eya, et resteront `non vérifié` tant que le résultat n'a pas été reporté.
- Une chaîne de hachage détecte une altération du journal, elle ne l'empêche pas pour un administrateur de base de données ; revue indépendante nécessaire avant tout usage réel.
