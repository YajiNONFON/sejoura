# Séjoura · Critères d'acceptation et tests prévus (M0, version 2 : administrateur de la plateforme)

Convention : `fichier › nom du test`. Les tests d'intégration tournent sur un vrai PostgreSQL ; les tests de session, de fichiers et de Data API sur Supabase local (Docker). Un test qui ne peut pas être exécuté est marqué `non vérifié`, jamais `réussi`.
Les chemins sont relatifs à `src/modules/<module>/tests/`.

## Critères de la fiche
| Critère | Énoncé | Test prévu |
|---|---|---|
| CA-M1-1 | CI verte sur dépôt neuf, rouge sur import interdit temporaire | `ci/architecture.check.ts › CA-M1-1 import interdit fait échouer la CI` (+ preuve : PR de démonstration fermée) |
| CA-M1-2 | chaque cellule de la matrice disponible a un test | `auth/integration/permissions.matrix.test.ts › CA-M1-2 matrice rôle × action` (généré depuis `permissions.md`) |
| CA-M1-3 | accès refusé après déconnexion, expiration, retrait de rôle | `auth/integration/session.test.ts › CA-M1-3 déconnexion`, `… expiration`, `… rôle retiré dès la requête suivante` |
| CA-M2-1 | maintenance retire des disponibilités | `rooms/integration/rooms.service.test.ts › CA-M2-1 maintenance retire la chambre des disponibilités` |
| CA-M2-2 | réserver une chambre en maintenance → 409 | `reservations/integration/reservations.service.test.ts › CA-M2-2 chambre en maintenance renvoie 409` |
| CA-M2-3 | Réception modifie un tarif → 403 | `rooms/integration/rooms.service.test.ts › CA-M2-3 réception ne modifie pas un tarif (403)` |
| CA-M3-1 | deux créations simultanées : une réussit, l'autre 409 | `reservations/integration/reservations.concurrency.test.ts › CA-M3-1 deux créations simultanées` (deux transactions parallèles réelles) |
| CA-M3-2 | arrivée le jour du départ précédent acceptée | `reservations/unit/interval.rules.test.ts › CA-M3-2 intervalle semi-ouvert` + `…integration… › CA-M3-2 enchaînement accepté en base` |
| CA-M3-3 | départ ≤ arrivée → 400 | `reservations/unit/reservation.dto.test.ts › CA-M3-3 départ égal ou antérieur` + `…controller… › CA-M3-3 renvoie 400` |
| CA-M4-1 | check-out avec solde dû → 409 ; dérogation Directeur motivée et auditée | `stays/integration/stays.service.test.ts › CA-M4-1 solde dû 409`, `… dérogation exige un motif`, `… dérogation présente dans AuditLog` |
| CA-M4-2 | paiement > solde refusé ; référence en double comptée une fois | `stays/integration/payments.test.ts › CA-M4-2 sur-paiement refusé`, `… référence en double comptée une fois`, `… paid = somme des paiements` |
| CA-M4-3 | après check-out : `A_NETTOYER` ; le Ménage la passe `LIBRE` | `stays/integration/stays.cycle.test.ts › CA-M4-3 cycle réservé, arrivé, parti, à nettoyer, libre` |
| CA-M5-1 | une vente apparaît dans son jour et son service | `revenue/integration/revenue.totals.test.ts › CA-M5-1 totaux par jour et service` |
| CA-M5-2 | annuler crée une écriture inverse et conserve l'originale | `revenue/integration/revenue.reverse.test.ts › CA-M5-2 écriture inverse` + `… impossible d'inverser deux fois` |
| CA-M5-3 | Réception annule → 403 | `revenue/integration/revenue.service.test.ts › CA-M5-3 réception annule 403` |
| CA-M6-1 | chaque indicateur = valeur du jeu de référence | `dashboard/integration/dashboard.reference.test.ts › CA-M6-1 indicateurs égaux au jeu de référence` |
| CA-M6-2 | aucun chiffre d'une autre organisation ni interdit au rôle | `dashboard/integration/dashboard.isolation.test.ts › CA-M6-2 organisation B`, `… Ménage 403` |
| CA-M7-1 | l'administrateur voit établissements, comptes, journal et statistiques ; aucun rôle d'hôtel n'accède à `/admin` | `admin/integration/admin.access.test.ts › CA-M7-1 administrateur autorisé`, `… directeur, réception, ménage : 403` |
| CA-M7-2 | le journal se filtre par utilisateur, établissement, action et période, résultats exacts | `admin/integration/audit.filters.test.ts › CA-M7-2 filtres combinés sur jeu de référence` |
| CA-M7-3 | toute intervention d'administration est journalisée avec motif, dans la même transaction | `admin/integration/admin.audit.test.ts › CA-M7-3 suspension d'établissement journalisée`, `… annulée si la journalisation échoue` |
| CA-M8-1 | scénario vidéo passe en e2e mobile et desktop | `e2e/video-scenario.spec.ts › CA-M8-1 mobile`, `… desktop` |
| CA-M8-2 | dépôt cloné s'installe et se teste avec le seul README | `ci/fresh-clone.yml › CA-M8-2 clone neuf` (job CI qui suit le README mot à mot) |

## Contrôles du socle (SEC) : appliqués par module
Chaque test appelle directement le serveur (action ou route), pas seulement l'interface. Tableau tenu dans `docs/security.md`.
| ID | Modules concernés | Test prévu (nom) |
|---|---|---|
| SEC-01 | tous | `security/sec01.noSession.test.ts › chaque route privée sans session : 401, aucune donnée` (parcourt la liste des routes) |
| SEC-02 | tous | `security/sec02.forbiddenRole.test.ts › rôle non autorisé : 403, base inchangée` |
| SEC-03 | tous | `security/sec03.otherOrg.test.ts › objet de l'hôtel B : 404, base inchangée` |
| SEC-04 | auth (profil), sinon `sans objet` | `security/sec04.sameOrg.test.ts › un membre ne modifie ni son rôle ni celui d'un pair` ; `sans objet` pour les autres objets, raison écrite (propriété = hôtel) |
| SEC-05 | tous | `security/sec05.unknownField.test.ts › champ inconnu, organizationId ou role injecté : 400` |
| SEC-06 | auth | `auth/integration/session.test.ts › SEC-06 expirée, déconnectée, rôle retiré` (Supabase local) |
| SEC-07 | tous les modules à mutation | `security/sec07.csrf.test.ts › origine étrangère refusée` |
| SEC-08 | auth | `auth/integration/rateLimit.test.ts › SEC-08 429 après dépassement, compteur persistant après redémarrage` |
| SEC-09 | schéma | `security/sec09.dataApi.test.ts › lecture des tables avec la clé publique refusée` (Supabase local) |
| SEC-10 | dépôt | `ci/secrets.scan` et `ci/audit` : aucun secret (historique et bundle), aucune faille haute ou critique non traitée |

## Contrôles propres au métier
| ID | Test prévu |
|---|---|
| SM-1 | `reservations/integration/reservations.service.test.ts › SM-1 le Ménage lit une réservation : 403, ni téléphone ni montant` |
| SM-2 | `reservations/integration/reservations.service.test.ts › SM-2 total ou montant envoyé par le navigateur refusé` ; `stays/… › SM-2 montant de paiement borné au solde serveur` |
| SM-3 | `reservations/integration/reservations.isolation.test.ts › SM-3 hôtel B ne lit ni ne modifie une réservation de l'hôtel A` |

## Cas limites : règle écrite proposée et test
| Cas | Règle proposée (à valider) | Test prévu |
|---|---|---|
| **Chevauchement** | Intervalle `[arrivée, départ)` : une nuit appartient à la date d'arrivée. Chevauchement de nuits = refus 409 par la contrainte d'exclusion, jamais par une simple vérification applicative. Les réservations `ANNULEE` et `PARTIE` ne bloquent pas. | `reservations.concurrency.test.ts › cas limite chevauchement partiel, total, inclus, identique` |
| **Annulation avec acompte** | Annulation possible uniquement tant que la réservation est `RESERVEE` (jamais après check-in). Les paiements déjà enregistrés **restent inscrits** (aucune suppression) ; aucun remboursement automatique n'existe (pas d'argent réel) ; la note d'annulation doit indiquer le sort de l'acompte ; l'annulation est auditée. La chambre redevient réservable sur ces dates. | `reservations/integration/cancel.test.ts › annulation conserve les paiements`, `… refusée après check-in (409)`, `… libère les dates`, `… auditée` |
| **Changement de chambre** | Avant check-in seulement : la nouvelle chambre doit être libre sur toute la période (même contrainte d'exclusion, 409 sinon) ; `nightlyRate` et `total` sont recalculés avec le tarif de la nouvelle chambre ; si `paid` > nouveau total → 409. Pendant le séjour : refusé en V1 (409 « changement en cours de séjour non géré »). | `reservations/integration/move.test.ts › changement avant arrivée recalcule le total`, `… vers chambre occupée 409`, `… paid supérieur au nouveau total 409`, `… en cours de séjour 409` |
| **Passage de minuit** | « Aujourd'hui » = date locale `Africa/Porto-Novo` (UTC+1), jamais la date UTC : à 23:30 UTC, il est 00:30 le lendemain à Cotonou. Check-in autorisé à partir de la date d'arrivée ; check-out à tout moment après le check-in ; un séjour dont la date de départ est dépassée reste `ARRIVEE` et est signalé « départ dépassé » (liste Départs). Les ventes sont rangées par jour local. | `shared/format/tests/unit/clock.test.ts › passage de minuit UTC vs Porto-Novo` ; `stays/integration/midnight.test.ts › check-in à 00:30 locale`, `… départ dépassé signalé` ; `revenue/integration/midnight.test.ts › vente à 23:30 UTC comptée au jour local suivant` |

## Autres critères proposés (complètent la fiche)
| ID | Critère | Test prévu |
|---|---|---|
| CA-M1-4 | un utilisateur ne peut pas s'attribuer un rôle | `auth/integration/members.test.ts › CA-M1-4 auto-attribution refusée (403)` |
| CA-M1-5 | on ne peut pas retirer le dernier Directeur | `auth/unit/roles.rules.test.ts › CA-M1-5 dernier directeur` |
| CA-M2-4 | transitions d'état valides et refusées | `rooms/unit/room.rules.test.ts › CA-M2-4 matrice des transitions` |
| CA-M2-5 | le Ménage ne reçoit aucun tarif | `rooms/integration/rooms.service.test.ts › CA-M2-5 DTO ménage sans rate` |
| CA-M3-4 | `total` = nuits × tarif de la chambre, calculé serveur | `reservations/unit/price.rules.test.ts › CA-M3-4 total` |
| CA-M4-4 | `paid` toujours égal à la somme des paiements | `stays/integration/payments.test.ts › CA-M4-4 cohérence paid` |
| CA-M5-4 | vente liée à une réservation non en cours refusée | `revenue/integration/revenue.service.test.ts › CA-M5-4 réservation non ARRIVEE 409` |
| CA-M1-10 | un utilisateur modifie son propre nom ; seul le Directeur modifie le nom de l'hôtel (audité) | `auth/integration/settings.test.ts › CA-M1-10 compte personnel`, `… nom d'hôtel directeur seulement`, `… autre rôle 403` |
| CA-M6-3 | Analytique : mêmes valeurs que le tableau de bord ; Ménage 403 | `dashboard/integration/analytics.test.ts › CA-M6-3 cohérence avec le tableau de bord`, `… ménage 403` |
| CA-M8-3 | la page Support est accessible à tous les rôles d'hôtel et ne contient aucune donnée privée | `e2e/support.spec.ts › CA-M8-3 accès par rôle` |
| CA-UI-3 | la barre du haut affiche avatar et déconnexion ; la déconnexion ferme la session côté serveur | `e2e/topbar.spec.ts › CA-UI-3 déconnexion` |
| CA-UI-1 | chaque écran : 360 px et desktop, 4 états, contraste | `e2e/screens.spec.ts › CA-UI-1 <écran> mobile`, `… desktop` ; captures jointes à la PR |
| CA-UI-2 | fidélité visuelle aux captures (couleurs, police, structure) | revue visuelle par Eya sur captures comparées dans la PR (non automatisable à 100 %) |
| CA-AI-0 | aucune fonctionnalité d'IA | `ci/no-ai.check.ts › aucune dépendance, route, clé ni libellé d'assistant IA` |

## Rôle global : Administrateur de la plateforme et traçabilité (ajout de la version 2)
Les contrôles SEC-01 à SEC-10 du socle restent valables. S'y ajoutent les contrôles propres à ce rôle. Chaque test appelle directement le serveur.

### Journal et traçabilité (M1)
| ID | Critère | Test prévu |
|---|---|---|
| CA-M1-6 | connexion réussie, échouée et déconnexion écrivent un événement avec utilisateur, date, résultat | `auth/integration/audit.auth.test.ts › CA-M1-6 connexion réussie`, `… échouée sans révéler si le compte existe`, `… déconnexion` |
| CA-M1-7 | un acte métier et sa ligne d'audit réussissent ou échouent ensemble | `auth/integration/audit.transaction.test.ts › CA-M1-7 rollback retire acte et trace` |
| CA-M1-8 | compte suspendu ou établissement suspendu : accès refusé dès la requête suivante, réactivation rétablit | `auth/integration/suspension.test.ts › CA-M1-8 compte suspendu`, `… établissement suspendu`, `… réactivation` |
| CA-M1-9 | le Directeur lit le journal de son hôtel seulement ; Réception et Ménage : 403 | `auth/integration/audit.read.test.ts › CA-M1-9 directeur son hôtel`, `… autre hôtel 404`, `… réception 403`, `… ménage 403` |

### Sécurité propre à l'administrateur et au journal
| ID | Test à exécuter ; il doit réussir | Module |
|---|---|---|
| SEC-A1 | chaque route `/admin` et chaque fonction de plateforme appelée par Directeur, Réception, Ménage : 403, base inchangée, événement `security.access_denied` écrit | admin |
| SEC-A2 | l'administrateur appelle directement chaque route et action d'hôtel (planning, chambres, réservation, paiement, vente, client) : 403, aucune donnée | admin, tous |
| SEC-A3 | intervention d'administration sans motif ou motif < 10 caractères : 400 ; avec motif : ligne d'audit `PLATFORM_ADMIN` avec établissement visé, motif et résultat | admin |
| SEC-A4 | `UPDATE`, `DELETE`, `TRUNCATE` sur `AuditLog` avec le rôle d'exécution : refusés ; avec le rôle de migration : bloqués par le trigger | auth |
| SEC-A5 | aucun mot de passe, jeton, clé, cookie, téléphone ni e-mail en clair dans `AuditLog` : on injecte ces valeurs dans les entrées et les métadonnées, puis on scanne la table | auth |
| SEC-A6 | altération d'une ligne par un rôle privilégié détectée par `verifyAuditIntegrity` (retourne la première ligne en défaut) | auth |
| SEC-A7 | suspension d'un compte ou d'un établissement : accès coupé à la requête suivante ; la suspension d'un compte n'affecte pas les autres comptes | auth |
| SEC-A8 | l'administrateur ne peut pas se suspendre ni suspendre le dernier administrateur actif (409) | admin |
| SEC-A9 | aucune route web ne crée, modifie ni supprime un `PlatformAdmin` ; `sejoura_app` n'a que `SELECT` sur cette table | auth |
| SEC-A10 | un compte ne peut être à la fois administrateur de plateforme et membre d'un hôtel (409 à la création) | auth |
| SEC-A11 | fonctions de plateforme des modules : sans jeton `PlatformContext` (erreur de compilation et test d'exécution), et la forme de leur réponse ne contient aucun champ personnel ni montant individuel | admin, rooms, reservations, stays, revenue |
| SEC-A12 | session d'administrateur expirée, déconnectée, compte ou ligne `PlatformAdmin` suspendus : accès refusé dès la requête suivante | auth, admin |

### Tests unitaires et d'intégration du module `admin` (M7)
| Niveau | Test prévu |
|---|---|
| Unitaire | `admin/unit/overview.rules.test.ts › agrégation des séries et pourcentages` ; `admin/unit/reason.dto.test.ts › motif ≥ 10 caractères, champs inconnus refusés` ; `auth/unit/audit.sanitize.test.ts › liste blanche et masquage` ; `auth/unit/audit.hash.test.ts › chaîne de hachage déterministe` |
| Intégration | `admin/integration/organizations.test.ts › création avec premier Directeur, renommage, suspension, réactivation` ; `admin/integration/accounts.test.ts › liste et filtres, suspension, réactivation` ; `admin/integration/overview.reference.test.ts › statistiques égales au jeu de référence` ; `admin/integration/security.view.test.ts › événements de sécurité du jeu de référence` |
| e2e | `e2e/admin.spec.ts › parcours administrateur mobile et desktop : journal filtré, suspension d'un établissement, accès refusé du Directeur suspendu` |

## État M1 (résultats réels)
Commande : `npm run check` sur un clone neuf. Environnement de l'assistant : Node 22, PostgreSQL 16 local, sans Supabase ni Docker. 100 tests unitaires et 64 tests d'intégration réussis.

| Critère | État | Test réel |
|---|---|---|
| CA-M1-1 CI rouge sur import interdit | réussi en local ; la CI GitHub l'exécute | `scripts/arch-selftest.ts` (crée un import interdit, vérifie l'échec, le retire) |
| CA-M1-2 matrice rôle × action | réussi | `permissions.rules.test.ts` (59 cas, matrice écrite à la main) ; `permissions.matrix.test.ts` (service réel, refus journalisés) |
| CA-M1-3 déconnexion, expiration, rôle retiré | rôle retiré, suspension : réussi ; déconnexion et expiration Supabase réelles : **non vérifié** | `session.test.ts` ; `tests/supabase/supabase.test.ts` |
| CA-M1-4 pas d'auto-attribution | réussi | `members.test.ts › CA-M1-4` |
| CA-M1-5 dernier Directeur (y compris en parallèle) | réussi | `roles.rules.test.ts` ; `members.test.ts › CA-M1-5` |
| CA-M1-6 connexion, échec, déconnexion journalisés | réussi | `audit.auth.test.ts` |
| CA-M1-7 acte et trace atomiques | réussi | `audit.transaction.test.ts` |
| CA-M1-8 suspensions | réussi | `platform.test.ts › CA-M1-8` |
| CA-M1-9 journal de l'hôtel | réussi | `audit.read.test.ts` |
| CA-M1-10 paramètres | réussi (service) ; écran : à vérifier à la main | `settings.test.ts` |

## État M2 (résultats réels)
Commande : `npm run check`. Environnement de l'assistant : Node 22, PostgreSQL 16 local. 215 tests unitaires et 85 tests d'intégration réussis (21 propres au module rooms).

| Critère | État | Test réel |
|---|---|---|
| CA-M2-1 maintenance retire des disponibilités | réussi | `rooms.service.test.ts › CA-M2-1` (liste des chambres réservables, entrée et sortie journalisées) |
| CA-M2-2 réserver une chambre en maintenance : 409 | règle côté chambres réussie ; test de bout en bout avec la réservation prévu en M3 | `rooms.service.test.ts › CA-M2-2` (`assertRoomBookable`) |
| CA-M2-3 tarif : Réception 403 | réussi | `rooms.service.test.ts › CA-M2-3` (403, tarif inchangé, refus journalisé, ancien et nouveau tarif dans l'audit) |
| CA-M2-4 transitions valides et refusées | réussi | `transitions.rules.test.ts` (toutes les paires, par origine et par rôle) ; `rooms.service.test.ts › transitions d'état` (dont deux changements simultanés : un seul aboutit) |
| CA-M2-5 le Ménage ne reçoit aucun tarif | réussi | `rooms.service.test.ts › CA-M2-5` |
| SEC-01 à SEC-05, SEC-A11 | réussis | `rooms.service.test.ts › SEC-03 / SEC-05 / SEC-01`, `› SEC-A11`, `dto.test.ts`, `permissions.matrix.test.ts` |
