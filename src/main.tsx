import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { MotionConfig } from 'motion/react'
import App from './App'
import './index.css'

// Web instalable: el service worker guarda la web para abrirla sin conexión (solo en la versión publicada)
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {}))
}

// Si GitHub Pages sirvió 404.html, la ruta original llega intacta y React Router la resuelve.
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* reducedMotion="user": respeta prefers-reduced-motion (quita transformaciones, deja fundidos) */}
    <MotionConfig reducedMotion="user">
      <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '') || '/'}>
        <Routes>
          <Route path="/" element={<App />} />
          <Route path="/juego/:id" element={<App />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </MotionConfig>
  </StrictMode>,
)
