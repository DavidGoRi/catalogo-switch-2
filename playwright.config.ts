import { defineConfig, devices } from '@playwright/test'

// Prueba la web ya compilada (npm run build) servida con `vite preview`, con la misma ruta base que la publicada.
const base = process.env.BASE_PATH ?? '/'
const puerto = 4173

export default defineConfig({
  testDir: 'tests',
  timeout: 30_000,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    baseURL: `http://localhost:${puerto}${base}`,
    locale: 'es-ES',
    colorScheme: 'dark',
    serviceWorkers: 'block', // las pruebas comprueban la red real, no la caché del modo sin conexión
  },
  projects: [
    { name: 'escritorio', use: { ...devices['Desktop Chrome'] } },
    { name: 'movil', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command: `npx vite preview --port ${puerto} --strictPort`,
    url: `http://localhost:${puerto}${base}`,
    reuseExistingServer: !process.env.CI,
  },
})
