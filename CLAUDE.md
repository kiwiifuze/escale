# CLAUDE.md — Escale

Suivi de séries et d'anime : app Android (Capacitor) et site web, un compte personnel (Supabase). Références :

- `docs/escale_product_specifications_v0.1.md` : produit
- `docs/escale_ux_v0.1.md` : UX
- `docs/escale_art_direction_v0.1.md` : direction artistique
- `docs/architecture.md` : décisions, stack, modèle de données, règles fonctionnelles, périmètre

## Contexte

- Réponses **en français**. À chaque étape : ce qui est fait, pourquoi, et comment le vérifier.
- Projet de portfolio public : code propre, simple, documenté. Pas de sur-ingénierie.

## Commandes

```bash
pnpm install
pnpm dev          # serveur de dev
pnpm lint         # oxlint
pnpm format       # Prettier (docs/escale_*.md exclus)
pnpm typecheck    # tsc
pnpm test         # Vitest
pnpm e2e          # Playwright
pnpm build        # build de production
pnpm db:start     # Supabase local (Docker Desktop doit tourner)
pnpm db:reset     # réapplique migrations + seed local
pnpm db:test      # tests pgTAP de la base
pnpm android:apk        # APK Android de debug (SDK Android + JDK 17–24)
pnpm android:apk:local  # APK pour l'émulateur, branché sur le Supabase local
```

## Architecture (à respecter)

- `src/domain` : fonctions pures. Sans React, IndexedDB, Supabase ni réseau. **Chaque fonction a ses tests.**
- `src/data` : seul endroit qui parle à TVmaze (validation Zod), à IndexedDB (Dexie) et à Supabase.
- `src/features` : écrans. Ils n'appellent jamais `fetch` ni Supabase directement.
- `src/ui` : composants visuels réutilisables.
- Deux coques (mobile / bureau) autour des mêmes écrans ; la mise en page bureau passe par les classes `lg:`. L'app Android (`isAndroidApp`) reste toujours en mobile.
- `android/` est généré par Capacitor : on n'y modifie que la configuration native ; le code de l'app reste dans `src/`.
- La progression utilisateur reste séparée des métadonnées des séries.
- Schéma de base : uniquement par migrations (`supabase/migrations`), jamais modifié à la main en production. Toute table a RLS activé et des tests pgTAP.

## Règles

1. Rester dans le périmètre V0.2 de `docs/architecture.md`. Toute autre fonctionnalité demande un accord explicite.
2. Toute nouvelle dépendance doit être justifiée.
3. Couleurs, rayons et espacements passent uniquement par les tokens (`src/styles/tokens.css`). Aucune valeur hex en dur dans les composants.
4. Light-only.
5. Chaque écran gère les états loading, empty et error.
6. Les tests ne font aucun appel réseau réel vers TVmaze (fetch mocké, routes Playwright interceptées).
7. Créditer TVmaze (CC BY-SA) dans l'application.
8. Secrets : seules l'URL Supabase et la clé publique (`anon`/`publishable`) vont dans l'application, via `.env`. La clé `service_role` et les mots de passe ne sont jamais dans le code, ni dans un prompt.
9. Ne jamais faire de commit ni de push sans demande de l'utilisateur.
