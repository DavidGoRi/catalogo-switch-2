#!/usr/bin/env node
/**
 * Genera los iconos PNG de la web instalable (public/icons/) a partir de public/favicon.svg.
 * Solo hace falta volver a ejecutarlo si cambia el favicon: node scripts/iconos.js
 */
import { readFileSync, mkdirSync } from 'node:fs'
import { chromium } from '@playwright/test'

const svg = readFileSync('public/favicon.svg', 'utf8')
mkdirSync('public/icons', { recursive: true })
const navegador = await chromium.launch()
const pagina = await navegador.newPage()
// "any": el icono tal cual; "maskable": fondo a sangre y el dibujo en la zona segura (80 % central)
const variantes = [
  { nombre: 'icon-192.png', lado: 192, mascara: false },
  { nombre: 'icon-512.png', lado: 512, mascara: false },
  { nombre: 'maskable-512.png', lado: 512, mascara: true },
  { nombre: 'apple-touch-icon.png', lado: 180, mascara: true },
]
for (const v of variantes) {
  const interior = v.mascara ? v.lado * 0.72 : v.lado
  await pagina.setViewportSize({ width: v.lado, height: v.lado })
  await pagina.setContent(`<html><body style="margin:0;display:grid;place-items:center;width:${v.lado}px;height:${v.lado}px;background:${v.mascara ? '#E60012' : 'transparent'}">
    <div style="width:${interior}px;height:${interior}px">${svg.replace('<svg ', '<svg width="100%" height="100%" ')}</div></body></html>`)
  await pagina.screenshot({ path: `public/icons/${v.nombre}`, omitBackground: !v.mascara })
  console.log('public/icons/' + v.nombre)
}
await navegador.close()
