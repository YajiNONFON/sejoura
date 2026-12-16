# Séjoura · Contrôles de sécurité, état après M1

Légende : **réussi** = test exécuté par l'assistant de développement sur PostgreSQL 16 local (sans Supabase) ; **non vérifié** = nécessite Supabase local, à exécuter par Eya ; **à venir** = concerne un module futur ; **s.o.** = sans objet, raison écrite.

| ID | Contrôle | Module | État | Test (nom) |
|---|---|---|---|---|
| SEC-01 | Sans session : 401, aucune donnée | auth | réussi (service + contrôle statique des pages) ; page réelle dans le navigateur : non vérifié | `session.test.ts › SEC-01`, `routes.guard.test.ts` |
| SEC-02 | Rôle non autorisé : 403, base inchangée | auth | réussi | `permissions.matrix.test.ts`, `members.test.ts`, `settings.test.ts`, `platform.test.ts › SEC-A1` |
| SEC-03 | Objet d'un autre établissement : 404, base inchangée | auth | réussi | `session.test.ts › SEC-03` |
| SEC-04 | Propriété par utilisateur | auth | réussi pour le profil (chacun ne modifie que son nom) ; s.o. pour les autres objets : ils appartiennent à l'hôtel | `settings.test.ts › SEC-04/05` |
| SEC-05 | Champs inconnus ou injectés : 400 | auth | réussi | `dto.test.ts`, `members.test.ts`, `settings.test.ts` |
| SEC-06 | Session expirée, déconnectée, rôle retiré | auth | rôle retiré et suspensions : réussi (relu en base à chaque requête) ; expiration et déconnexion réelles Supabase : **non vérifié** | `session.test.ts`, `tests/supabase/supabase.test.ts` |
| SEC-07 | Origine des mutations (CSRF) | auth | réussi (fonction et contrôle statique) ; navigateur réel : non vérifié | `origin.test.ts`, `routes.guard.test.ts` |
| SEC-08 | Limitation de débit persistante | auth | réussi (compteur en base) | `audit.auth.test.ts › SEC-08` |
| SEC-09 | Data API Supabase sans accès aux tables | auth | **non vérifié** (droits retirés à anon et authenticated dans `grants.sql`) | `tests/supabase/supabase.test.ts › SEC-09` |
| SEC-10 | Aucun secret, dépendances | dépôt | scan local réussi ; `npm audit` et gitleaks : exécutés par la CI GitHub | `scripts/scan-secrets.ts`, `.github/workflows/ci.yml` |
| SEC-A1 | Rôles d'hôtel sur la plateforme : 403 | auth | réussi | `platform.test.ts › SEC-A1` |
| SEC-A2 | Administrateur sur les fonctions d'hôtel : 403 | auth | réussi | `platform.test.ts › SEC-A2` |
| SEC-A3 | Motif obligatoire, journal dans la même transaction | auth | réussi | `platform.test.ts › SEC-A3`, `dto.test.ts` |
| SEC-A4 | Journal : aucune modification ni suppression | auth | réussi | `audit.integrity.test.ts › SEC-A4` |
| SEC-A5 | Aucun secret dans le journal | auth | réussi | `audit.sanitize.test.ts`, `audit.integrity.test.ts › SEC-A5` |
| SEC-A6 | Altération détectée | auth | réussi | `audit.integrity.test.ts › SEC-A6` |
| SEC-A7 | Suspension : accès coupé à la requête suivante | auth | réussi | `platform.test.ts › CA-M1-8` |
| SEC-A8 | Pas de suspension de soi-même ni du dernier administrateur (y compris en parallèle) | auth | réussi | `platform.test.ts › SEC-A8` |
| SEC-A9 | Aucune création d'administrateur par le web | auth | réussi côté base (droits) ; l'application n'expose aucune route de création | `platform.test.ts › SEC-A9` |
| SEC-A10 | Pas de cumul administrateur / membre d'hôtel | auth | réussi | `platform.test.ts › SEC-A10` |
| SEC-A11 | Fonctions de plateforme des autres modules | rooms | réussi pour rooms (jeton de plateforme exigé, aucun champ de chambre exposé) ; reservations, stays, revenue : à venir (M3 à M5) | `rooms.service.test.ts › SEC-A11` |
| SEC-A12 | Administrateur suspendu : accès coupé | auth | réussi | `platform.test.ts › SEC-A12` |

## Limites connues
- Politique de sécurité du contenu : scripts en ligne encore autorisés (Next.js) : à durcir avec des nonces.
- Authentification à deux facteurs de l'administrateur : recommandée, hors V1.
- Une chaîne de hachage détecte une altération du journal, elle ne l'empêche pas pour un administrateur de base de données.
- Le rôle d'un membre ayant plusieurs établissements n'est pas géré en V1 (le plus ancien est utilisé).

## Chambres (M2)
| ID | Contrôle | État | Test |
|---|---|---|---|
| SEC-01 | Page Chambres sans session : redirection vers la connexion | contrôle statique réussi ; navigateur réel non vérifié | `routes.guard.test.ts` |
| SEC-02 | Tarif, création, modification, maintenance : rôles non autorisés refusés (403, refus journalisé) | réussi | `rooms.service.test.ts` |
| SEC-03 | Chambre d'un autre hôtel : 404, base inchangée | réussi | `rooms.service.test.ts › SEC-03` |
| SEC-05 | Champs inconnus ou injectés (organizationId, state, rate) : 400 | réussi | `dto.test.ts`, `rooms.service.test.ts › SEC-05` |
| — | Le Ménage ne reçoit aucun montant (absence de la propriété, pas seulement masquée à l'écran) | réussi | `rooms.service.test.ts › CA-M2-5` |
