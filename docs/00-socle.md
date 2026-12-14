# Socle technique et organisationnel (commun aux 16 applications)

Priorité en cas de conflit : sécurité (ce document) > spécification du projet > capture (visuel seulement).

## 1. Stack
- Next.js (App Router), TypeScript `strict`, PostgreSQL via Supabase, Prisma, Zod, pnpm.
- Supabase : Auth et Storage ; Realtime et Cron seulement si la spécification le demande.
- Tests : Vitest (unitaires, intégration sur un vrai PostgreSQL), Playwright (parcours mobile et desktop).
- Au démarrage, prendre les versions stables actuelles, lire leur documentation officielle, figer les versions (lockfile, `packageManager`, `.nvmrc`).
- Pas d'Express, Laravel, Django ni microservices. Toute exception exige un ADR validé par Eya.

## Aucune fonctionnalité d'IA dans la version initiale
Aucun modèle, API d'IA, assistant conversationnel, bouton, route, clé ni dépendance d'IA, même simulé ou masqué. Les éléments d'IA visibles sur une capture sont ignorés. Une fiche peut les citer comme évolution possible, plus tard, si les moyens le permettent.

## 2. Monolithe modulaire
```text
src/
  app/                  routes, pages, route handlers : aucune règle métier
  modules/<module>/
    domain/             règles pures, sans I/O
    controllers/        session, validation, appel du service, réponse
    services/           orchestration, autorisation, transactions
    repositories/       seul endroit qui utilise Prisma
    dto/                schémas Zod stricts, messages en français
    types/
    tests/              unit/ et integration/
    index.ts            seule porte d'entrée publique du module
  shared/               auth, db, erreurs, logs, ui, formats
prisma/                 schema, migrations, seed
e2e/
docs/                   spec, contrats, ADR, PROGRESS.md
```
Flux : `page / action / route -> controller -> service -> domain + repository`.
- Une Server Action ou un Route Handler ne fait qu'appeler un controller.
- Un module n'importe un autre module que par son `index.ts`. Aucun cycle.
- `domain` n'importe ni Next, ni Prisma, ni Supabase.
- Ces règles sont vérifiées en CI (dependency-cruiser ou équivalent).
- On ne crée pas de couche vide : une couche absente est justifiée dans `docs/modules.md`.

| Couche | Rôle | Peut importer | Interdit | Tests attendus |
|---|---|---|---|---|
| `domain/` | règles et calculs | `types/` | Next, Prisma, Supabase, réseau | unitaires, cas valides et refusés |
| `controllers/` | session, validation, réponse | `dto/`, `services/`, `types/` | règle métier, Prisma | entrées invalides, codes d'erreur |
| `services/` | autorisation, orchestration, transactions | `domain/`, `repositories/`, `types/`, `index.ts` d'autres modules | requête HTTP, rendu | intégration avec base réelle |
| `repositories/` | accès aux données, filtrés par organisation et propriétaire | Prisma, `types/` | règle métier | intégration : filtres, contraintes |
| `dto/` | schémas Zod stricts | `types/` | accès aux données | unitaires : champs inconnus refusés |
| `types/` | contrats TypeScript | rien d'applicatif | code exécutable | vérification des types |
| `tests/` | `unit/` et `integration/` | le module | dépendre de l'ordre d'exécution | s.o. |

Chaque module, y compris `auth` et `dashboard`, a ses propres tests unitaires et d'intégration selon ses responsabilités. La CI échoue si une règle d'import ci-dessus est violée ; M1 le prouve avec un import interdit temporaire.

## 3. Conventions
- Fichiers : `x.controller.ts`, `x.service.ts`, `x.repository.ts`, `x.dto.ts`, `x.types.ts`, `x.rules.ts` (domain), `x.test.ts`.
- Code en anglais, interface et commentaires en français ; un commentaire explique le pourquoi.
- Montants : entiers en FCFA. Dates : stockées en UTC, affichées en `Africa/Porto-Novo`.
- Erreurs typées (400, 401, 403, 404, 409) ; aucun détail interne renvoyé en production.
- Listes paginées ; `select` explicite ; index sur les clés de filtrage.

## 4. Sécurité (non négociable)
Une mesure écrite n'est pas une preuve. Un contrôle n'est « vérifié » que si un test nommé a été exécuté et a réussi sur le commit livré. Sinon son statut est `non vérifié`.

### Autorisation et isolation
- Chaque Server Action et Route Handler est un point d'entrée public : session, rôle, organisation et propriété de l'objet sont vérifiés côté serveur, dans le service. Refus par défaut.
- Un contrôle dans le middleware, la mise en page ou en masquant un bouton ne suffit jamais.
- `organizationId` et `userId` viennent de la session, jamais de la requête.
- Isolation entre organisations ET entre utilisateurs d'une même organisation (parent, client, voyageur, agent, conseiller).
- Aucune donnée privée dans un cache partagé ; réponses privées en `no-store`.

### Sessions
- Cookies `HttpOnly`, `Secure`, `SameSite` ; identité validée auprès de Supabase Auth côté serveur, jamais sur la seule lecture du cookie.
- Aucun jeton dans `localStorage`, une URL ou un journal.
- Expiration, déconnexion et retrait de rôle testés : l'accès aux données cesse dès la requête suivante (appartenance relue en base).
- Le délai de validité d'un jeton déjà émis est documenté.

### Routes et API
- Zod strict, taille des corps limitée, méthodes non prévues refusées.
- CSRF : vérification d'origine ou jeton sur toute mutation par cookie.
- Débit limité (connexion, inscription, codes, liens publics, webhooks), avec compteur persistant et non en mémoire.
- Webhooks : signature sur le corps brut, horodatage, anti-rejeu. Cron : secret obligatoire.
- Liens publics : jeton aléatoire d'au moins 128 bits, haché en base, expirant et révocable.
- CSP et en-têtes de sécurité ; pas de `dangerouslySetInnerHTML` sur une donnée saisie ; redirections limitées à une liste.

### Données et secrets
- Secrets côté serveur uniquement, jamais en `NEXT_PUBLIC_`. `.env.example` sans valeur réelle.
- Tables dans un schéma dédié **non exposé** par la Data API ; droits retirés à `anon` et `authenticated`. Prisma ne transmet pas l'identité de l'utilisateur à la base : l'autorisation est dans les services.
- Un rôle PostgreSQL d'exécution par application, limité à son schéma, distinct du rôle de migration.
- La clé `service_role` (ou secrète) contourne les protections et vaut pour **tout** le projet Supabase. En projet partagé, éviter de l'utiliser ; si elle est indispensable, isoler l'application dans son propre projet. Aucune IA de développement ne reçoit de clé distante.
- Projet partagé : les comptes Auth sont communs. Aucun droit sans `Membership` dans l'application.
- Fichiers en bucket privé, type et taille contrôlés, URL signées courtes délivrées après autorisation.
- Journaux et messages d'erreur sans mot de passe, jeton, secret ni donnée personnelle inutile. Données exclusivement fictives.
- Le service worker ne met en cache aucune réponse privée.

### Preuves obligatoires
| ID | Test à exécuter | Résultat attendu |
|---|---|---|
| SEC-01 | route ou action privée sans session | 401 ou redirection, aucune donnée |
| SEC-02 | rôle non autorisé | 403, base inchangée |
| SEC-03 | objet d'une autre organisation | 404, base inchangée |
| SEC-04 | objet d'un autre utilisateur de la même organisation, si la propriété s'applique | 404, base inchangée |
| SEC-05 | champ inconnu, `organizationId` ou `role` injecté | 400 |
| SEC-06 | session expirée, déconnectée, rôle retiré | accès refusé |
| SEC-07 | mutation depuis une origine étrangère | refus |
| SEC-08 | dépassement de débit | 429 |
| SEC-09 | lecture des tables métier par la Data API avec la clé publique | refus |
| SEC-10 | recherche de secrets (historique et bundle navigateur) et audit des dépendances | aucun secret ; aucune faille haute ou critique non traitée |

Les tests d'accès appellent directement le serveur, pas seulement l'interface. Chaque module tient dans `docs/security.md` un tableau : ID, test, commit, statut (`réussi`, `échoué`, `non vérifié`, `sans objet` avec raison). Les routes publiques (webhooks, liens) ont leurs propres cas de refus. Ces tests ne remplacent pas une revue indépendante avant tout usage réel.

## 5. Paiements, notifications, tâches
- Interface `PaymentProvider` avec un simulateur : succès, échec, attente, webhook signé, doublon. Aucun argent réel.
- Webhook : signature vérifiée, identifiant d'événement unique, montant comparé à la valeur en base.
- SMS, WhatsApp et e-mail : adaptateurs simulés, signalés « Démo » à l'écran.
- Tâches : table `Job` (statut, tentatives, prochaine exécution, clé unique), déclenchée par Supabase Cron via une route protégée par secret.
- Concurrence : contrainte ou verrou en base, jamais une simple vérification dans le code.

## 6. Interface et PWA
- Mobile d'abord (360 px) puis desktop ; tableaux en cartes sur mobile.
- États chargement, vide, erreur, succès sur chaque écran.
- Manifest, icônes, page hors ligne, guide d'installation iOS. Pas d'écriture hors ligne sauf mention.
- Contraste, navigation clavier, libellés de formulaire.
- La capture sert d'inspiration : nom, couleurs, logo et mise en page propres. Ne pas reprendre sa marque, ses photos ni ses textes.
- Applications privées : `noindex`. Pas de SEO ni de règles multi-continents.

## 7. Git, CI, livrables
- Un dépôt par projet. Une branche et une Pull Request par module ; commits `type(module): message`.
- CI : installation figée, lint, types, frontières d'architecture, tests unitaires, intégration (service PostgreSQL), build, e2e, audit des dépendances, scan de secrets.
- La CI ne dépend d'aucun projet distant : les tests de session, de fichiers et de Data API (SEC-06, SEC-09) tournent sur Supabase local (CLI, Docker). Les doublures sont réservées aux tests unitaires. Impossible à exécuter = `non vérifié`. Avant mise en ligne, rejouer sur le projet distant.
- Couverture visée : 90 % du `domain`, tous les chemins critiques en intégration. Un pourcentage ne remplace pas un test utile.
- ZIP si demandé ou sans Pull Request : sans `node_modules`, `.next`, `.env`.

## 8. README obligatoire
Il doit permettre de reprendre le code sans l'IA qui l'a écrit : une ligne par module, le trajet d'une requête réelle à travers les couches, et le schéma Mermaid tenu à jour.
Objectif et fonctionnement ; technologies ; architecture ; dossiers et modules ; rôle des couches ; dépendances entre modules ; schéma Mermaid ; installation, configuration, lancement, tests ; comptes de démo ; limites et simulations.

## 9. pnpm sur le poste d'Eya
pnpm garde les paquets dans un magasin commun et les relie dans chaque projet. Chaque dépôt garde son `package.json` et son lockfile.
```bash
corepack enable          # ou installer pnpm selon sa documentation
pnpm store path          # emplacement du magasin
pnpm install --frozen-lockfile
pnpm store prune         # de temps en temps : retire les paquets inutilisés
```
Garder les projets sur le même disque que le magasin (sinon pnpm copie au lieu de relier). Ne pas copier un `node_modules` d'un projet à l'autre. Les dossiers `.next` et les navigateurs de test occupent aussi de la place.

## 10. Hébergement
- Un déploiement et une URL par dépôt.
- Les démos servent à prospecter : Vercel Hobby (non commercial) est à écarter. Options : Vercel Pro (payant) ou essai de Cloudflare Workers sur un pilote (limites CPU à mesurer). Revérifier les conditions au moment du choix.
- Supabase gratuit : 2 projets actifs, 500 Mo par base, pause après une semaine d'inactivité, pas de sauvegarde. Démarrage : un projet partagé, un schéma et un rôle par application. Quotas, Auth et pannes restent communs ; passer à un projet séparé et payant pour tout vrai client.
- Aucune IA ne met en ligne ni ne crée de service payant sans accord.
