// Copia index.html a 404.html para que las rutas /juego/:id funcionen en GitHub Pages.
import { copyFileSync } from 'node:fs'
copyFileSync('dist/index.html', 'dist/404.html')
console.log('dist/404.html creado (fallback SPA)')
