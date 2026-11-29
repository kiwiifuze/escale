# Déployer Escale

Tout est gratuit : Supabase (offre Free), Cloudflare Pages, GitHub. Compter une demi-heure la première fois.

Les étapes marquées **(compte)** se font dans un navigateur, sur tes comptes : elles ne sont jamais automatisées.
Aucun mot de passe ni clé secrète ne doit apparaître dans le code, un commit ou une conversation avec un assistant.

---

## 1. Projet Supabase en ligne

1. **(compte)** Crée un compte sur [supabase.com](https://supabase.com), puis **New project** :
   - nom : `escale` ;
   - mot de passe de la base : généré, et rangé dans ton gestionnaire de mots de passe ;
   - région : la plus proche (ex. _West EU (Paris)_).
2. Applique le schéma (tables, règles RLS) depuis ce dépôt :

   ```bash
   pnpm exec supabase login                          # ouvre le navigateur
   pnpm exec supabase link --project-ref <REF>      # REF : dans l'URL du projet
   pnpm db:push                                     # supabase db push --remote : applique supabase/migrations/ en ligne
   ```

   Le seed (`supabase/seed.sql`) n'est **jamais** appliqué en ligne : il ne sert qu'en local.

3. **(compte)** Réglages d'authentification (_Authentication → Sign In / Providers_ et _URL Configuration_) :
   - **Allow new users to sign up : désactivé** (Escale n'a qu'un compte) ;
   - mot de passe : 10 caractères minimum, avec minuscules, majuscules et chiffres ;
   - **Site URL** : l'adresse du site (étape 2), ex. `https://escale.pages.dev` ;
   - **Redirect URLs** : la même adresse (lien « mot de passe oublié »).
4. **(compte)** Crée ton compte : _Authentication → Users → Add user → Create new user_,
   avec ton e-mail, un mot de passe, et **Auto Confirm User** coché.
5. Note l'**URL du projet** et la **clé publique** (_Project Settings → API Keys_ : `publishable`, ou `anon`).
   Ces deux valeurs sont publiques par conception ; la clé **secrète** (`service_role` / `secret`) ne quitte jamais le tableau de bord.

> Offre gratuite : un projet inactif 7 jours est mis en pause. Il se réactive depuis le tableau de bord ; les données sont conservées.

## 2. Site web sur Cloudflare Pages

1. **(compte)** Pousse le dépôt sur GitHub (dépôt public `escale`).
2. **(compte)** Sur [dash.cloudflare.com](https://dash.cloudflare.com) : _Workers & Pages → Create → Pages → Connect to Git_, choisis le dépôt, puis :

   | Réglage                | Valeur                                         |
   | ---------------------- | ---------------------------------------------- |
   | Production branch      | `main`                                         |
   | Build command          | `pnpm build`                                   |
   | Build output directory | `dist`                                         |
   | Variables              | `NODE_VERSION` = `24`                          |
   |                        | `VITE_SUPABASE_URL` = URL du projet            |
   |                        | `VITE_SUPABASE_PUBLISHABLE_KEY` = clé publique |

3. Chaque push sur `main` redéploie le site ; chaque branche a son aperçu.
4. Reporte l'adresse obtenue (ex. `https://escale.pages.dev`) dans les réglages Supabase (étape 1.3).

> **Si Cloudflare crée un Worker** (adresse en `*.workers.dev`, nouveau parcours « Workers & Pages ») :
> les variables `VITE_SUPABASE_*` doivent être des **variables de build**
> (_ton Worker → Settings → Build → Variables and secrets_), pas des variables d'exécution.
> Vite les intègre au code pendant le build : sans elles, la page reste vide et la console affiche
> « Supabase n'est pas configuré ». Après les avoir ajoutées, relance un déploiement.

Le dossier `public/` contient `_headers` (en-têtes de sécurité, cache) ; Cloudflare renvoie
automatiquement `index.html` pour les adresses de l'application (`/series/…`, `/profil`).

## 3. Première connexion

Ouvre le site **dans le navigateur où tu utilisais Escale avant les comptes** (`localhost:5173` en dev) et connecte-toi :
la bibliothèque de cet appareil est ajoutée à ton compte à la première connexion.
Sur un nouvel appareil, connecte-toi simplement : ta bibliothèque est récupérée depuis le compte.

## 4. Application Android

### Depuis ta machine

1. Copie `.env.android.example` en `.env.android.local` et renseigne l'URL et la clé publique.
2. `pnpm android:apk` → `android/app/build/outputs/apk/debug/app-debug.apk`.
3. Copie l'APK sur ton téléphone et ouvre-le (autorise l'installation d'applications de cette source).

### Depuis GitHub Actions

**(compte)** Dans le dépôt : _Settings → Secrets and variables → Actions_, ajoute
`VITE_SUPABASE_URL` et `VITE_SUPABASE_PUBLISHABLE_KEY`. Chaque push sur `main` produit alors
l'artefact `escale-apk` (onglet _Actions_, conservé 30 jours).

> C'est un APK de **debug** : parfait pour un usage personnel. Une publication sur le Play Store
> (25 $, hors périmètre) demanderait un APK signé avec une clé de release.

## 5. Vérifier

- Le site s'ouvre, la connexion fonctionne, une recherche renvoie des séries.
- Une tentative d'inscription est refusée (inscriptions fermées).
- La CI GitHub est verte : lint, types, tests, base de données, e2e, compilation Android.
