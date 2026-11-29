# Escale --- Product Specifications V0.1

**Statut:** V0.1 --- cadrage produit\
**Produit:** application Android / Web\
**Périmètre initial:** séries TV et anime uniquement\
**Films:** hors périmètre

## 1. Vision

Escale est une application simple de suivi de séries et d'anime.

L'objectif principal est de permettre à un utilisateur de : - trouver
une série ou un anime ; - l'ajouter à sa bibliothèque ; - indiquer où il
en est dans son visionnage ; - retrouver immédiatement sa progression
; - savoir quand sort le prochain épisode.

L'application privilégie la simplicité et la rapidité d'utilisation.

## 2. Périmètre

### Inclus

-   Séries TV
-   Anime
-   Recherche
-   Bibliothèque personnelle
-   Suivi de progression
-   Saisons et épisodes
-   Statut de visionnage
-   Prochains épisodes
-   Dates/heures de sortie
-   Calendrier des sorties
-   Séries terminées

### Exclus du V0.1

-   Films
-   Réseau social
-   Notes publiques
-   Reviews
-   Commentaires
-   Recommandations complexes
-   Gamification avancée
-   Dark mode

## 3. Principes produit

### Simplicité

Chaque écran répond à une intention principale.

### Progression au centre

La donnée essentielle après le titre est l'endroit où l'utilisateur
s'est arrêté.

### Peu d'actions explicites

Une carte doit être cliquable lorsque cela suffit. Éviter de multiplier
les boutons.

### Information avant décoration

Les posters apportent déjà de la variété ; l'interface doit rester
calme.

### Continuité

L'utilisateur doit toujours comprendre ce qu'il regarde, où il en est et
ce qui arrive ensuite.

## 4. Architecture fonctionnelle

Navigation principale : 1. **Bibliothèque** 2. **Recherche** 3.
**Calendrier**

### Bibliothèque

Point d'entrée principal. Regroupe les séries nécessitant une action,
les séries suivies, les prochains épisodes et l'accès aux séries
terminées.

### Recherche

Permet de rechercher une série ou un anime et de l'ajouter.

### Calendrier

Permet de visualiser les prochains épisodes.

### Page série

Niveau de détail principal : informations, saisons, épisodes,
progression et prochain épisode.

## 5. Ajout d'une série

Comportement retenu : **Option C --- demander à l'utilisateur**
lorsqu'un ajout nécessite une décision.

Un résultat non suivi présente poster, titre, informations essentielles
et action d'ajout. Un résultat déjà suivi affiche un état du type **«
Suivie »**.

## 6. Gestion de la progression

La progression est organisée autour de la saison, de l'épisode et de
l'état de visionnage.

Exemple : **Saison 4 · Épisode 5**

États principaux : - Épisode non vu - Épisode vu - Prochain épisode -
Série à jour - Série terminée

## 7. Bibliothèque

### « Mes séries »

Titre principal.

### « À regarder »

Séries pour lesquelles l'utilisateur a quelque chose à regarder. Une
carte peut afficher poster, titre, saison, épisode, durée, nouvel
épisode et progression.

La carte entière est cliquable. Le bouton **« Continuer »** n'est pas
nécessaire.

### « À venir »

Prochains épisodes avec poster, titre, saison/épisode, date et heure.

### « Terminées »

Accès compact à l'historique.

## 8. Recherche

La recherche doit être rapide et lisible.

### État initial

-   Titre « Rechercher une série »
-   Champ de recherche
-   État vide léger

### Résultats

-   Poster
-   Titre
-   Année / informations essentielles
-   Action d'ajout ou état « Suivie »

### Aucun résultat

Message explicite et possibilité de modifier la recherche.

## 9. Calendrier

Répond à : **« Quand sort le prochain épisode de mes séries ? »**

Présentation principalement chronologique : aujourd'hui, demain,
dimanche, etc.

Chaque événement peut afficher série, épisode, date, heure et
disponibilité.

## 10. Données à prévoir

### Série

-   identifiant
-   titre
-   titre original si nécessaire
-   type : série / anime
-   année
-   poster
-   nombre de saisons
-   statut de diffusion
-   informations d'épisodes

### Épisode

-   saison
-   numéro
-   titre
-   durée
-   date de sortie
-   heure de sortie si disponible
-   statut de visionnage

La progression utilisateur doit être indépendante des métadonnées de la
série.

## 11. Critères de réussite V0.1

L'utilisateur doit pouvoir : 1. ouvrir Escale ; 2. rechercher une série
; 3. l'ajouter ; 4. la retrouver dans sa bibliothèque ; 5. indiquer son
épisode actuel ; 6. revenir plus tard et comprendre immédiatement où il
en est ; 7. voir le prochain épisode ; 8. consulter quand il sort.

## 12. Hors périmètre à protéger

Escale ne doit pas devenir une plateforme de streaming, un réseau
social, une base de reviews, une application de recommandation complexe
ou un clone chargé de fonctionnalités.

La simplicité est une contrainte produit.
