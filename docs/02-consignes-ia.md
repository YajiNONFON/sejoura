# Consignes aux IA de développement

## Préparer chaque dépôt
Copier dans `docs/` : `00-socle.md`, `02-consignes-ia.md`, la fiche du projet et ses images (dossier `captures/`).

## Message à coller
> Tu développes l'application décrite dans `docs/<FICHE>`, dans ce dépôt uniquement. Lis en entier `docs/00-socle.md`, `docs/02-consignes-ia.md`, la fiche et regarde ses captures. La capture donne le style, la fiche donne le métier. Réalise uniquement M0, puis arrête-toi et attends ma validation écrite. Ensuite, un module à la fois, dans l'ordre. N'invente aucune règle métier et n'annonce jamais un test réussi sans l'avoir exécuté. Aucune fonctionnalité d'IA.

Remplacer `<FICHE>` :

| IA | Dépôt | Fiche | Captures |
|---|---|---|---|
| 1 | sejoura | 01-sejoura.md | P01-sejoura-a, b, c |
| 2 | scolarys | 02-scolarys.md | P02-scolarys |
| 3 | veripaie | 03-veripaie.md | P03-veripaie |
| 4 | embarqo | 04-embarqo.md | P04-embarqo |
| 5 | roulea | 05-roulea.md | P05-roulea |

## M0 : conception seulement
Aucun code métier, aucune migration. Livrer :
- `docs/schema.md` : tables, colonnes, types, relations, contraintes, index ;
- `docs/permissions.md` : rôle x action x propriété de l'objet ;
- `docs/modules.md` : rôle de chaque module, couches utilisées, dépendances, schéma Mermaid ;
- `docs/contracts.md` : par écran, données reçues, actions, erreurs ;
- `docs/acceptance.md` : critères de la fiche complétés par les cas limites, avec le nom du test prévu ;
- `docs/PROGRESS.md` et la liste des questions ouvertes.

**S'arrêter.** M1 ne commence qu'après un accord écrit d'Eya, reporté dans `PROGRESS.md`. Tout changement ultérieur de modèle, de permission ou de découpage est signalé et revalidé.

## Format de docs/PROGRESS.md
```markdown
# Avancement
M0 validé par Eya : non (date : )

| Module | Statut | Critères réussis | Tests (commande, résultat) | Sécurité | PR / commit |
|---|---|---|---|---|---|
| M0 | à valider | | | | |

## Questions ouvertes
## Limites et points non vérifiés
```
Statuts : `à faire`, `en cours`, `bloqué`, `à valider`, `terminé`. Un module n'est `terminé` que si tous ses critères et contrôles applicables ont un test réussi.

## Boucle par module (à partir de M1)
1. Relire la fiche du module et `docs/PROGRESS.md`.
2. Écrire le plan et les cas de test.
3. Développer domain, puis repositories, services, controllers, écrans.
4. Exécuter toute la CI. Corriger sans désactiver, sauter ni affaiblir un test.
5. Mettre à jour README, schéma Mermaid, `security.md` et `PROGRESS.md`.
6. Ouvrir la Pull Request avec : fonctionnalités, commandes lancées et leurs résultats, captures mobile et desktop, risques restants.
7. Si la CI est verte, le module suivant peut partir de cette branche. Eya relit et fusionne dans l'ordre.

## S'arrêter aussi quand
- une règle est ambiguë ou contredit une autre ;
- un secret, un service réel ou une dépense est nécessaire ;
- une migration détruit des données ;
- un test ne peut pas être exécuté dans l'environnement (le dire, ne jamais annoncer qu'il passe) ;
- l'accès Git ou CI manque (livrer alors un ZIP et le signaler).

## Interdits
Données réelles, secrets dans le code, push forcé, mise en ligne sans accord, fonctionnalité hors périmètre (dont toute IA), résultat de test inventé.
