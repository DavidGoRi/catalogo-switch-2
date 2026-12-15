import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// BASE_PATH permite publicar en una subcarpeta (p. ej. GitHub Pages: /catalogo-switch-2/)
export default defineConfig({
  base: process.env.BASE_PATH ?? '/',
  plugins: [react(), tailwindcss()],
  build: {
    // Los datos (unos 360 juegos con sus precios) van en su propio fragmento: ~100 kB comprimidos
    chunkSizeWarningLimit: 900,
    rolldownOptions: {
      output: {
        // Separa las librerías del código propio para que el navegador las cachee aparte
        codeSplitting: {
          groups: [
            { name: 'react', test: /node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/ },
            { name: 'motion', test: /node_modules[\\/](motion|framer-motion|motion-dom|motion-utils)[\\/]/ },
            // Catálogo y precios aparte: cambian a diario y así el código sigue en caché
            { name: 'datos', test: /src[\\/]data[\\/](?!historial)/ },
          ],
        },
      },
    },
  },
})
