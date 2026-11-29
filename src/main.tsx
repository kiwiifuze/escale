import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import { App } from './app/App'
import './index.css'

const root = document.getElementById('root')
if (!root) throw new Error('Élément #root introuvable dans index.html')

// Application Android uniquement. La condition est écrite en toutes lettres (et non via
// `isAndroidApp`) pour que Vite la remplace à la compilation : le build web n'embarque pas le plugin.
if (import.meta.env.MODE === 'android') {
  void import('./app/androidBackButton').then(({ handleAndroidBackButton }) =>
    handleAndroidBackButton(),
  )
}

createRoot(root).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)
