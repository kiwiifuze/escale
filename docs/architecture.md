# Escale — Architecture V0.2

Statut : V0.1 (MVP local-first) livrée le 2026-11-24. V0.2 (compte, notes, profil, app Android et site web distincts) validée le 2026-11-29. Complète les docs produit, UX et direction artistique.

## 1. Décisions

| Sujet                | Décision                                                                          | Raison                                                                                             |
| -------------------- | --------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Livrables            | **App Android** (Capacitor, APK) et **site web**, issus du même code              | Deux interfaces distinctes (mobile / bureau) sans dupliquer la logique.                            |
| Compte               | **Un seul compte** (le propriétaire), e-mail + mot de passe, inscriptions fermées | Retrouver ses séries sur tous ses appareils. Pas de réseau social.                                 |
| Backend              | **Supabase** (offre gratuite) : Auth + PostgreSQL + RLS                           | Pas de serveur à écrire, SQL versionné, sécurité au niveau des lignes, développement local Docker. |
| Données utilisateur  | **PostgreSQL (Supabase)**, source de vérité ; copie locale pour la lecture        | Synchronisation entre appareils.                                                                   |
| Métadonnées séries   | **API TVmaze** appelée depuis le client, cache **IndexedDB** (Dexie)              | Sans clé, CORS, heure de sortie exacte. Rien n'est copié côté serveur.                             |
| Notes                | **0,5 à 5 étoiles (par demi-étoile) + coup de cœur**, par série                   | Se souvenir de ce qu'on a aimé. Notes privées (pas de reviews publiques).                          |
| Hors ligne           | Lecture possible ; les modifications demandent une connexion                      | Simple et fiable. File d'attente hors ligne : plus tard.                                           |
| Hébergement du site  | Statique gratuit (Cloudflare Pages ou Netlify)                                    | 0 €.                                                                                               |
| Distribution Android | APK installé directement                                                          | Gratuit ; le Play Store (25 $) est hors périmètre.                                                 |

## 2. Stack

- **Vite + React + TypeScript** (strict), **React Router**, **Tailwind CSS v4** (tokens DA dans `src/styles/tokens.css`)
- **Manrope** auto-hébergée (sous-ensembles latin) et **Lucide**
- **Supabase** : `@supabase/supabase-js` côté client, **CLI Supabase** pour le développement local (Docker), les migrations SQL et les tests **pgTAP**
- **Dexie** pour le cache IndexedDB, **Zod** pour valider les réponses TVmaze
- **Capacitor** pour l'app Android ; **vite-plugin-pwa** pour le site
- **Vitest + Testing Library**, **Playwright**, **oxlint + Prettier**, **GitHub Actions**

## 3. Flux de données

```
TVmaze API ──▶ src/data/tvmaze (validation Zod) ──▶ IndexedDB (cache des séries, de la progression)
                                                              │
Supabase (Auth, PostgreSQL + RLS) ◀──▶ src/data (progression, notes) ┤
                                                              ▼
                                  src/domain (fonctions pures : progression, bibliothèque, calendrier)
                                                              ▼
                       src/features (écrans) dans une coque mobile (Android) ou bureau (web)
```

Règles :

- **Les écrans n'appellent jamais `fetch` ni Supabase directement.** Ils passent par `src/data`.
- **`src/domain` est pur** : pas de React, pas d'IndexedDB, pas de réseau. Tout y est testé unitairement.
- **La progression utilisateur est stockée à part des métadonnées** (spécification produit, §10).
- **La sécurité repose sur RLS** : la clé publique Supabase est livrée dans l'application, ce sont les règles de la base qui limitent chaque utilisateur à ses propres lignes.

## 4. Modèle de données

### PostgreSQL (Supabase) — `supabase/migrations/`

| Table              | Clé                       | Contenu                                                                                                         |
| ------------------ | ------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `user_shows`       | (`user_id`, `show_id`)    | date d'ajout, `rating` (0,5–5 par pas de 0,5, ou null), `favorite`, `stopped_at` (null si suivie), `updated_at` |
| `watched_episodes` | (`user_id`, `episode_id`) | `show_id`, date de visionnage ; supprimé en cascade avec la série                                               |

`show_id` et `episode_id` sont les identifiants TVmaze. RLS : chaque utilisateur ne lit et ne modifie que ses lignes ; le rôle anonyme n'a aucun accès. Tests : `supabase/tests/database/`.

### IndexedDB (appareil)

| Table      | Clé              | Contenu                                                                                            |
| ---------- | ---------------- | -------------------------------------------------------------------------------------------------- |
| `shows`    | `id` (id TVmaze) | titre, type (`series` / `anime`), année, poster, statut de diffusion, chaîne, lien TVmaze, synchro |
| `episodes` | `id` (id TVmaze) | `showId`, saison, numéro, titre, durée, `airstamp` (ISO UTC ou null)                               |
| `library`  | `showId`         | copie locale de `user_shows` (lecture hors ligne)                                                  |
| `watched`  | `episodeId`      | copie locale de `watched_episodes`                                                                 |

**Anime** : une série est classée `anime` si TVmaze lui attribue le genre `Anime`.
**Épisodes spéciaux** : exclus.

## 5. Règles fonctionnelles (`src/domain`)

- **Épisode diffusé** : `airstamp` ≤ maintenant. Un épisode sans `airstamp` est traité comme non daté.
- **Prochain épisode à regarder** : le premier épisode diffusé et non vu, dans l'ordre saison puis numéro.
- **À regarder** : la série a au moins un épisode diffusé non vu.
- **À jour** : tous les épisodes diffusés sont vus, et la série est toujours en diffusion.
- **Terminée** : la série est finie (`Ended`) et tous ses épisodes sont vus.
- **À venir** : le prochain épisode non diffusé d'une série de la bibliothèque, avec sa date et son heure.
- **Barre de progression** : épisodes vus ÷ épisodes diffusés.
- **Nouvel épisode** : le prochain épisode à regarder est sorti depuis moins de 7 jours.
- **Ajout d'une série** (« Option C ») : si des épisodes sont déjà sortis, l'application demande « Où en es-tu ? » (_Je commence_, _Je suis à jour_, _Choisir l'épisode_).
- **Note** : de 0,5 à 5 par demi-étoile, ou aucune ; le coup de cœur est indépendant de la note.
- **Série arrêtée** (`stopped_at` renseigné) : conservée avec sa progression et sa note, elle quitte _À regarder_, _À venir_, _À jour_, _Terminées_ et le calendrier, et apparaît dans _Arrêtées_. Elle ne compte pas dans les séries terminées du profil. On peut la reprendre à tout moment.
- **Marquage en lot** : marquer un épisode comme vu propose de marquer aussi les épisodes précédents sortis et non vus ; le démarquer propose de démarquer les épisodes suivants vus (toutes saisons confondues).
- **Saison ouverte par défaut** : celle du prochain épisode à regarder, sinon de la prochaine sortie, sinon la dernière.
- **Tri du profil** : nom ; date de sortie (premier épisode diffusé, sinon année, plus récentes d'abord) ; note (meilleures d'abord, non notées à la fin).
- **Heures** : stockées en UTC, affichées dans le fuseau de l'appareil.

## 6. Contraintes

### TVmaze

- Licence **CC BY-SA 4.0** : crédit visible dans l'application, lien vers la page TVmaze de chaque série.
- Au moins 20 appels toutes les 10 secondes par IP ; en cas de 429, attendre puis réessayer.
- Synchronisation d'une série au plus toutes les 12 h.

### Supabase (offre gratuite)

- Un projet inactif pendant 7 jours est mis en pause ; on le réactive depuis le tableau de bord.
- 500 Mo de base : largement suffisant (quelques Ko par série).
- Envoi d'e-mails limité (mot de passe oublié) : suffisant pour un seul compte.
- Les inscriptions sont désactivées ; le compte est créé depuis le tableau de bord.

### Accessibilité

- Objectif **WCAG 2.1 AA** sur tous les écrans, mobile et bureau, vérifié par axe-core dans `tests/e2e/accessibility.spec.ts` (la CI échoue en cas de régression).
- Contraste : pour atteindre 4,5:1 sur le vert et sur le gris de fond, le rose texte/interface est `#8e4b5e` (DA : `#a5576d`) et le gris atténué `#585e58` (DA : `#626862`). Le logo garde le rose d'origine.
- Une carte cliquable n'a pas d'`aria-label` réduit au titre : son nom accessible est tout son texte visible.

### Interfaces mobile et bureau

- **Mobile** (téléphone, app Android) : en-tête, navigation fixe en bas, une colonne.
- **Bureau** (site, largeur ≥ 1024 px) : barre latérale, grilles sur plusieurs colonnes, page série en deux colonnes.
- Deux coques distinctes (`src/app/AppLayout.tsx`) autour des mêmes écrans ; l'app Android utilise toujours la coque mobile.

### Application Android (Capacitor)

- Même code que le site, compilé en variante `android` (`vite build --mode android`) : ni PWA ni service worker, interface mobile forcée (`src/app/platform.ts`).
- Identifiant `app.escale`, Capacitor 8, Android 7 (API 24) minimum, cible API 36.
- Affichage bord à bord : l'interface s'écarte des barres système via `env(safe-area-inset-*)`.
- Bouton retour Android : écran précédent, puis fermeture (`@capacitor/app`).
- Icônes et écran de démarrage générés depuis `assets/logo.svg` (`@capacitor/assets`).
- Commandes : `pnpm android:apk` (APK de debug), `pnpm android:apk:local` (APK qui joint le Supabase local du PC depuis l'émulateur, `10.0.2.2` ; seul cas où le HTTP en clair est autorisé).
- Prérequis : SDK Android (Android Studio) et un JDK 17 à 24 pour Gradle 8.14.
- « Mot de passe oublié » : le lien de réinitialisation s'ouvre sur le site web.

## 7. Périmètre

### V0.1 — MVP (livré)

Recherche et ajout, bibliothèque, page série, calendrier, PWA installable hors ligne, tests e2e, CI, README.

### V0.2 — en cours

1. ✅ Base Supabase locale : schéma, RLS, tests pgTAP.
2. ✅ Connexion (e-mail + mot de passe), progression dans Supabase, import de la bibliothèque locale existante.
3. ✅ Notes (1–5 étoiles) et coup de cœur par série.
4. ✅ Profil : statistiques et liste de toutes les séries avec progression, note et coup de cœur.
5. ✅ Interface web bureau distincte (barre latérale, plusieurs colonnes).
6. ✅ App Android (Capacitor) avec l'interface mobile.
7. Déploiement du site, CI et documentation.

### Plus tard

Modifications hors ligne (file d'attente), notifications de sortie, dark mode, export JSON, source complémentaire pour les anime.

### Exclus

Films, réseau social, reviews publiques, recommandations, gamification, inscriptions ouvertes.
