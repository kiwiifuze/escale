/**
 * Bouton retour d'Android : revient à l'écran précédent ; sur le premier écran, ferme l'app.
 * Capacitor ne le fait pas tout seul : sans ce branchement, le retour quitte l'application.
 */
import { App } from '@capacitor/app'

export function handleAndroidBackButton(): void {
  void App.addListener('backButton', ({ canGoBack }) => {
    if (canGoBack) window.history.back()
    else void App.exitApp()
  })
}
