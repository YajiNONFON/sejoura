# ADR 0001 · Rôle global « Administrateur de la plateforme »

Statut : proposé, en attente de validation écrite d'Eya. Date : 09/12/2026.

## Contexte
La fiche P01 prévoit trois rôles d'hôtel (Directeur, Réception, Ménage), tous limités à leur hôtel. Eya demande un quatrième rôle qui supervise toute la plateforme, avec une traçabilité forte, **sans** que ce rôle soit un Directeur de tous les hôtels ni qu'il puisse contourner les règles de sécurité en silence.

## Décision
1. Rôle **global** stocké dans une table à part (`PlatformAdmin`), sans `organizationId`, jamais dans `Membership`.
2. Aucun accès aux données métier d'un hôtel : les routes d'hôtel exigent une `Membership` active, que l'administrateur n'a pas (403). Il lit des **agrégats** fournis par les modules via un jeton `PlatformContext` que seul `auth` peut produire.
3. Interventions autorisées en V1 : créer / renommer / suspendre / réactiver un établissement ; suspendre / réactiver un compte ; consulter comptes, rôles, journal, événements de sécurité, statistiques. Chaque intervention exige un motif et s'écrit dans le journal dans la même transaction.
4. Comptes administrateurs créés uniquement par une commande d'exploitation, jamais par le web.
5. Journal d'audit unique, append-only (droits retirés + trigger), chaîné par hachage pour détecter une altération par un rôle privilégié ; adresses IP stockées hachées ; métadonnées en liste blanche ; aucun secret ni mot de passe.
6. Nouveau module `admin` (M7) ; la finition passe en M8.

## Conséquences
- Plus de tests de sécurité (SEC-A1 à SEC-A12, voir `acceptance.md`) ; le journal et les statuts de compte et d'établissement arrivent dès **M1**, l'interface d'administration en **M7**.
- Risque connu : un administrateur de plateforme compromis peut suspendre des établissements. Mitigation prévue : motif et audit obligatoires. L'authentification multi-facteurs de ce rôle est recommandée mais **hors V1** (limite documentée).
- Risque connu : la chaîne de hachage détecte une altération, elle ne l'empêche pas pour un administrateur de base de données ; une revue indépendante avant tout usage réel reste nécessaire.
