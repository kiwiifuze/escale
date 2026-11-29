# Escale --- UX V0.1

**Statut:** V0.1 --- principes UX et architecture des écrans

## 1. Philosophie UX

Escale doit donner l'impression d'un outil personnel que l'on comprend
immédiatement.

L'utilisateur ne doit pas avoir à réfléchir à où cliquer, où voir sa
progression, où trouver ses prochaines sorties ou comment reprendre une
série.

**Principe directeur :** une action principale par écran, des composants
cliquables évidents et le moins de friction possible.

## 2. Navigation principale

Trois destinations : - **Séries** --- bibliothèque personnelle -
**Recherche** --- trouver et ajouter - **Calendrier** --- prochaines
sorties

La navigation mobile est persistante en bas de l'écran.

## 3. Bibliothèque

### Objectif

Répondre rapidement à : **« Qu'est-ce que je peux regarder maintenant ?
»**

### Hiérarchie

1.  Header
2.  Mes séries
3.  À regarder
4.  Cartes de séries
5.  À venir
6.  Cartes d'épisodes à venir
7.  Terminées
8.  Navigation

### Carte de série

La carte est entièrement cliquable.

Contenu recommandé : - poster - titre - saison - épisode - durée -
statut éventuel - progression

Le bouton **« Continuer »** est supprimé du concept principal : la carte
elle-même suffit.

## 4. Progression

La progression doit être visible sans devenir dominante.

La barre est intégrée à la carte et représente l'avancement selon la
règle fonctionnelle retenue lors de l'implémentation.

Le vert représente l'avancement.

## 5. Recherche

### Objectif

Trouver une série et l'ajouter avec un minimum d'étapes.

### État initial

**Rechercher une série**

`[ 🔍 Rechercher une série... ]`

### Résultats

Les résultats sont plus compacts que les cartes de bibliothèque.

Structure indicative : - poster - titre - année / informations
essentielles - action `+` ou état `✓ Suivie`

Le clic sur la carte ouvre la page série ; l'action `+` peut effectuer
un ajout rapide.

## 6. Page série

Structure envisagée : 1. Header / retour 2. Visuel et informations 3.
Progression 4. Prochain épisode 5. Saisons 6. Liste des épisodes

La page doit éviter de transformer chaque épisode en carte lourde.

## 7. Épisodes

Un épisode doit être identifiable rapidement : - numéro - titre -
durée - date - statut

Exemple :

`S04E05 — Children — 51 min — ✓ Vu`

ou :

`S04E06 — Something — 54 min — À regarder`

## 8. Calendrier

Objectif : **« Qu'est-ce qui sort prochainement ? »**

La présentation privilégie la chronologie.

Exemple : - Aujourd'hui - Demain - Dimanche

Chaque événement peut afficher série, épisode, date et heure.

## 9. États UX

Chaque écran important doit considérer : - Normal - Loading - Empty -
Error - Offline, si retenu - Success

## 10. Feedback

Les actions doivent recevoir un retour clair sans interrompre le
parcours.

Exemple : **« The Bear ajoutée à ta bibliothèque. »**

Éviter les modales pour les actions simples.

## 11. Densité

-   Bibliothèque : cartes suffisamment grandes pour posters et
    progression.
-   Recherche : résultats compacts.
-   Calendrier : informations chronologiques compactes.
-   Page série : plus dense, car c'est l'espace de détail.

## 12. Références de maquettage

Mobile : **390 × 844 px**

Marge latérale : **16 px**

Grille : **4 px**

Espacements principaux : **8 / 12 / 16 / 24 / 32 px**

## 13. Web

La logique UX reste identique sur Web. Le layout peut s'élargir sans
transformer l'application en simple version étirée du mobile.
