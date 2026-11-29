import { useSyncExternalStore } from 'react'

/** Champs qui ouvrent le clavier virtuel (pas les cases, boutons ni listes déroulantes). */
function isTextInput(element: Element | null): boolean {
  if (element instanceof HTMLTextAreaElement) return true
  if (!(element instanceof HTMLInputElement)) return false
  return !['checkbox', 'radio', 'button', 'submit', 'reset', 'range', 'color', 'file'].includes(
    element.type,
  )
}

function subscribe(onChange: () => void) {
  document.addEventListener('focusin', onChange)
  document.addEventListener('focusout', onChange)
  return () => {
    document.removeEventListener('focusin', onChange)
    document.removeEventListener('focusout', onChange)
  }
}

const hasCoarsePointer = () =>
  typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches

/**
 * Vrai quand le clavier virtuel est probablement ouvert : écran tactile et champ de saisie actif.
 * Sur un ordinateur (clavier physique), toujours faux.
 */
export function useTextInputFocused(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => hasCoarsePointer() && isTextInput(document.activeElement),
  )
}
