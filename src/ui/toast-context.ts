import { createContext, useContext } from 'react'

export const ToastContext = createContext<((message: string) => void) | null>(null)

/** Affiche un retour d'action discret (UX §10). */
export function useToast() {
  const show = useContext(ToastContext)
  if (!show) throw new Error('useToast doit être utilisé dans un ToastProvider')
  return show
}
