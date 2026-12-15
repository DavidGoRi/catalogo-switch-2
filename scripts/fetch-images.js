#!/usr/bin/env node
/**
 * Rellena `portada` y `capturas` de src/data/games.json.
 *
 * Fuentes, por orden (se usa la primera que devuelva algo para cada campo):
 *   1. IGDB  (IGDB_CLIENT_ID + IGDB_CLIENT_SECRET en .env)  → carátula + capturas
 *   2. RAWG  (VITE_RAWG_KEY en .env)                         → imagen + capturas
 *   3. Steam (sin clave)                                     → carátula vertical + capturas
 *   4. Wikipedia (sin clave)                                 → carátula de la ficha del artículo
 *   5. eShop de Nintendo (sin clave)                         → portada + galería de capturas de la ficha oficial
 *
 * Uso:
 *   npm run fetch-images                  # solo juegos sin imagen
 *   npm run fetch-images -- --force       # vuelve a buscar todos
 *   npm run fetch-images -- --id mario-kart-world
 *
 * La web no llama a ninguna API: lee las URL guardadas en el JSON.
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..')
const RUTA = join(raiz, 'src/data/games.json')
const UA = 'CatalogoSwitch2/1.0 (proyecto personal; script de imagenes)'

// --- .env mínimo (sin dependencias) ---
const envRuta = join(raiz, '.env')
if (existsSync(envRuta)) {
  for (const linea of readFileSync(envRuta, 'utf8').split(/\r?\n/)) {
    const m = linea.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
  }
}
const { VITE_RAWG_KEY, IGDB_CLIENT_ID, IGDB_CLIENT_SECRET } = process.env

const args = process.argv.slice(2)
const FORZAR = args.includes('--force')
const SOLO = args.includes('--id') ? args[args.indexOf('--id') + 1] : null

const esperar = ms => new Promise(r => setTimeout(r, ms))

/** Título base para buscar: sin "– Nintendo Switch 2 Edition" ni el contenido extra. */
const BUSQUEDA = { 'pokemon-winds-y-pokemon-waves': 'Pokémon Winds and Waves' }
function tituloBase(j) {
  return BUSQUEDA[j.id] ?? j.titulo
    .replace(/\s*[–-]\s*Nintendo Switch 2 Edition.*$/i, '')
    .replace(/\s*[–-]\s*(Definitive|Platinum) Edition$/i, '')
    .trim()
}
const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  .replace(/&/g, 'and').replace(/[^a-z0-9]+/g, ' ').trim()

/** Elige el resultado que corresponde al juego: primero el título idéntico; si no, el que solo añade un subtítulo. */
function elegir(buscado, lista, campo = 'name') {
  const a = norm(buscado)
  if (!a || !lista?.length) return null
  return lista.find(x => norm(x[campo]) === a)
    ?? lista.find(x => { const b = norm(x[campo]); return b.startsWith(a + ' ') && !/\b(2|ii|3|iii|4|dlc|soundtrack|demo|art ?book|artbook|book|coloring|wallpaper|ost|dungeons|legends|earth|story mode)\b/.test(b.slice(a.length)) })
    ?? null
}

// Remakes cuyo artículo genérico en Wikipedia es el juego original: solo se acepta el artículo con el año.
const SOLO_CON_ANIO = new Set(['star-fox', 'the-legend-of-zelda-ocarina-of-time'])

async function json(url, opciones = {}) {
  for (let intento = 0; intento < 3; intento++) {
    const r = await fetch(url, { ...opciones, headers: { 'User-Agent': UA, ...(opciones.headers || {}) } })
    if (r.status === 429) { await esperar(3000 * (intento + 1)); continue }
    if (!r.ok) return null
    return r.json()
  }
  return null
}
async function existe(url) {
  try { const r = await fetch(url, { method: 'HEAD', headers: { 'User-Agent': UA } }); return r.ok } catch { return false }
}

// --- 1. IGDB ---
let tokenIgdb = null
async function igdb(titulo) {
  if (!IGDB_CLIENT_ID || !IGDB_CLIENT_SECRET) return null
  if (!tokenIgdb) {
    const t = await json(`https://id.twitch.tv/oauth2/token?client_id=${IGDB_CLIENT_ID}&client_secret=${IGDB_CLIENT_SECRET}&grant_type=client_credentials`, { method: 'POST' })
    tokenIgdb = t?.access_token
    if (!tokenIgdb) { console.warn('IGDB: no se pudo obtener el token'); return null }
  }
  const datos = await json('https://api.igdb.com/v4/games', {
    method: 'POST',
    headers: { 'Client-ID': IGDB_CLIENT_ID, Authorization: `Bearer ${tokenIgdb}` },
    body: `search "${titulo.replace(/"/g, '')}"; fields name,cover.image_id,screenshots.image_id,artworks.image_id; limit 8;`,
  })
  const g = elegir(titulo, datos)
  if (!g) return null
  const img = (id, tam) => `https://images.igdb.com/igdb/image/upload/${tam}/${id}.jpg`
  const caps = [...(g.screenshots || []), ...(g.artworks || [])].slice(0, 6).map(s => img(s.image_id, 't_screenshot_big'))
  return { portada: g.cover ? img(g.cover.image_id, 't_cover_big') : null, capturas: caps, fuente: 'IGDB' }
}

// --- 2. RAWG ---
async function rawg(titulo) {
  if (!VITE_RAWG_KEY) return null
  const d = await json(`https://api.rawg.io/api/games?key=${VITE_RAWG_KEY}&search=${encodeURIComponent(titulo)}&page_size=6`)
  const g = elegir(titulo, d?.results)
  if (!g) return null
  const caps = (g.short_screenshots || []).map(s => s.image).filter(u => u !== g.background_image).slice(0, 6)
  return { portada: g.background_image || null, capturas: caps, fuente: 'RAWG' }
}

// --- 3. Steam (muchas Switch 2 Edition parten de juegos que también están en PC) ---
async function steam(titulo) {
  const d = await json(`https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(titulo)}&l=spanish&cc=ES`)
  const item = elegir(titulo, d?.items)
  if (!item) return null
  const det = await json(`https://store.steampowered.com/api/appdetails?appids=${item.id}&l=spanish`)
  const app = det?.[item.id]?.data
  if (!app || app.type !== 'game') return null // fuera DLC, libros de arte, fondos y bandas sonoras
  const vertical = `https://shared.cloudflare.steamstatic.com/store_item_assets/steam/apps/${item.id}/library_600x900.jpg`
  const portada = (await existe(vertical)) ? vertical : app.header_image || null
  const caps = (app.screenshots || []).slice(0, 6).map(s => s.path_full)
  return { portada, capturas: caps, fuente: 'Steam' }
}

// --- 4. Wikipedia, por lotes (Wikipedia limita las peticiones sueltas) ---
const API_WIKI = 'https://en.wikipedia.org/w/api.php?format=json&formatversion=2&'
async function wiki(params) {
  const d = await json(API_WIKI + new URLSearchParams(params))
  await esperar(1000)
  return d
}
const trozos = (lista, n) => Array.from({ length: Math.ceil(lista.length / n) }, (_, i) => lista.slice(i * n, i * n + n))

/** URL de miniatura de varios archivos File:… */
async function urlsArchivos(archivos, ancho) {
  const res = {}
  for (const lote of trozos([...new Set(archivos)], 50)) {
    const d = await wiki({ action: 'query', prop: 'imageinfo', iiprop: 'url', iiurlwidth: ancho, titles: lote.map(f => 'File:' + f).join('|') })
    const norm = Object.fromEntries((d?.query?.normalized ?? []).map(n => [n.to, n.from]))
    for (const p of d?.query?.pages ?? []) {
      const url = p.imageinfo?.[0]?.thumburl ?? p.imageinfo?.[0]?.url
      if (url) res[(norm[p.title] ?? p.title).replace(/^File:/, '')] = url
    }
  }
  return res
}

/**
 * Para cada juego prueba "Título (AAAA video game)", "Título (video game)" y "Título".
 * Usa la imagen principal del artículo (page_image, que incluye carátulas no libres)
 * y las capturas que el artículo enlaza ("screenshot"/"gameplay" en el nombre del archivo).
 */
async function wikipediaLote(pendientes) {
  const candidatos = new Map()
  for (const { j, titulo } of pendientes) {
    const anio = j.fechaLanzamiento?.slice(0, 4) ?? j.ventanaLanzamiento?.match(/\d{4}/)?.[0]
    const c = [anio && `${titulo} (${anio} video game)`]
    if (!SOLO_CON_ANIO.has(j.id)) c.push(`${titulo} (video game)`, titulo)
    candidatos.set(j.id, c.filter(Boolean))
  }
  const destino = {}, paginas = {}
  for (const lote of trozos([...new Set([...candidatos.values()].flat())], 50)) {
    const d = await wiki({ action: 'query', redirects: 1, prop: 'pageprops|description', ppprop: 'page_image', titles: lote.join('|') })
    const q = d?.query ?? {}
    const red = Object.fromEntries((q.redirects ?? []).map(r => [r.from, r.to]))
    const nor = Object.fromEntries((q.normalized ?? []).map(n => [n.from, n.to]))
    for (const t of lote) { const n = nor[t] ?? t; destino[t] = red[n] ?? n }
    for (const p of q.pages ?? []) if (!p.missing) paginas[p.title] = p
  }
  // Descarta redirecciones a otro juego: artículos de una serie o sin el número de la entrega
  const numeros = t => norm(t).split(' ').filter(w => /^(\d+|ii|iii|iv|x)$/.test(w))
  const mismoJuego = (buscado, pagina) =>
    !/\bseries\b/i.test(pagina) && numeros(buscado).every(n => numeros(pagina).includes(n))
  const elegidas = {}
  for (const [id, c] of candidatos) {
    const base = pendientes.find(x => x.j.id === id).titulo
    for (const t of c) {
      const p = paginas[destino[t]]
      if (p?.pageprops?.page_image && /video game|videogame/i.test(p.description ?? '') && mismoJuego(base, p.title)) { elegidas[id] = p; break }
    }
  }
  const portadas = await urlsArchivos(Object.values(elegidas).map(p => p.pageprops.page_image), 500)

  // Capturas enlazadas en cada artículo elegido
  const archivosDe = {}
  for (const lote of trozos([...new Set(Object.values(elegidas).map(p => p.title))], 10)) {
    let cont = {}
    do {
      const d = await wiki({ action: 'query', prop: 'images', imlimit: 'max', titles: lote.join('|'), ...cont })
      for (const p of d?.query?.pages ?? [])
        for (const im of p.images ?? [])
          if (/screen ?shot|gameplay/i.test(im.title.replace(/_/g, ' '))) (archivosDe[p.title] ??= []).push(im.title.replace(/^File:/, ''))
      cont = d?.continue ?? null
    } while (cont)
  }
  const capturas = await urlsArchivos(Object.values(archivosDe).flat(), 1280)

  const res = {}
  for (const [id, p] of Object.entries(elegidas)) {
    res[id] = {
      portada: portadas[p.pageprops.page_image] ?? null,
      capturas: (archivosDe[p.title] ?? []).map(f => capturas[f]).filter(Boolean).slice(0, 6),
      pagina: p.title,
    }
  }
  return res
}

const juegos = JSON.parse(readFileSync(RUTA, 'utf8'))
const guardar = () => writeFileSync(RUTA, JSON.stringify(juegos, null, 2) + '\n')
const fuentes = [igdb, rawg, steam]
const elegidos = juegos.filter(j => (SOLO ? j.id === SOLO : FORZAR || !j.portada || j.capturas.length < 3))
console.log(`Buscando imágenes de ${elegidos.length} juegos…`)

// Fase 1: IGDB, RAWG y Steam, juego a juego
let n = 0
for (const j of elegidos) {
  if (FORZAR) { j.portada = null; j.capturas = [] }
  const titulo = tituloBase(j)
  const usadas = []
  for (const f of fuentes) {
    if (j.portada && j.capturas.length >= 3) break
    try {
      const r = await f(titulo, j)
      if (!r) continue
      if (!j.portada && r.portada) { j.portada = r.portada; usadas.push(r.fuente) }
      if (j.capturas.length < 3 && r.capturas.length > j.capturas.length) { j.capturas = r.capturas; usadas.push(r.fuente + ' (capturas)') }
    } catch (e) { console.warn(`  ${f.name}: ${e.message}`) }
    await esperar(250)
  }
  if (usadas.length) console.log(`  ✔ ${j.titulo} → ${usadas.join(', ')}`)
  if (++n % 10 === 0) { guardar(); console.log(`  … ${n}/${elegidos.length}`) }
}
guardar()

// Fase 2: Wikipedia por lotes para lo que falte
const faltan = elegidos.filter(j => !j.portada || j.capturas.length < 3).map(j => ({ j, titulo: tituloBase(j) }))
if (faltan.length) {
  console.log(`Wikipedia: ${faltan.length} juegos…`)
  const wp = await wikipediaLote(faltan)
  for (const { j } of faltan) {
    const r = wp[j.id]
    if (!r) continue
    const usadas = []
    if (!j.portada && r.portada) { j.portada = r.portada; usadas.push('portada') }
    if (j.capturas.length < 3 && r.capturas.length > j.capturas.length) { j.capturas = r.capturas; usadas.push(`${r.capturas.length} capturas`) }
    if (usadas.length) console.log(`  ✔ ${j.titulo} → Wikipedia (${r.pagina}): ${usadas.join(', ')}`)
  }
  guardar()
}

// Fase 3: eShop de Nintendo (ficha oficial) para lo que siga faltando.
// La búsqueda da la portada; la página del juego, su galería de capturas.
const sinNada = elegidos.filter(j => !j.portada || j.capturas.length < 3)
if (sinNada.length) {
  console.log(`eShop: ${sinNada.length} juegos…`)
  const q = new URLSearchParams({ q: '*', fq: 'type:GAME AND system_type:nintendoswitch2', wt: 'json', rows: '3000', fl: 'title,url,nsuid_txt,image_url_sq_s' })
  const docs = (await json('https://searching.nintendo-europe.com/es/select?' + q))?.response?.docs ?? []
  const limpio = t => norm(t.replace(/[™®©]/g, '').replace(/\s*[–-]?\s*Nintendo Switch 2 Edition.*$/i, ''))
  for (const j of sinNada) {
    const nombres = [tituloBase(j), ...(j.alias ?? [])].map(limpio)
    const doc = docs.find(d => j.nsuid && d.nsuid_txt?.includes(j.nsuid)) ?? docs.find(d => nombres.includes(limpio(d.title)))
    if (!doc) continue
    const usadas = []
    if (!j.portada && doc.image_url_sq_s) { j.portada = doc.image_url_sq_s; usadas.push('portada') }
    if (j.capturas.length < 3) {
      await esperar(1500)
      try {
        const r = await fetch('https://www.nintendo.com' + doc.url, { headers: { 'User-Agent': UA } })
        const html = r.ok ? await r.text() : ''
        // Formato 1: miniaturas de la galería (w_225); se guarda la misma imagen a tamaño completo, que también enlaza la página
        const ids = [...new Set([...html.matchAll(/assets\.nintendo\.eu\/image\/private\/f_auto,q_auto,w_225\/([a-z0-9]+)/g)].map(m => m[1]))]
        let caps = ids.filter(id => html.includes(`assets.nintendo.eu/image/private/f_auto,q_auto/${id}`))
          .map(id => `https://assets.nintendo.eu/image/private/f_auto,q_auto/${id}`)
        // Formato 2 (fichas de Switch 2 Edition): media/images/assets/<sección>/<juego>/<carpeta>/<captura>.png|jpg
        if (!caps.length) caps = [...new Set([...html.matchAll(/https:\/\/www\.nintendo\.com\/eu\/media\/images\/assets\/[^/"' ]+\/[^/"' ]+\/[^/"' ]+\/[^/"' ]+\.(?:png|jpg)/g)].map(m => m[0]))]
          .filter(u => /\/(nswitch[^/]*|gallery|screenshots?)\/[^/]+$/i.test(u) && !/_TM_Standard|_image\d+w|16x9|packshot|logo|icon|boxart|key_?art/i.test(u.split('/').pop()))
        caps = caps.slice(0, 8)
        if (caps.length > j.capturas.length) { j.capturas = caps; usadas.push(`${caps.length} capturas`) }
      } catch (e) { console.warn(`  eShop ${j.id}: ${e.message}`) }
    }
    if (usadas.length) console.log(`  ✔ ${j.titulo} → eShop (${doc.title}): ${usadas.join(', ')}`)
  }
  guardar()
}

const sinPortada = juegos.filter(j => !j.portada)
const sinCapturas = juegos.filter(j => j.capturas.length === 0)
console.log(`\nListo. Sin portada: ${sinPortada.length}. Sin capturas: ${sinCapturas.length}.`)
if (sinPortada.length && !SOLO) console.log('Sin portada:\n  ' + sinPortada.map(j => j.titulo).join('\n  '))
