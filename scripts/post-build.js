#!/usr/bin/env node
/**
 * Se ejecuta después de `vite build` (npm run build) y añade a dist/:
 *   - 404.html: copia de index.html para que las rutas /juego/:id funcionen en GitHub Pages.
 *   - juego/<id>/index.html: la misma página con título, descripción e imagen del juego (Open Graph),
 *     para que al compartir un enlace en WhatsApp, Telegram o Discord se vea su portada y su precio.
 *   - feed.xml: RSS con los chollos (bajadas recientes, ofertas de la eShop y mínimos históricos).
 *
 * SITE_URL (por defecto la web publicada) se usa para los enlaces absolutos que piden Open Graph y RSS.
 */
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..')
const dist = join(raiz, 'dist')
const SITIO = (process.env.SITE_URL ?? 'https://davidgori.github.io/catalogo-switch-2/').replace(/\/?$/, '/')
const juegos = JSON.parse(readFileSync(join(raiz, 'src/data/games.json'), 'utf8'))
const historial = JSON.parse(readFileSync(join(raiz, 'src/data/historial.json'), 'utf8'))

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const euros = v => (v === 0 ? 'Gratis' : new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', minimumFractionDigits: Number.isInteger(v) ? 0 : 2 }).format(v))
const corto = j => j.titulo.replace(/\s*–\s*Nintendo Switch 2 Edition/, '')

// --- 404.html ---
const index = readFileSync(join(dist, 'index.html'), 'utf8')
copyFileSync(join(dist, 'index.html'), join(dist, '404.html'))

// --- Páginas para compartir ---
function resumenPrecio(j) {
  const p = j.precios
  const partes = []
  if (p?.nuevo) partes.push(`Nuevo desde ${euros(p.nuevo.minimo)}`)
  if (p?.usado) partes.push(`usado ${euros(p.usado.minimo)}`)
  if (p?.digital) partes.push(`digital ${euros(p.digital.precio)}`)
  return partes.length ? partes.join(' · ') + '.' : j.estado === 'Próximamente' ? 'Próximamente.' : ''
}
let paginas = 0
for (const j of juegos) {
  const url = `${SITIO}juego/${j.id}`
  const titulo = `${corto(j)} · Catálogo Nintendo Switch 2`
  const desc = `${resumenPrecio(j)} ${j.descripcion ?? ''}`.trim().slice(0, 300)
  const imagen = j.portada ?? j.capturas?.[0]
  const meta = [
    `<meta name="description" content="${esc(desc)}" />`,
    `<link rel="canonical" href="${esc(url)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="Catálogo Nintendo Switch 2" />`,
    `<meta property="og:locale" content="es_ES" />`,
    `<meta property="og:title" content="${esc(corto(j))}" />`,
    `<meta property="og:description" content="${esc(desc)}" />`,
    `<meta property="og:url" content="${esc(url)}" />`,
    ...(imagen ? [`<meta property="og:image" content="${esc(imagen)}" />`, `<meta name="twitter:image" content="${esc(imagen)}" />`] : []),
    `<meta name="twitter:card" content="${imagen ? 'summary_large_image' : 'summary'}" />`,
  ].join('\n    ')
  const html = index
    .replace(/\s*<meta property="og:[^>]*>/g, '') // las generales de la portada se sustituyen por las del juego
    .replace(/<title>[^<]*<\/title>/, `<title>${esc(titulo)}</title>`)
    .replace(/<meta name="description"[^>]*>/, meta)
  mkdirSync(join(dist, 'juego', j.id), { recursive: true })
  writeFileSync(join(dist, 'juego', j.id, 'index.html'), html)
  paginas++
}

// --- feed.xml (mismos criterios que chollo() en src/lib/games.ts) ---
function chollo(j) {
  const p = j.precios
  if (!p) return null
  const ultimo = tipo => historial[j.id]?.[tipo]?.at(-1)?.[0]
  const op = []
  if (p.bajada) op.push({ motivo: 'Bajada de precio', pct: p.bajada.pct, antes: p.bajada.antes, ahora: p.bajada.ahora, tipo: p.bajada.tipo, fecha: p.bajada.fecha })
  const d = p.digital
  if (d?.precioNormal && d.precio > 0 && d.precio < d.precioNormal)
    op.push({ motivo: 'Oferta en la eShop', pct: Math.round((1 - d.precio / d.precioNormal) * 100), antes: d.precioNormal, ahora: d.precio, tipo: 'digital', fecha: ultimo('digital') })
  for (const tipo of ['nuevo', 'digital']) {
    const m = p.minimos?.[tipo]
    const actual = tipo === 'nuevo' ? p.nuevo?.minimo : d?.precio
    if (!m?.maximo || !actual || actual !== m.precio) continue
    const pct = Math.round((1 - actual / m.maximo) * 100)
    if (pct >= 5 && m.maximo - actual >= 1) op.push({ motivo: 'Mínimo histórico', pct, antes: m.maximo, ahora: actual, tipo, fecha: m.fecha })
  }
  return op.sort((a, b) => b.pct - a.pct)[0] ?? null
}
const items = juegos
  .map(j => ({ j, c: chollo(j) }))
  .filter(x => x.c)
  .sort((a, b) => (b.c.fecha ?? '').localeCompare(a.c.fecha ?? '') || b.c.pct - a.c.pct)
const fecha = iso => new Date(iso.length === 17 ? iso.replace('Z', ':00Z') : iso).toUTCString()
const ahora = new Date().toUTCString()
const rss = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Chollos · Catálogo Nintendo Switch 2</title>
    <link>${esc(SITIO)}</link>
    <atom:link href="${esc(SITIO)}feed.xml" rel="self" type="application/rss+xml" />
    <description>Bajadas de precio, ofertas de la eShop y mínimos históricos de juegos de Nintendo Switch 2 en España. Se actualiza cada hora.</description>
    <language>es-es</language>
    <lastBuildDate>${ahora}</lastBuildDate>
    <ttl>60</ttl>
${items.map(({ j, c }) => {
  const url = `${SITIO}juego/${j.id}`
  const titulo = `${corto(j)}: ${euros(c.ahora)} ${c.tipo === 'digital' ? 'en digital' : 'nuevo'} (−${c.pct} %)`
  const texto = `${c.motivo}: ${euros(c.ahora)} ${c.tipo === 'digital' ? 'en la eShop' : 'en formato físico nuevo'}, antes ${euros(c.antes)} (−${c.pct} %).`
  // El guid cambia con el precio: un nuevo descuento del mismo juego es una entrada nueva
  return `    <item>
      <title>${esc(titulo)}</title>
      <link>${esc(url)}</link>
      <guid isPermaLink="false">${esc(`${j.id}|${c.tipo}|${c.ahora}`)}</guid>
      <description>${esc(texto)}</description>
      ${c.fecha ? `<pubDate>${fecha(c.fecha)}</pubDate>` : ''}
    </item>`
}).join('\n')}
  </channel>
</rss>
`
writeFileSync(join(dist, 'feed.xml'), rss)
console.log(`post-build: 404.html, ${paginas} páginas para compartir y feed.xml con ${items.length} chollos (${SITIO})`)
