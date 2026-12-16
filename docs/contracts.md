# Séjoura · Contrats d'écran (M0, version 2 : ajout de l'espace d'administration)

Pour chaque écran : données reçues, actions, erreurs, visibilité par rôle. Interface en français. Montants en FCFA (`10 500 FCFA`), dates `jj/MM/aa`, fuseau `Africa/Porto-Novo`. Chaque écran a ses 4 états : chargement, vide, erreur, succès. Toute réponse privée est `no-store`.

Erreurs communes : `400` entrée invalide (liste des champs en français) · `401` session absente ou expirée (redirection vers Connexion) · `403` « Vous n'avez pas le droit d'effectuer cette action. » · `404` « Élément introuvable. » (aussi pour un objet d'une autre organisation) · `409` conflit (message métier précis) · `429` « Trop de tentatives, réessayez dans quelques minutes. »

## Coque d'application (toutes pages privées)
- Reçoit : hôtel (nom), date du jour (fuseau hôtel), nom complet et rôle de l'utilisateur, menu selon le rôle.
- Barre du haut : sélecteur d'hôtel, date, `Nouvelle réservation` (Directeur, Réception uniquement), nom de l'utilisateur, **avatar (initiales)** et **bouton de déconnexion** (`aria-label` « Se déconnecter »). Aucun bouton ni route d'assistant IA.
- Menu : Directeur et Réception → Tableau de bord, Planning, Chambres, Analytique, Paramètres, Support ; Directeur seulement → Équipe ; Ménage → Chambres, Paramètres (compte), Support. Paramètres et Support sont sous un séparateur, comme sur les captures.

## Connexion `(auth)`
- Reçoit : rien. Envoie : e-mail, mot de passe.
- Erreurs : `400` champs ; `401` identifiants incorrects (message identique que le compte existe ou non) ; `429` débit ; `403` compte sans appartenance active.
- Après succès : Directeur/Réception → Tableau de bord ; Ménage → Chambres ; Administrateur de la plateforme → Vue d'ensemble de la plateforme.
- Chaque tentative (réussie ou non) écrit un événement d'audit ; compte suspendu ou établissement suspendu : `403` avec message neutre (« Accès suspendu. Contactez l'administration. »).

## Équipe (Directeur) : minimal, Q16
- Reçoit : membres de son hôtel (nom, e-mail masqué en partie, rôle, statut).
- Actions : ajouter un membre avec rôle (le compte est créé avec un mot de passe provisoire affiché une seule fois au Directeur, jamais enregistré ni journalisé ; la personne le change dans Paramètres), changer un rôle, retirer.
- Erreurs : `403` pour tout autre rôle ; `409` retirer ou rétrograder le dernier Directeur actif, ou agir sur soi-même.

## Chambres `(app)/chambres` (M2)
- Reçoit : liste groupée par étage, filtrable par type et état. Par chambre : `id`, `number`, `type`, `floor`, `state`. **`rate` uniquement pour Directeur et Réception.**
- Actions : changer l'état (selon permissions et transitions) ; Directeur : créer / modifier une chambre, modifier un tarif.
- Erreurs : `403` (Réception qui modifie un tarif), `409` transition invalide, `409` numéro déjà utilisé, `400` tarif ≤ 0.
- Présentation : une tuile par chambre, regroupées par étage, bord gauche coloré selon l'état (légende : Libre, Occupée, À nettoyer, Maintenance) ; filtres type, état, étage ; adaptée à 360 px. Le Ménage voit « Marquer propre » sur une chambre à nettoyer et « Marquer à nettoyer » sur une chambre libre ; le Directeur voit en plus « Mettre en maintenance » / « Remettre en service » et « Modifier » (numéro, type, étage, tarif). États : chargement, vide, erreur.

## Planning `(app)/planning` (M3)
- Reçoit : plage de 16 jours (défaut : aujourd'hui + 15), chambres groupées par type, réservations de la plage avec `guestName`, `source`, `status`, statut de paiement (Payé / Partiel / Impayé), `arrival`, `departure`, indicateur « chambre indisponible » si la chambre est en maintenance. Compteurs : occupées, arrivées/départs du jour, réservées. **Téléphone et montants uniquement dans le détail, pour Directeur et Réception.**
- Actions : naviguer dans les jours, filtrer / rechercher un client, `Nouvelle réservation`, ouvrir le détail, déplacer (avant l'arrivée), annuler, enregistrer un acompte.
- Erreurs : `400` départ ≤ arrivée ou date invalide ; `409` chambre déjà prise sur la période ; `409` chambre en maintenance ; `403` Ménage ; `404` réservation d'un autre hôtel.
- Mobile : liste de cartes par jour au lieu de la grille.

### Détail de réservation (panneau latéral / feuille)
- Reçoit : client (nom, téléphone), chambre, dates, nuits, total, payé, solde, historique des paiements, canal.
- Actions : Check-in, Encaisser, Check-out, Déplacer, Annuler (selon statut et rôle).

## Séjours : modales rattachées au Planning et au Tableau de bord (M4)
- Check-in : reçoit la réservation `RESERVEE` ; erreurs `409` (pas encore le jour d'arrivée, chambre pas `LIBRE`, maintenance).
- Encaisser : envoie montant, méthode (`CASH` ou `MOBILE_MONEY_SIM` marqué « Démo »), référence (générée pour l'espèce). Erreurs : `400` montant ≤ 0 ; `409` montant > solde ; `409` référence réutilisée pour autre chose ; doublon identique : renvoie le paiement existant.
- Check-out : reçoit le solde. Si solde > 0 : `409` ; le Directeur voit un champ « Motif de la dérogation » (≥ 10 caractères) et valide. Chambre → `A_NETTOYER`.

## Tableau de bord `(app)/` (M6) : Directeur et Réception
Mise en page identique à la capture : 3 colonnes (Analyse + Clients à gauche, Hébergement + Recettes annexes au centre, tuile + Événements à droite).
| Bloc | Données reçues | Actions | Erreurs |
|---|---|---|---|
| Analyse | séries par jour de la période (Semaine / Mois) : réservations créées, arrivées effectives, annulées ; infobulle « N réservations » (Q15) | choisir indicateur et période | `400` période inconnue |
| Hébergement | par chambre : numéro, étage, état (Libre / Occupée / À nettoyer / Indisponible) ; filtre Étage | choisir l'étage | — |
| Clients | arrivées et séjours en cours du jour : nom, badge Premium (Q8), chambre, arrivée, départ ; paginé | « Voir tout » → Planning | — |
| Recettes annexes | par service : total de la période et part du total (barre) | choisir la période | — |
| Tuile d'occupation | taux d'occupation du jour, nombre de chambres occupées sur disponibles (remplace la note « 4,8 sur 50 avis » absente de la fiche, Q1) | — | — |
| Événements | mois affiché, jours avec événements (points), liste des événements du jour sélectionné (titre, heure) | mois précédent / suivant, choisir un jour | — |

Chaque valeur provient d'un module, jamais d'une constante (CA-M6-1) ; aucune valeur d'un autre hôtel ni interdite au rôle (CA-M6-2).

## Événements (Directeur) : modale
- Envoie : titre, date et heure. Erreurs : `400` titre vide ou trop long ; `403` autres rôles.

## Ventes annexes (M5) : modale « Nouvelle vente »
- Envoie : service, montant, réservation (optionnelle, doit être `ARRIVEE`), date/heure (défaut : maintenant).
- Actions : enregistrer ; Directeur : annuler une vente (confirmation, crée l'écriture inverse).
- Erreurs : `400` montant ≤ 0 ; `409` réservation non en cours ; `409` vente déjà annulée ; `403` annulation par la Réception.

## Analytique `(app)/analytique` (M6) : Directeur et Réception
- Reçoit (période Semaine / Mois) : taux d'occupation, réservations créées, arrivées effectives, recettes annexes totales (4 indicateurs) ; séries des réservations par jour (mêmes que le tableau de bord) ; occupation par type de chambre ; recettes annexes par service.
- Mêmes règles et mêmes sources que le tableau de bord (CA-M6-1, CA-M6-2). Erreurs : `403` Ménage, `400` période inconnue.

## Paramètres `(app)/parametres` (M1)
- **Compte** (tous les rôles) : nom complet modifiable, e-mail et rôle en lecture seule, changement de mot de passe, « Se déconnecter partout ». Chacun ne modifie que son propre compte.
- **Hôtel** (Directeur seulement) : nom, fuseau horaire et devise en lecture seule en V1 (seul le nom est modifiable, audité) ; lien vers les chambres et tarifs.
- **Préférences** : langue (français), format `jj/MM/aa`, semaine du lundi, affichés en lecture seule en V1.
- Erreurs : `403` section Hôtel pour un autre rôle ; `400` nom vide ou trop long.

## Support `(app)/support` (M8)
- Page statique : questions fréquentes avec recherche, coordonnées du support (à fournir : e-mail, WhatsApp, horaires). Accessible à tous les rôles d'hôtel ; aucune donnée privée.
- Le bouton « Envoyer une demande » ouvre le client e-mail ou WhatsApp du support (aucune table ni envoi côté serveur en V1).

## Journal de l'hôtel (Directeur) : sous « Équipe », M1
- Reçoit : lignes d'audit **de son hôtel**, paginées : date, utilisateur, rôle, action, objet, résultat. Les interventions de l'administration y figurent comme « Administration Séjoura » (motif visible).
- Filtres : utilisateur, type d'action, période. Erreurs : `403` autres rôles, `400` filtre invalide.

## Page hors ligne et installation (M8)
- Page hors ligne statique sans donnée privée ; guide d'installation iOS et Android. Aucun cache de réponse privée par le service worker.

# Espace d'administration de la plateforme `(admin)` (M7) : rôle Administrateur de la plateforme uniquement
Même langage visuel que l'hôtel (menu latéral, cartes, pastilles, courbes). Pas de sélecteur d'hôtel ni de bouton « Nouvelle réservation ». Menu : Vue d'ensemble · Établissements · Comptes · Journal d'activité · Sécurité. Tout autre rôle : `403`. Toute lecture est `no-store`.

## Vue d'ensemble de la plateforme
- Reçoit (agrégats, période Jour / Semaine / Mois) : établissements actifs et suspendus ; comptes actifs et suspendus, par rôle ; connexions réussies et échouées par jour (courbes) ; actions par catégorie (barres) ; événements de sécurité par jour ; réservations créées par jour sur toute la plateforme (nombre seulement) ; derniers événements importants.
- Aucune donnée personnelle de client, aucun montant individuel.
- Erreurs : `403` autre rôle ; `400` période inconnue.

## Établissements
- Liste paginée : nom, statut, nombre de comptes actifs, nombre de chambres, dernière activité, créé le. Recherche par nom. Détail : mêmes compteurs, les comptes et leurs rôles, les 20 derniers événements d'audit de l'établissement.
- Actions : `Créer un établissement` (nom, e-mail du premier Directeur, motif) · `Renommer` · `Suspendre` / `Réactiver` (motif obligatoire, confirmation).
- Erreurs : `400` motif trop court, nom vide ; `409` nom ou slug déjà pris, déjà suspendu / déjà actif ; `403` autre rôle ; `404` établissement inconnu.

## Comptes
- Liste paginée : nom, e-mail, établissement(s) et rôle, statut du compte, dernière connexion. Filtres : établissement, rôle, statut. Recherche par nom ou e-mail.
- Actions : `Suspendre` / `Réactiver` un compte (motif obligatoire, confirmation).
- Pas de changement de rôle, pas de création d'administrateur, pas de réinitialisation de mot de passe par l'administrateur.
- Erreurs : `409` suspendre son propre compte, le dernier administrateur actif, ou un compte déjà suspendu ; `400` motif ; `403` ; `404`.

## Journal d'activité
- Reçoit : lignes d'audit, plus récentes d'abord, paginées (25 par page) : date et heure (fuseau `Africa/Porto-Novo`), utilisateur (nom, rôle), nature de l'acteur, établissement, catégorie et action, objet concerné, résultat (Succès / Refusé / Échec), motif si présent. Détail d'une ligne : métadonnées filtrées par liste blanche, jamais de secret.
- Filtres combinables : **utilisateur**, **établissement**, **type d'action** (catégorie et action), **période** (de, à), **résultat**.
- Actions : filtrer, trier par date, ouvrir le détail, `Vérifier l'intégrité` (recalcule la chaîne de hachage ; résultat « intègre » ou première ligne en défaut ; l'action elle-même est journalisée).
- Erreurs : `400` période inversée ou filtre inconnu ; `403`.

## Sécurité
- Vue du journal préfiltrée sur : connexions échouées, accès refusés (utilisateur authentifié), tentatives vers un autre établissement, débit dépassé, suspensions et réactivations, tentatives d'accès à `/admin` par un rôle d'hôtel. Regroupement par jour, par utilisateur et par `ipHash` (jamais d'IP en clair) pour repérer les répétitions.
- Mêmes filtres que le journal. Aucune action d'écriture.
