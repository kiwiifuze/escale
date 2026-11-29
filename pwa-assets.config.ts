/**
 * Génération des icônes PWA à partir de public/logo.svg : `pnpm icons`.
 * logo.svg est déjà l'icône complète (fond vert, lettre rose dans la zone sûre « maskable »,
 * combinaison signature de la DA §18) : le générateur ne fait que la redimensionner.
 */
import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config'

export default defineConfig({
  headLinkOptions: { preset: '2023' },
  preset: {
    ...minimal2023Preset,
    // favicon.svg est conservé tel quel (carré arrondi) : pas de favicon.ico généré.
    transparent: { ...minimal2023Preset.transparent, padding: 0, favicons: [] },
    maskable: { ...minimal2023Preset.maskable, padding: 0 },
    apple: { ...minimal2023Preset.apple, padding: 0 },
  },
  images: ['public/logo.svg'],
})
