<p align="center">
  <img src="docs/assets/wordmark.svg" alt="escale" height="56">
</p>

<p align="center">
  Ton carnet de séries et d'anime : où tu en es, ce que tu en as pensé, et quand sort la suite.
</p>

<p align="center">
  <a href="../../actions/workflows/ci.yml"><img src="../../actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <img src="https://img.shields.io/badge/licence-MIT-a5576d" alt="Licence MIT">
</p>

---

## Le problème

Quand on suit plusieurs séries en parallèle, on oublie vite à quel épisode on s'est arrêté, quand sort le prochain, et ce qu'on avait pensé d'une série terminée. Les applications existantes sont souvent lourdes (réseau social, recommandations, publicités) pour des questions simples.

**Escale** répond à quatre questions, et seulement à celles-là :

1. Qu'est-ce que je peux regarder maintenant ?
2. Où en suis-je dans chaque série ?
3. Quand sort le prochain épisode ?
4. Qu'est-ce que j'ai aimé ?

## Aperçu

**Application mobile** (Android, ou site sur téléphone)

| Bibliothèque                                        | Page série                                     | Calendrier                                         | Profil                                        |
| --------------------------------------------------- | ---------------------------------------------- | -------------------------------------------------- | --------------------------------------------- |
| ![Bibliothèque](docs/assets/screenshot-library.png) | ![Page série](docs/assets/screenshot-show.png) | ![Calendrier](docs/assets/screenshot-calendar.png) | ![Profil](docs/assets/screenshot-profile.png) |

**Site web sur grand écran**

![Page série sur bureau](docs/assets/screenshot-desktop-show.png)

![Profil sur bureau : filtres, tri et séries arrêtées](docs/assets/screenshot-desktop-profile.png)

<sub>Captures générées avec des données fictives (`pnpm screenshots`).</sub>

## Fonctionnalités

- **Recherche** de séries et d'anime, avec un ajout en un geste.
- **« Où en es-tu ? »** : à l'ajout d'une série déjà commencée, tu indiques ton épisode et tout ce qui précède est marqué comme vu.
- **Bibliothèque** : _À regarder_ (avec « Nouvel épisode » et barre de progression), _À venir_, _À jour_, _Terminées_, _Arrêtées_.
- **Page série** : saisons, épisodes, marquer vu ou non vu, prochain épisode et prochaine sortie.
- **Mon avis** : une note de 0,5 à 5 étoiles (par demi-étoile) et un coup de cœur par série.
- **Séries arrêtées** : une série qui ne te plaît plus peut être arrêtée (et reprise) ; elle garde sa progression et ton avis, mais sort de _À regarder_, _À venir_ et du calendrier.
- **Marquage rapide** : marquer un épisode comme vu propose de marquer aussi les précédents ; le démarquer propose de démarquer les suivants.
- **Calendrier** des 60 prochains jours, regroupé par jour (« Aujourd'hui », « Demain », « Dimanche »…), à l'heure de ton fuseau.
- **Profil** : statistiques (séries, épisodes vus, temps de visionnage, coups de cœur, note moyenne) et toutes tes séries, filtrables et triables (nom, date de sortie, note).
- **Compte personnel** : ta bibliothèque te suit sur tous tes appareils.
- **Deux interfaces** : une app Android (navigation en bas) et un site web avec une vraie interface bureau (barre latérale, plusieurs colonnes).
- **Hors ligne** : consultation possible ; le site est une PWA installable.

## Stack

| Rôle           | Choix                                                                                    |
| -------------- | ---------------------------------------------------------------------------------------- |
| Interface      | React 19, TypeScript (strict), React Router, Tailwind CSS 4, Lucide                      |
| Compte et base | Supabase : Auth (e-mail + mot de passe), PostgreSQL, sécurité au niveau des lignes (RLS) |
| Cache local    | IndexedDB via Dexie                                                                      |
| Données séries | API publique [TVmaze](https://www.tvmaze.com/api), validée par Zod                       |
| Android        | Capacitor 8                                                                              |
| Site           | Vite, vite-plugin-pwa (Workbox), Cloudflare Pages                                        |
| Qualité        | Vitest + Testing Library, Playwright, pgTAP, oxlint, Prettier, GitHub Actions            |

Tout tient dans des offres gratuites : aucun service payant.

## Démarrer

Prérequis : Node.js 22+, pnpm (`corepack enable`), Docker Desktop (Supabase local).

```bash
pnpm install
pnpm db:start                 # Supabase local (Docker) : schéma + compte de dev (voir supabase/seed.sql)
cp .env.example .env.local    # puis renseigne la clé donnée par `pnpm exec supabase status`
pnpm dev                      # http://localhost:5173
```

| Commande                                       | Rôle                                                         |
| ---------------------------------------------- | ------------------------------------------------------------ |
| `pnpm dev`                                     | Serveur de développement                                     |
| `pnpm build` / `pnpm preview`                  | Build du site (avec service worker) et prévisualisation      |
| `pnpm test`                                    | Tests unitaires et de composants (Vitest)                    |
| `pnpm e2e`                                     | Tests de bout en bout sur Supabase local (mobile et bureau)  |
| `pnpm db:start` / `db:reset` / `db:test`       | Supabase local, réinitialisation, tests pgTAP de la base     |
| `pnpm android:apk`                             | APK Android (Supabase en ligne, voir `.env.android.example`) |
| `pnpm android:apk:local`                       | APK pour l'émulateur, branché sur le Supabase local          |
| `pnpm lint` / `pnpm typecheck` / `pnpm format` | Qualité du code                                              |
| `pnpm screenshots`                             | Régénère les captures du README                              |

Avant le premier `pnpm e2e` : `pnpm exec playwright install chromium`.
Pour Android : SDK Android (Android Studio) et un JDK 17 à 24.

**Déployer** (Supabase en ligne, Cloudflare Pages, APK) : voir [docs/deployment.md](docs/deployment.md).

## Architecture

```
TVmaze API ──▶ src/data/tvmaze (validation Zod) ──▶ IndexedDB (cache des séries + copie locale du compte)
                                                              │
Supabase (Auth, PostgreSQL + RLS) ◀──▶ src/data (progression, notes) ┤
                                                              ▼
                                  src/domain (fonctions pures : progression, bibliothèque, calendrier, profil)
                                                              ▼
                       src/features (écrans) dans une coque mobile (Android) ou bureau (web)
```

- **`src/domain`** ne dépend ni de React, ni du réseau : toutes les règles sont testées unitairement (la date courante est un paramètre).
- **`src/data`** est le seul module qui parle à TVmaze, IndexedDB et Supabase. Chaque modification part d'abord vers Supabase, puis met à jour la copie locale : affichage instantané, lecture hors ligne.
- **Sécurité** : seule la clé publique Supabase est livrée dans l'application ; les règles RLS de la base limitent chaque utilisateur à ses propres lignes (testé en pgTAP). Les inscriptions sont fermées.
- **Seules tes données personnelles** (séries suivies, épisodes vus, notes) sont en base ; les infos des séries restent celles de TVmaze.

```
src/
├── app/         routes, session, coques mobile et bureau
├── data/        client TVmaze, Supabase, base Dexie, opérations de bibliothèque
├── domain/      règles métier pures + tests
├── features/    écrans : auth, library, search, add, show, calendar, profile
├── ui/          composants partagés, tokens de la direction artistique
supabase/        migrations SQL, tests pgTAP, configuration locale
android/         projet natif généré par Capacitor
tests/e2e/       parcours Playwright (vrai Supabase local, TVmaze simulé)
docs/            spécifications produit, UX, direction artistique, architecture, déploiement
```

Décisions et règles fonctionnelles : [docs/architecture.md](docs/architecture.md).

## Données

Les informations sur les séries et les épisodes viennent de **[TVmaze](https://www.tvmaze.com)**, sous licence [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). L'application crédite TVmaze et renvoie vers la page TVmaze de chaque série.

- Pas de clé d'API, limite d'au moins 20 appels toutes les 10 secondes : Escale met les données en cache et réessaie après un refus (HTTP 429).
- Les tests n'appellent jamais l'API réelle : elle est simulée (Vitest et Playwright).

## Limites connues

- **Modifications hors ligne** : la consultation fonctionne, mais modifier sa bibliothèque demande une connexion.
- **Supabase gratuit** : un projet inactif 7 jours est mis en pause (réactivation en un clic).
- **Couverture TVmaze** : certains anime ou programmes régionaux sont absents ou incomplets ; les horaires sont ceux de la diffusion d'origine.
- **Épisodes spéciaux** ignorés. **Interface en français**, thème clair uniquement.
- **Android** : APK installé directement (pas de Play Store).

## Prochaines étapes

Modifications hors ligne (file d'attente), notifications de sortie, thème sombre, export JSON, source complémentaire pour les anime.

Hors périmètre, volontairement : films, réseau social, critiques publiques, recommandations.

## Licence

Code sous licence [MIT](LICENSE). Les données TVmaze restent sous CC BY-SA 4.0.
