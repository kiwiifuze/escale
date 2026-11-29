/**
 * Build de l'application Android.
 *
 *   pnpm android:build          build web « android » + synchronisation Capacitor
 *   pnpm android:apk            … puis compilation de l'APK (Supabase en ligne : .env.android.local)
 *   pnpm android:apk:local      APK qui parle au Supabase LOCAL du PC (émulateur, 10.0.2.2)
 *
 * Prérequis pour l'APK : SDK Android (Android Studio) et un JDK 17 à 24 pour Gradle 8.14.
 */
import { execSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

const args = new Set(process.argv.slice(2))
const local = args.has('--local')
const apk = args.has('--apk') || local

const env = { ...process.env }
if (local) {
  // 10.0.2.2 = la machine hôte vue depuis l'émulateur Android.
  env.ESCALE_LOCAL_BACKEND = '1'
  env.VITE_SUPABASE_URL = 'http://10.0.2.2:54321'
}
// SDK Android : emplacement par défaut d'Android Studio si ANDROID_HOME n'est pas défini.
env.ANDROID_HOME ??= join(
  process.platform === 'win32' ? join(process.env.LOCALAPPDATA ?? '', 'Android') : homedir(),
  process.platform === 'win32' ? 'Sdk' : 'Android/Sdk',
)

/** URL Supabase qu'embarquera l'APK : variable d'environnement, sinon .env.android.local. */
function productionSupabaseUrl() {
  if (env.VITE_SUPABASE_URL) return env.VITE_SUPABASE_URL
  const file = join(process.cwd(), '.env.android.local')
  if (!existsSync(file)) return undefined
  return readFileSync(file, 'utf8')
    .match(/^VITE_SUPABASE_URL=(.+)$/m)?.[1]
    ?.trim()
}

// Garde-fou : un APK pour téléphone ne doit pas pointer vers le Supabase local du PC
// (sinon il le chercherait… sur le téléphone lui-même).
if (!local) {
  const url = productionSupabaseUrl()
  if (!url) {
    const message =
      'APK de production : URL Supabase absente. Crée .env.android.local (voir .env.android.example).'
    if (!env.CI) {
      console.error(`\n${message}`)
      process.exit(1)
    }
    console.warn(`\nAvertissement : ${message} (CI : compilation seule, APK non utilisable).`)
  } else if (/localhost|127\.0\.0\.1|10\.0\.2\.2/.test(url)) {
    console.error(
      `\nAPK de production : l'URL Supabase pointe vers une machine locale (${url}). ` +
        'Utilise `pnpm android:apk:local` pour l’émulateur, ou renseigne l’URL du projet en ligne.',
    )
    process.exit(1)
  }
}

function run(command, options = {}) {
  console.log(`\n> ${command}`)
  execSync(command, { stdio: 'inherit', env, ...options })
}

run('pnpm exec tsc -b')
run('pnpm exec vite build --mode android')
run('pnpm exec cap sync android')

if (apk) {
  if (!existsSync(env.ANDROID_HOME)) {
    console.error(
      `\nSDK Android introuvable (${env.ANDROID_HOME}). Ouvre Android Studio une première fois ` +
        'pour l’installer, ou définis ANDROID_HOME.',
    )
    process.exit(1)
  }
  const androidDir = join(process.cwd(), 'android')
  const gradlew = join(androidDir, process.platform === 'win32' ? 'gradlew.bat' : 'gradlew')
  run(`"${gradlew}" assembleDebug`, { cwd: androidDir })
  console.log('\nAPK : android/app/build/outputs/apk/debug/app-debug.apk')
}
