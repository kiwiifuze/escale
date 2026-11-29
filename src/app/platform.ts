/**
 * Cible du build : site web (par défaut) ou application Android (`vite build --mode android`).
 * Décidé à la compilation : l'APK n'embarque ni service worker ni interface bureau.
 */
export const isAndroidApp = import.meta.env.MODE === 'android'
