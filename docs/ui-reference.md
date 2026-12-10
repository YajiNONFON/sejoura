# Séjoura · Référence visuelle (tirée des captures P01-sejoura-a, b, c)

Objectif d'Eya : **reprendre exactement** la mise en page, les couleurs, la police et les graphiques des captures, adaptés au contexte de l'hôtel. Les valeurs ci-dessous sont **mesurées sur les captures** (échantillonnage de pixels) : elles seront affinées en M1 en superposant la capture et l'écran réel.

## Ce qui est reproduit à l'identique
- Structure : menu latéral à gauche (logo, entrées, bas de menu), barre du haut (sélecteur d'hôtel, date, bouton principal bleu, utilisateur, déconnexion), contenu en cartes blanches arrondies.
- Page **Planning** (capture a) : titre, 3 pastilles-compteurs, recherche et Filtre, grille chambres × jours groupée par type, ligne verticale « aujourd'hui », cartes de réservation colorées avec nom, canal, pastille de paiement et heure.
- Page **Tableau de bord** (capture b) : cartes Analyse (courbes lissées avec infobulle), Hébergement (grille de tuiles + légende), Clients (tableau), Recettes annexes (barres de progression), tuile du haut à droite, Événements (calendrier mensuel + cartes colorées).
- Autres pages (Chambres, Connexion, Équipe, modales) : même langage visuel, mêmes composants.

## Ce qui est adapté ou remplacé (règles du socle et de la fiche)
| Élément de la capture | Dans Séjoura |
|---|---|
| Nom et logo « Reservo » | Nom **Séjoura**, logo propre (marque provisoire) |
| Bouton et panneau « AI assistant », suggestions du chat | **Supprimés** (aucune IA) |
| Photo de l'hôtel avec piscine et note « 4.8 sur 50 avis » | Pas de photo reprise ; la note n'a aucune donnée dans la fiche. Remplacée par une tuile **taux d'occupation** (même format : grand chiffre bleu, légende, lien) sur fond illustré neutre (Q1) |
| Noms de clients, d'hôtel (« Serenity Cove Resort »), d'événements, montants en $ | Données de démonstration fictives, FCFA |
| Textes anglais | Français ; jours `Lun Mar Mer Jeu Ven Sam Dim` ; calendrier commençant le **lundi** ; dates `jj/MM/aa` |
| Entrées de menu Guests, Task manager, Analytics, Settings, Help, Language | Seules les entrées des écrans réellement construits sont affichées (Q2) |
| Fond dégradé rose-bleu autour de la fenêtre | Reproduit comme fond de page sur grand écran (≥ 1280 px), fenêtre arrondie centrée ; plein écran sur mobile (Q1) |

## Couleurs mesurées
| Usage | Valeur approchée |
|---|---|
| Bleu principal (bouton, lien, onglet actif, barres de progression) | `#357CE8` |
| Fond de l'entrée de menu active | `#EDF2FE` |
| Carte réservation « Occupée » (fond / bordure gauche) | `#EBF2FD` / `#3C77CB` |
| Carte « Arrivée / Départ du jour » (fond / bordure gauche) | `#FBE8FA` / `#C54BB2` |
| Carte « Réservée » (fond / bordure gauche) | `#FDF2D6` / `#EE802C` |
| Pastille « Payé » | fond bleu, texte blanc |
| Pastille « Partiel » | fond `#DA3DC6`, texte blanc |
| Pastille « Impayé » | fond `#EE802E`, texte blanc |
| Tuile d'hébergement **Libre** | `#224285` (bleu marine) |
| Tuile **Occupée** | `#65B2F8` |
| Tuile **À nettoyer** | `#DDEDFC` |
| Tuile **Indisponible** | gris clair |
| Ligne de groupe de la grille (Standard, Confort) | `#FAFAFA` |
| Fond de page derrière la fenêtre | dégradé rose très pâle `#FEF0FC` vers bleu pâle |
| Texte principal / secondaire | quasi noir `#111827` / gris moyen |

## Typographie et formes
- Police : sans-serif géométrique de type **Inter** (à confirmer par superposition en M1 ; si la capture montre une autre police, elle sera utilisée telle quelle).
- Titres de page : environ 32 px, graisse moyenne. Titres de carte : 20 px semi-gras. Tableaux et cartes : 14 à 16 px. Libellés de jours : 11 à 12 px.
- Cartes blanches, rayon d'environ 16 px, bordure 1 px très claire ; boutons à rayon complet (pilule) ; menu actif en capsule arrondie.
- Menu latéral : environ 200 px de large, repliable (bouton en bas, comme sur la capture).

## Graphiques
- **Analyse** : 3 courbes lissées (bleu foncé, bleu moyen, bleu clair), axe Y 0 à 300, grille verticale en pointillé, point actif avec infobulle bleue « 234 bookings » avec flèche (devient « 234 réservations »).
- **Recettes annexes** : libellé, barre de progression fine bleue sur piste grise, montant sous la barre à gauche, total de la période à droite.
- **Événements** : calendrier mensuel, jour sélectionné en pastille, petits points de couleur sous les jours qui ont un événement, cartes d'événement à bord gauche coloré (bleu, rose, violet).

## Espace d'administration de la plateforme (même langage visuel)
- Même menu latéral, mêmes cartes, mêmes pastilles. Pas de sélecteur d'hôtel. Une pastille discrète « Plateforme » à côté du nom d'utilisateur pour signaler l'espace.
- Vue d'ensemble : mêmes courbes lissées que « Analyse » (connexions réussies / échouées), barres fines comme « Recettes annexes » (actions par catégorie), tuiles chiffrées comme la tuile du haut du tableau de bord.
- Journal : tableau comme « Clients » (lignes alternées, pastilles de résultat : Succès bleu, Refusé orange, Échec rose-violet), filtres en pilules comme « Filtrer » du planning.
