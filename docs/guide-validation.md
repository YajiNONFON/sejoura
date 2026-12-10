# Séjoura · Guide de validation et de mise sur GitHub

## 1. Créer le dépôt GitHub (une seule fois)
1. Sur github.com : **New repository**.
   - Nom : `sejoura`
   - Visibilité : **Private**
   - Description : `Séjoura : plateforme de gestion hôtelière (réservations, chambres, séjours, recettes annexes). Next.js, TypeScript, PostgreSQL. Démonstration, données fictives.`
   - Ne cocher ni README, ni .gitignore, ni licence (ils existent déjà dans le dossier).
2. Dans un terminal, depuis le dossier où tu as décompressé le ZIP :
```bash
cd sejoura
git init -b main
git add README.md .gitignore
git commit -m "chore: initialisation du dépôt"
git remote add origin git@github.com:<TON-COMPTE>/sejoura.git   # ou l'URL HTTPS affichée par GitHub
git push -u origin main
```

## 2. Valider M0 (conception, pas de code)
**Ce que tu fais, dans l'ordre :**
1. Ouvrir `docs/PROGRESS.md`, lire le tableau « Questions ouvertes » (Q1 à Q22). Pour chaque ligne, répondre **OK** (la proposition par défaut est retenue) ou donner ta correction. Tu peux me répondre « OK pour tout sauf Q3, Q9… ».
2. Parcourir les documents et contrôler les 4 critères d'acceptation de M0 de la fiche :
   - `permissions.md` : chaque rôle (Directeur, Réception, Ménage) et chaque action ont une permission écrite ;
   - `contracts.md` : chaque écran a ses données, actions et erreurs ;
   - `acceptance.md` : chaque critère a un test prévu avec son nom ;
   - `modules.md` : le schéma Mermaid ne contient aucun cycle (l'ordre de lecture `auth → rooms → reservations → stays → revenue → dashboard` le montre).
3. Regarder `ui-reference.md` à côté de tes captures : c'est ma lecture du style à reproduire. Dis-moi si un point est faux.
4. Mettre le document sur GitHub :
```bash
git switch -c docs/m0-conception
git add docs
git commit -m "docs(m0): conception initiale"
git push -u origin docs/m0-conception
```
   Sur GitHub, ouvrir la **Pull Request** `docs/m0-conception` vers `main`, relire les fichiers dans l'onglet *Files changed*.
5. Quand tout te convient : m'écrire **« M0 validé »**. Je corrige `docs/PROGRESS.md` (ligne « M0 validé par Eya : oui (date : … ») avec tes réponses, tu fusionnes la PR (**Merge**), et je démarre M1.

**Je ne commence pas M1 avant ton « M0 validé » écrit.**

## 3. Valider un module (modèle valable de M1 à M7)
À chaque livraison, je te donnerai un bloc « Comment valider » rempli avec les valeurs exactes. Il suivra toujours ce plan :

1. **Récupérer** la branche du module (`git fetch`, `git switch <branche>`), ou décompresser le ZIP si Git n'est pas disponible.
2. **Installer** : `pnpm install --frozen-lockfile`, copier `.env.example` vers `.env`, démarrer la base locale.
3. **Lancer les tests** : les commandes exactes et le résultat attendu (nombre de tests réussis) seront écrits dans la livraison ; les tests que je n'ai pas pu exécuter seront marqués `non vérifié`.
4. **Lancer l'application** (`pnpm dev`) et se connecter avec les comptes de démo (Directeur, Réception, Ménage).
5. **Parcours à faire à la main**, écran par écran, avec ce qu'on doit voir, à **360 px** puis sur **desktop** ; les cas d'erreur à provoquer (ex. réserver deux fois la même chambre : le message 409 attendu).
6. **Comparer avec la capture** : couleurs, police, structure ; liste des écarts connus.
7. **Cocher la liste de contrôle** : critères CA du module, contrôles SEC du module, états vide / erreur / chargement, aucune IA.
8. **Si tout est bon** : écrire « Module Mx validé » ; je mets `PROGRESS.md` à jour ; sur GitHub, **Merge** de la PR du module dans l'ordre (M1, puis M2, …) ; le module suivant part de cette branche.
9. **Si quelque chose ne va pas** : me dire l'étape, ce que tu as vu et ce que tu attendais ; je corrige sans affaiblir un test.

## 4. Règles Git rappelées
Une branche et une Pull Request par module (`feat/m1-auth`, `feat/m2-rooms`…). Commits `type(module): message`. Pas de push forcé. Pas de mise en ligne ni de service payant sans ton accord. Aucune clé distante donnée à l'IA de développement ; jamais de secret dans le code.
