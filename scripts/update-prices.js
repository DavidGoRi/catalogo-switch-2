#!/usr/bin/env node
/**
 * Actualiza los precios (nuevo, usado y digital) de src/data/games.json y regenera PRECIOS.md.
 *
 *   npm run prices                       # todos los juegos
 *   npm run prices -- --id mario-kart-world
 *   npm run prices -- --solo eshop,game  # solo algunas fuentes
 *
 * Fuentes y cómo se consultan (siempre respetando robots.txt, con pausas y un User-Agent propio):
 *   eShop de Nintendo  API pública de búsqueda de Nintendo Europa + API oficial de precios (api.ec.nintendo.com)
 *   GAME, Xtralife, MediaMarkt, El Corte Inglés
 *                      sus buscadores están prohibidos en robots.txt, así que se localizan las fichas
 *                      en los sitemaps que publican y se lee el precio estructurado (schema.org) de cada ficha
 *   GAME seminuevos    igual que GAME (fichas "-seminuevo")
 *   Wallapop           API pública de búsqueda; precio usado = mediana de los anuncios razonables
 *   eBay.es            eBay Browse API (EBAY_CLIENT_ID y EBAY_CLIENT_SECRET en .env); sin clave se omite
 *   Amazon, Fnac, Carrefour, CeX
 *                      no se consultan o se prueban una vez: prohíben el acceso automatizado o lo bloquean.
 *
 * Si una tienda falla, se conservan sus últimas ofertas marcadas como desactualizadas.
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync, statSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..')
const RUTA_JSON = join(raiz, 'src/data/games.json')
const RUTA_MD = join(raiz, 'PRECIOS.md')
const CACHE = join(raiz, '.cache/precios')
mkdirSync(CACHE, { recursive: true })

const UA = 'CatalogoSwitch2-precios/1.0 (proyecto personal sin fines comerciales; consulta de precios)'
const PAUSA = 1500 // ms entre peticiones al mismo dominio
const HOY = new Date().toISOString().slice(0, 10)

// --- .env ---
const envRuta = join(raiz, '.env')
if (existsSync(envRuta)) {
  for (const l of readFileSync(envRuta, 'utf8').split(/\r?\n/)) {
    const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
  }
}
const args = process.argv.slice(2)
const arg = n => (args.includes(n) ? args[args.indexOf(n) + 1] : null)
const SOLO_ID = arg('--id')
const SOLO_FUENTES = arg('--solo')?.split(',')

// ---------------------------------------------------------------------------------------------
// Registro
const log = []
const RUTA_ESTADO = join(CACHE, 'estado-tiendas.json')
const estadoPrevio = existsSync(RUTA_ESTADO) ? JSON.parse(readFileSync(RUTA_ESTADO, 'utf8')) : {}
const estadoTiendas = {} // tienda -> { estado, nota, ofertas }
function anotar(tienda, estado, nota) {
  estadoTiendas[tienda] = { ...(estadoTiendas[tienda] ?? { ofertas: 0 }), estado, nota }
  const linea = `[${tienda}] ${estado}${nota ? ': ' + nota : ''}`
  log.push(linea)
  console.log(linea)
}

// ---------------------------------------------------------------------------------------------
// Peticiones educadas: una cola por dominio, robots.txt y reintentos
const esperar = ms => new Promise(r => setTimeout(r, ms))
const ultimaPeticion = {}
const robotsCache = {}

class Bloqueado extends Error {}

async function reglasRobots(origen) {
  if (robotsCache[origen]) return robotsCache[origen]
  let texto = ''
  try {
    const r = await fetch(origen + '/robots.txt', { headers: { 'User-Agent': UA } })
    if (r.ok) texto = await r.text()
  } catch { /* sin robots.txt: todo permitido */ }
  // Grupo que aplica a "*" (o a nuestro nombre). Líneas User-agent consecutivas forman un grupo.
  const reglas = []
  let grupo = [], enReglas = false, aplica = false
  for (const bruta of texto.split(/\r?\n/)) {
    const l = bruta.replace(/#.*/, '').trim()
    const m = l.match(/^(user-agent|allow|disallow)\s*:\s*(.*)$/i)
    if (!m) continue
    const [, campo, valor] = m
    if (/user-agent/i.test(campo)) {
      if (enReglas) { grupo = []; enReglas = false }
      grupo.push(valor.toLowerCase())
      aplica = grupo.some(g => g === '*' || 'catalogoswitch2-precios'.startsWith(g))
    } else {
      enReglas = true
      if (aplica && valor) reglas.push({ permitir: /allow/i.test(campo) && !/disallow/i.test(campo), patron: valor })
    }
  }
  robotsCache[origen] = reglas
  return reglas
}

function patronARegex(p) {
  const fin = p.endsWith('$')
  const cuerpo = (fin ? p.slice(0, -1) : p).replace(/[.+?^{}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')
  return new RegExp('^' + cuerpo + (fin ? '$' : ''))
}

async function permitido(url) {
  const u = new URL(url)
  const reglas = await reglasRobots(u.origin)
  const ruta = u.pathname + u.search
  let mejor = null
  for (const r of reglas) {
    if (patronARegex(r.patron).test(ruta) && (!mejor || r.patron.length > mejor.patron.length || (r.patron.length === mejor.patron.length && r.permitir))) mejor = r
  }
  return !mejor || mejor.permitir
}

async function pedir(url, { json = false, cabeceras = {}, metodo = 'GET', cuerpo } = {}) {
  if (!(await permitido(url))) throw new Bloqueado(`robots.txt no permite ${new URL(url).pathname}`)
  const host = new URL(url).host
  for (let intento = 0; intento < 3; intento++) {
    const espera = (ultimaPeticion[host] ?? 0) + PAUSA - Date.now()
    if (espera > 0) await esperar(espera)
    ultimaPeticion[host] = Date.now()
    let r
    try {
      r = await fetch(url, { method: metodo, body: cuerpo, headers: { 'User-Agent': UA, 'Accept-Language': 'es-ES,es;q=0.9', ...cabeceras } })
    } catch (e) {
      if (intento === 2) throw e
      await esperar(3000 * (intento + 1))
      continue
    }
    if (r.status === 403 || r.status === 401) throw new Bloqueado(`HTTP ${r.status}`)
    if (r.status === 429 || r.status >= 500) {
      if (intento === 2) throw new Error(`HTTP ${r.status}`)
      await esperar(5000 * (intento + 1))
      continue
    }
    if (r.status === 404 || r.status === 410) return null
    if (!r.ok) throw new Error(`HTTP ${r.status}`)
    const texto = await r.text()
    if (/captcha|cf-chl|Attention Required/i.test(texto.slice(0, 5000)) && !json) throw new Bloqueado('página de verificación anti-bot')
    return json ? JSON.parse(texto) : texto
  }
}

/** Descarga (con caché de 20 h) un sitemap y devuelve sus <loc>. */
async function sitemap(url) {
  const archivo = join(CACHE, url.replace(/[^a-z0-9]+/gi, '_').slice(-120))
  let texto
  if (existsSync(archivo) && Date.now() - statSync(archivo).mtimeMs < 20 * 3600e3) texto = readFileSync(archivo, 'utf8')
  else {
    if (!(await permitido(url))) throw new Bloqueado('robots.txt no permite el sitemap')
    const host = new URL(url).host
    const espera = (ultimaPeticion[host] ?? 0) + PAUSA - Date.now()
    if (espera > 0) await esperar(espera)
    ultimaPeticion[host] = Date.now()
    const r = await fetch(url, { headers: { 'User-Agent': UA } })
    if (r.status === 403) throw new Bloqueado('HTTP 403 en el sitemap')
    if (!r.ok) throw new Error(`HTTP ${r.status} en ${url}`)
    const b = Buffer.from(await r.arrayBuffer())
    try { texto = gunzipSync(b).toString() } catch { texto = b.toString() }
    writeFileSync(archivo, texto)
  }
  return [...texto.matchAll(/<loc>\s*([^<\s]+)/g)].map(m => m[1].replace(/&amp;/g, '&'))
}

// ---------------------------------------------------------------------------------------------
// Coincidencia de títulos
const norm = s => (s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/['’`´™®©]/g, '')
  .replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim()
const VACIAS = new Set('the of and a an de la el los las y en to for del le les di da du with con para por'.split(' '))
// Palabras que pueden acompañar al título en una tienda sin que sea otro producto
const RUIDO = new Set(('nintendo switch switch2 sw2 ns2 nsw2 edition edicion edition juego juegos videojuego game key card gamekeycard ' +
  'standard estandar fisico fisica version es esp espana pal nuevo nueva precintado precintada seminuevo usado usada ' +
  'accion aventura aventuras rpg rol plataformas carreras conduccion deportes deporte lucha estrategia simulacion party fiesta ' +
  'puzzle puzles shooter disparos terror musical musica familiar infantil multijugador arcade lucha rompecabezas casual ' +
  'deluxe pegi caja producto ns switchdos product producto es html videojuegos videojuego consolas para genero racing roleplay nsw gkc edtion edicion ed complete completa simulaciones anime accion juegos rol rpg ns2 version esp castellano').split(' '))
const EXCLUIR = /\b(coleccionista|collector|collectors|coleccion|limitada|limited|pack|bundle|consola|console|amiibo|funda|carcasa|estuche|protector|cargador|mando|joy ?con|figura|peluche|poster|camiseta|taza|guia|libro de arte|artbook|soundtrack|banda sonora|expansion|expansion pass|dlc|pase|season pass|codigo|code|tarjeta regalo|steelbook|busco|compro|cambio|cambio por|solo caja|caja vacia|sin juego|reserva de|vale|actualizacion|upgrade|contenido descargable|mejora|ciab|japonesa|japones|import|importacion|usa|asia)\b/

/** Separa un nombre en el título base y lo que añade la edición ("+ Contenido", "Definitive Edition"). */
function partesNombre(t) {
  const base = t.replace(/\s*\+.*$/, '').replace(/\s*–\s*Nintendo Switch 2 Edition.*$/, '').replace(/\s*–\s*(Definitive|Platinum) Edition$/, '').trim()
  const extra = (t.match(/\+\s*(.+)$/)?.[1] ?? '') + ' ' + (t.match(/–\s*((Definitive|Platinum) Edition)/)?.[1] ?? '')
  return { base, extra }
}
const partesTitulo = juego => partesNombre(juego.titulo)
/** Nombres con los que se busca el juego: el título y los alias en español del JSON (campo "alias"). */
const nombresDe = juego => [juego.titulo, ...(juego.alias ?? [])].map(partesNombre)
const ROMANOS = { ii: '2', iii: '3', iv: '4', v: '5' }
const fichas = t => norm(t).split(' ').filter(w => w && !VACIAS.has(w)).map(w => ROMANOS[w] ?? w)

/** ¿El texto (nombre o slug de una tienda) es este juego en Switch 2, y no otro producto? */
function esElJuego(juego, texto, { exigirSwitch2 = true } = {}) {
  const n = norm(texto)
  if (EXCLUIR.test(n)) return false
  if (exigirSwitch2 && !/\b(switch 2|switch2|sw2|ns2|nsw2)\b/.test(n)) return false
  const nombres = nombresDe(juego)
  const extras = new Set(nombres.flatMap(x => fichas(x.extra)))
  return nombres.some(({ base }) => {
    const req = fichas(norm(base).replace(/\b(nintendo )?(switch 2|switch2)\b/g, ' switchdos '))
    // Quita EAN/referencias y la marca de la consola, para que el "2" de "Switch 2" no cuente como número de entrega
    const cand = fichas(n.replace(/\b[a-z]?\d{5,}\b/g, ' ').replace(/\b(nintendo )?(switch 2|switch2|sw2|nsw2|nsw 2|ns2)\b/g, ' switchdos '))
    if (!req.every(w => cand.includes(w))) return false
    const sobran = cand.filter(w => !req.includes(w) && !extras.has(w) && !RUIDO.has(w))
    return sobran.length === 0
  })
}

// ---------------------------------------------------------------------------------------------
// schema.org: precio de una ficha de producto
/** Lee el precio de la ficha. Solo acepta ofertas de la propia tienda (no de vendedores externos del marketplace). */
function ofertasDeFicha(html, tienda) {
  const compacto = t => norm(t).replace(/ /g, '')
  const bloques = [...html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/g)]
  const productos = []
  const visitar = o => {
    if (!o || typeof o !== 'object') return
    if (Array.isArray(o)) return o.forEach(visitar)
    if (o['@graph']) visitar(o['@graph'])
    if (o.object) visitar(o.object)
    const tipo = [].concat(o['@type'] ?? [])
    if (tipo.includes('Product') || tipo.includes('ProductGroup') || tipo.includes('VideoGame')) productos.push(o)
  }
  for (const b of bloques) {
    try { visitar(JSON.parse(b[1].trim())) } catch { /* bloque mal formado */ }
  }
  const lista = []
  for (const p of productos) {
    for (const o of [].concat(p.offers ?? [])) {
      const vendedor = typeof o.seller === 'string' ? o.seller : o.seller?.name
      const precio = Number(String(o.price ?? o.lowPrice ?? '').replace(',', '.'))
      if (!precio) continue
      lista.push({
        nombre: p.name ?? '',
        precio,
        disponible: !/OutOfStock|Discontinued|SoldOut/i.test(o.availability ?? ''),
        usado: /UsedCondition|Refurbished|DamagedCondition/i.test(o.itemCondition ?? ''),
        // Vendedor externo del marketplace de la tienda (null = la propia tienda)
        vendedor: vendedor && tienda && !compacto(vendedor).includes(compacto(tienda)) ? vendedor.trim() : null,
      })
    }
    if (lista.length) break // solo el producto principal de la ficha, no sus variantes
  }
  return lista
}

/** Solo la oferta de la propia tienda. */
const ofertaDeFicha = (html, tienda) => ofertasDeFicha(html, tienda).find(o => !o.vendedor) ?? null

// ---------------------------------------------------------------------------------------------
// Fuentes
const FUENTES = {}

/** eShop: búsqueda pública de Nintendo Europa + API oficial de precios. */
FUENTES.eshop = async juegos => {
  const tienda = 'eShop Nintendo'
  const res = {}
  const d = await pedir('https://searching.nintendo-europe.com/es/select?' + new URLSearchParams({
    q: '*', fq: 'type:GAME AND playable_on_txt:BEE', wt: 'json', rows: '3000',
    fl: 'title,nsuid_txt,url,price_regular_f,date_from',
  }), { json: true })
  const docs = d?.response?.docs ?? []
  anotar(tienda, 'ok', `${docs.length} fichas de Switch 2 en el catálogo de Nintendo España`)
  const elegidos = {}
  for (const j of juegos) {
    const doc = (j.nsuid && docs.find(x => x.nsuid_txt?.includes(j.nsuid))) || docs.find(x => x.nsuid_txt?.length && esElJuego(j, x.title + ' switch 2') &&
      (j.tipo === 'Switch 2 Edition') === /switch 2 edition|definitive edition/.test(norm(x.title)))
    if (doc) elegidos[j.id] = doc
  }
  const ids = [...new Set(Object.values(elegidos).flatMap(x => x.nsuid_txt))]
  const precios = {}
  for (let i = 0; i < ids.length; i += 50) {
    const p = await pedir(`https://api.ec.nintendo.com/v1/price?country=ES&lang=es&ids=${ids.slice(i, i + 50).join(',')}`, { json: true })
    for (const x of p?.prices ?? []) {
      const v = Number(x.discount_price?.raw_value ?? x.regular_price?.raw_value)
      if (Number.isFinite(v)) precios[x.title_id] = { actual: v, normal: Number(x.regular_price?.raw_value) }
    }
  }
  for (const [id, doc] of Object.entries(elegidos)) {
    const j = juegos.find(x => x.id === id)
    // Prefijos de nsuid: 7001… juego base, 7007… packs (juego + expansión), 7005… paquete de mejora o DLC
    // Precio 0: solo cuenta en los juegos gratuitos (gratuito: true); en el resto es una mejora gratis, no el juego
    const de = prefijo => doc.nsuid_txt.filter(n => n.startsWith(prefijo)).map(n => precios[n]?.actual).filter(v => v > 0 || (v === 0 && j.gratuito))
    const base = de('7001').length ? de('7001') : de('7007')
    if (!base.length) continue
    const completo = Math.min(...base)
    const mejora = j.tipo === 'Switch 2 Edition' && de('7005').length ? Math.min(...de('7005')) : undefined
    // Oferta de la eShop: el precio normal del mismo producto, si ahora está rebajado
    const normal = precios[doc.nsuid_txt.find(n => precios[n]?.actual === completo)]?.normal
    res[id] = [{
      tienda, tipo: 'digital', precio: completo, url: 'https://www.nintendo.com' + doc.url,
      ...(mejora && mejora < completo ? { precioMejora: mejora } : {}), ...(normal > completo ? { precioNormal: normal } : {}), nombre: doc.title,
    }]
  }
  return res
}

/** Tiendas con sitemap: se buscan las fichas del juego y se lee su precio. */
function fuenteSitemap({ tienda, sitemaps, filtroUrl, usadoSi }) {
  return async juegos => {
    let urls = []
    for (const s of await sitemaps()) urls.push(...(await sitemap(s)).filter(filtroUrl))
    urls = [...new Set(urls)]
    anotar(tienda, 'ok', `${urls.length} fichas de Switch 2 en el sitemap`)
    const res = {}
    let consultadas = 0, bloqueos = 0
    for (const j of juegos) {
      const slug = u => decodeURIComponent(new URL(u).pathname).replace(/[-_/]/g, ' ')
      const candidatas = urls.filter(u => esElJuego(j, slug(u))).slice(0, 8)
      for (const u of candidatas) {
        let html
        try { html = await pedir(u); consultadas++ } catch (e) {
          if (e instanceof Bloqueado && ++bloqueos >= 3) throw e
          continue
        }
        if (!html) continue
        // Oferta propia y, si la tienda tiene marketplace, la más barata de cada vendedor externo
        const porVendedor = new Map()
        for (const o of ofertasDeFicha(html, tienda)) {
          if ((!o.disponible && o.vendedor) || !esElJuego(j, o.nombre + ' ' + slug(u))) continue
          const clave = (o.vendedor ?? '') + (o.usado ? '#u' : '')
          if (!porVendedor.has(clave) || porVendedor.get(clave).precio > o.precio) porVendedor.set(clave, o)
        }
        for (const o of porVendedor.values()) {
          const usado = usadoSi?.(u) || o.usado
          const nombreTienda = o.vendedor ? `${tienda} · vendido por ${o.vendedor}` : usadoSi?.(u) ? `${tienda} (seminuevo)` : tienda
          ;(res[j.id] ??= []).push({ tienda: nombreTienda, tipo: usado ? 'usado' : 'nuevo', precio: o.precio, url: u, nombre: o.nombre, ...(o.vendedor ? { nota: 'vendedor externo del marketplace' } : {}), ...(o.disponible ? {} : { agotado: true }) })
        }
      }
    }
    estadoTiendas[tienda].nota += `; ${consultadas} fichas consultadas`
    return res
  }
}

const SITEMAP_GAME = {
  tienda: 'GAME',
  sitemaps: async () => ['https://www.game.es/sitemap/sitemap_productos.xml'],
  filtroUrl: u => /switch-?2/i.test(u),
  usadoSi: u => /seminuevo/i.test(u),
}
FUENTES.game = fuenteSitemap(SITEMAP_GAME)
// GAME nombra muchas fichas seminuevas sin "switch 2" en la URL: se añaden las que coinciden con el título
const fuenteGameBase = FUENTES.game
FUENTES.game = async juegos => {
  const res = await fuenteGameBase(juegos)
  const todas = (await sitemap('https://www.game.es/sitemap/sitemap_productos.xml')).filter(u => /seminuevo/i.test(u) && !/switch-?2/i.test(u))
  for (const j of juegos.filter(x => x.tipo === 'Exclusivo')) {
    for (const u of todas.filter(u => esElJuego(j, decodeURIComponent(new URL(u).pathname).replace(/[-_/]/g, ' '), { exigirSwitch2: false })).slice(0, 2)) {
      let html
      try { html = await pedir(u) } catch { continue }
      const o = html && ofertaDeFicha(html, 'GAME')
      // Solo se acepta si la ficha dice que es de Switch 2
      if (!o || !o.disponible || !esElJuego(j, o.nombre + ' ' + (/switch 2/i.test(html.slice(0, 200000)) ? 'switch 2' : ''))) continue
      ;(res[j.id] ??= []).push({ tienda: 'GAME (seminuevo)', tipo: 'usado', precio: o.precio, url: u, nombre: o.nombre })
    }
  }
  return res
}

const SITEMAP_XTRALIFE = {
  tienda: 'Xtralife',
  sitemaps: async () => [1, 2, 3, 4, 5, 6].map(i => `https://static.xtralife.com/sitemapproducts-${i}.xml`),
  filtroUrl: u => /switch-?2/i.test(u),
}
FUENTES.xtralife = fuenteSitemap(SITEMAP_XTRALIFE)

const SITEMAP_MEDIAMARKT = {
  tienda: 'MediaMarkt',
  sitemaps: async () => (await sitemap('https://www.mediamarkt.es/sitemaps/sitemap-index.xml')).filter(u => /productdetailspages/.test(u)),
  filtroUrl: u => /_(juego-)?nintendo-switch-2-/i.test(u),
}
FUENTES.mediamarkt = fuenteSitemap(SITEMAP_MEDIAMARKT)

const SITEMAP_ECI = {
  tienda: 'El Corte Inglés',
  sitemaps: async () => ['https://www.elcorteingles.es/sgfm/statics-front/front-msh3-eci-es/contents/sitemap-variants/videojuegos_products.xml.gz'],
  filtroUrl: u => /nintendo-switch-2/i.test(u),
}
FUENTES.elcorteingles = fuenteSitemap(SITEMAP_ECI)

/** Mediana de los anuncios razonables (descarta extremos). */
function medianaRazonable(anuncios, referencia) {
  const [min, max] = referencia ? [referencia * 0.3, referencia * 1.3] : [8, 120]
  const validos = anuncios.filter(a => a.precio >= min && a.precio <= max).sort((a, b) => a.precio - b.precio)
  if (validos.length < 2) return null
  // Recorte del 10 % por cada lado si hay muchos
  const corte = validos.length >= 10 ? Math.floor(validos.length * 0.1) : 0
  const v = validos.slice(corte, validos.length - corte)
  const mitad = Math.floor(v.length / 2)
  const mediana = v.length % 2 ? v[mitad].precio : (v[mitad - 1].precio + v[mitad].precio) / 2
  const cercano = v.reduce((a, b) => (Math.abs(b.precio - mediana) < Math.abs(a.precio - mediana) ? b : a))
  return { mediana: Math.round(mediana * 100) / 100, cercano, n: v.length }
}

FUENTES.wallapop = async (juegos, referencias) => {
  const tienda = 'Wallapop'
  const res = {}
  const H = { Accept: 'application/json', 'X-DeviceOS': '0', Origin: 'https://es.wallapop.com', Referer: 'https://es.wallapop.com/' }
  let consultas = 0
  for (const j of juegos) {
    if (j.estado === 'Próximamente') continue
    const nombre = j.alias?.length ? partesNombre(j.alias[0]).base : partesTitulo(j).base
    const q = new URLSearchParams({ keywords: `${nombre} switch 2`, source: 'search_box', latitude: '40.4168', longitude: '-3.7038', category_id: '24200' })
    const d = await pedir('https://api.wallapop.com/api/v3/search?' + q, { json: true, cabeceras: H })
    consultas++
    const items = d?.data?.section?.payload?.items ?? []
    const anuncios = items
      .filter(i => (i.location?.country_code ?? 'ES') === 'ES' && !i.reserved?.flag)
      .filter(i => esElJuego(j, i.title))
      .map(i => ({ precio: Number(i.price?.amount), url: `https://es.wallapop.com/item/${i.web_slug}`, titulo: i.title }))
    const m = medianaRazonable(anuncios, referencias[j.id])
    if (m) res[j.id] = [{ tienda, tipo: 'usado', precio: m.mediana, url: m.cercano.url, anuncios: m.n, nota: `mediana de ${m.n} anuncios; enlace al más cercano (${m.cercano.precio} €)` }]
  }
  anotar(tienda, 'ok', `${consultas} búsquedas`)
  return res
}

FUENTES.ebay = async (juegos, referencias) => {
  const tienda = 'eBay.es'
  const { EBAY_CLIENT_ID: id, EBAY_CLIENT_SECRET: secreto } = process.env
  if (!id || !secreto) { anotar(tienda, 'omitida', 'faltan EBAY_CLIENT_ID y EBAY_CLIENT_SECRET en .env'); return {} }
  const tok = await pedir('https://api.ebay.com/identity/v1/oauth2/token', {
    json: true, metodo: 'POST',
    cabeceras: { 'Content-Type': 'application/x-www-form-urlencoded', Authorization: 'Basic ' + Buffer.from(`${id}:${secreto}`).toString('base64') },
    cuerpo: 'grant_type=client_credentials&scope=https%3A%2F%2Fapi.ebay.com%2Foauth%2Fapi_scope',
  })
  const H = { Authorization: `Bearer ${tok.access_token}`, 'X-EBAY-C-MARKETPLACE-ID': 'EBAY_ES' }
  const res = {}
  for (const j of juegos) {
    if (j.estado === 'Próximamente') continue
    const q = new URLSearchParams({ q: `${partesTitulo(j).base} switch 2`, limit: '50', filter: 'conditionIds:{3000|4000|5000},buyingOptions:{FIXED_PRICE},itemLocationCountry:ES' })
    const d = await pedir('https://api.ebay.com/buy/browse/v1/item_summary/search?' + q, { json: true, cabeceras: H })
    const anuncios = (d?.itemSummaries ?? []).filter(i => esElJuego(j, i.title)).map(i => ({ precio: Number(i.price?.value), url: i.itemWebUrl }))
    const m = medianaRazonable(anuncios, referencias[j.id])
    if (m) res[j.id] = [{ tienda, tipo: 'usado', precio: m.mediana, url: m.cercano.url, anuncios: m.n, nota: `mediana de ${m.n} anuncios` }]
  }
  anotar(tienda, 'ok', 'Browse API')
  return res
}

/** Tiendas que no se pueden consultar: se comprueba una vez y se deja constancia. */
async function sondas() {
  anotar('Amazon.es', 'omitida', 'sus condiciones de uso prohíben el acceso automatizado y no hay API de precios sin cuenta de afiliado')
  const pruebas = [
    ['Fnac', 'https://www.fnac.es/SearchResult/ResultList.aspx?Search=switch+2'],
    ['Carrefour', 'https://www.carrefour.es/?q=switch+2'],
    ['CeX', 'https://wss2.cex.es.webuy.io/v3/boxes?q=switch%202&firstRecord=1&count=1'],
  ]
  for (const [tienda, url] of pruebas) {
    try { await pedir(url); anotar(tienda, 'sin integrar', 'responde, pero falta un método permitido para localizar fichas') }
    catch (e) { anotar(tienda, 'bloqueada', e.message) }
  }
}

// ---------------------------------------------------------------------------------------------
// Catálogo: añade los juegos nativos de Switch 2 con edición física que aún no están
const GENEROS_ESHOP = {
  'Acción': 'Acción', 'Aventura': 'Aventura', 'Arcade': 'Acción', 'Estrategia': 'Estrategia', 'Tablero': 'Cartas y tablero',
  'Rol (RPG)': 'Rol', 'Disparos (Shooter)': 'Disparos', 'Plataformas': 'Plataformas', 'Lucha': 'Lucha', 'Deportes': 'Deportes',
  'Carreras': 'Carreras', 'Simulación': 'Simulación', 'Puzle': 'Puzles', 'Fiesta': 'Party', 'Música': 'Ritmo',
}
const limpiarTitulo = t => t.replace(/[®™©]/g, '').replace(/[\s\u3000]+/g, ' ').replace(/\s+Edición Estándar$/i, '').trim()
const slugId = t => norm(t).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const partes = t => fichas(partesNombre(t).base.replace(/\b(nintendo )?(switch 2|switch2)\b/gi, ' ')).join(' ')

async function nuevosJuegosFisicos(catalogo) {
  let docs
  try {
    const d = await pedir('https://searching.nintendo-europe.com/es/select?' + new URLSearchParams({
      q: '*', fq: 'type:GAME AND system_type:nintendoswitch2', wt: 'json', rows: '3000',
      fl: 'title,nsuid_txt,playable_on_txt,publisher,pretty_game_categories_txt,dates_released_dts,pretty_date_s,image_url_sq_s,image_url_h16x9_s,pretty_agerating_s',
    }), { json: true })
    docs = d?.response?.docs ?? []
  } catch (e) { console.log('[catálogo] no se pudo leer la eShop:', e.message); return }

  // Fichas de Switch 2 en las tiendas físicas (las mismas que se usan para los precios)
  const fichasTienda = []
  for (const cfg of [SITEMAP_GAME, SITEMAP_XTRALIFE, SITEMAP_MEDIAMARKT, SITEMAP_ECI]) {
    try {
      for (const s of await cfg.sitemaps()) fichasTienda.push(...(await sitemap(s)).filter(cfg.filtroUrl).filter(u => !cfg.usadoSi?.(u)))
    } catch (e) { console.log(`[catálogo] ${cfg.tienda}: ${e.message}`) }
  }
  const slugs = [...new Set(fichasTienda)].map(u => decodeURIComponent(new URL(u).pathname).replace(/[-_/]/g, ' '))

  // Edición física: el juego tiene ficha de Switch 2 en alguna tienda (se mantiene si ya lo estaba)
  if (slugs.length) for (const j of catalogo) if (j.fisico !== true) j.fisico = slugs.some(s => esElJuego(j, s))

  const conocidos = new Set(catalogo.flatMap(j => [j.titulo, ...(j.alias ?? [])].map(partes)))
  const nsuids = new Set(catalogo.map(j => j.nsuid).filter(Boolean))
  const ids = new Set(catalogo.map(j => j.id))
  const añadidos = []
  for (const d of docs) {
    const nsuid = (d.nsuid_txt ?? []).find(n => n.startsWith('7001'))
    if (!nsuid || nsuids.has(nsuid)) continue
    if ((d.playable_on_txt ?? []).includes('HAC')) continue // juego de Switch 1 (o su Switch 2 Edition)
    const titulo = limpiarTitulo(d.title)
    if (/\b(upgrade|mejora|switch 2 edition)\b/i.test(titulo)) continue
    const clave = partes(titulo)
    if (!clave || conocidos.has(clave)) continue
    const juego = { id: slugId(titulo), titulo }
    if (catalogo.some(j => esElJuego(j, titulo + ' switch 2'))) continue
    // Solo los que tienen edición física: alguna tienda tiene ficha del juego en Switch 2
    if (!slugs.some(s => esElJuego(juego, s))) continue

    const fecha = d.dates_released_dts?.[0]?.slice(0, 10)
    const soloAño = /^\d{4}$/.test(d.pretty_date_s ?? '')
    const fechaValida = fecha && !soloAño && !fecha.startsWith('2099') ? fecha : null
    const generos = [...new Set((d.pretty_game_categories_txt ?? []).map(g => GENEROS_ESHOP[g]).filter(Boolean))].slice(0, 3)
    let id = juego.id
    for (let i = 2; ids.has(id); i++) id = `${juego.id}-${i}`
    ids.add(id); conocidos.add(clave); nsuids.add(nsuid)
    const nuevo = {
      id, titulo, tipo: 'Juego de Switch 2', multiplataforma: true,
      generos: generos.length ? generos : ['Acción'],
      descripcion: `Versión para Nintendo Switch 2${d.publisher ? ` publicada por ${d.publisher.trim()}` : ''}${generos.length ? `. Género: ${generos.join(', ').toLowerCase()}` : ''}${d.pretty_agerating_s ? `. Clasificación ${d.pretty_agerating_s}` : ''}. Tiene edición física en tiendas españolas.`,
      desarrollador: '',
      editor: d.publisher?.trim() ?? '',
      fechaLanzamiento: fechaValida,
      ...(fechaValida ? {} : { ventanaLanzamiento: soloAño ? d.pretty_date_s : 'Por anunciar' }),
      estado: fechaValida && fechaValida <= HOY ? 'Disponible' : 'Próximamente',
      portada: d.image_url_sq_s ?? null,
      capturas: d.image_url_h16x9_s ? [d.image_url_h16x9_s] : [],
      nsuid,
      fisico: true,
    }
    catalogo.push(nuevo); añadidos.push(titulo)
  }
  // Los que estaban como "Próximamente" y ya han salido
  for (const j of catalogo) if (j.estado === 'Próximamente' && j.fechaLanzamiento && j.fechaLanzamiento <= HOY) j.estado = 'Disponible'
  console.log(`[catálogo] ${añadidos.length} juegos físicos de Switch 2 añadidos${añadidos.length ? ': ' + añadidos.join(', ') : ''}\n`)
}

// ---------------------------------------------------------------------------------------------
const juegosTodos = JSON.parse(readFileSync(RUTA_JSON, 'utf8'))
if (!SOLO_ID && !SOLO_FUENTES && !args.includes('--sin-catalogo')) await nuevosJuegosFisicos(juegosTodos)
if (args.includes('--solo-catalogo')) {
  writeFileSync(RUTA_JSON, JSON.stringify(juegosTodos, null, 2) + '\n')
  console.log('Solo catálogo: games.json actualizado sin consultar precios.')
  process.exit(0)
}
const juegos = SOLO_ID ? juegosTodos.filter(j => j.id === SOLO_ID) : juegosTodos
const fuentesActivas = Object.keys(FUENTES).filter(f => !SOLO_FUENTES || SOLO_FUENTES.includes(f))
const NOMBRE_TIENDA = { eshop: ['eShop Nintendo'], game: ['GAME', 'GAME (seminuevo)'], xtralife: ['Xtralife'], mediamarkt: ['MediaMarkt'], elcorteingles: ['El Corte Inglés'], wallapop: ['Wallapop'], ebay: ['eBay.es'] }

console.log(`Consultando precios de ${juegos.length} juegos en: ${fuentesActivas.join(', ')}\n`)
if (!SOLO_FUENTES) await sondas()

// Las tiendas de nuevo se consultan en paralelo (cada dominio con su propia pausa)
const resultados = {}
const fallidas = new Set()
async function correr(f, ...extra) {
  try { resultados[f] = await FUENTES[f](juegos, ...extra) }
  catch (e) {
    fallidas.add(f)
    anotar(NOMBRE_TIENDA[f][0], e instanceof Bloqueado ? 'bloqueada' : 'error', e.message + ' (se mantienen los últimos precios conocidos)')
  }
}
await Promise.all(fuentesActivas.filter(f => !['wallapop', 'ebay'].includes(f)).map(f => correr(f)))

// Referencia para descartar anuncios absurdos de segunda mano: el precio nuevo más bajo
const referencias = {}
for (const j of juegos) {
  const p = Object.values(resultados).flatMap(r => r[j.id] ?? []).filter(o => o.tipo === 'nuevo').map(o => o.precio)
  const previos = (j.precios?.ofertas ?? []).filter(o => o.tipo === 'nuevo').map(o => o.precio)
  const v = p.length ? p : previos
  if (v.length) referencias[j.id] = Math.min(...v)
}
await Promise.all(fuentesActivas.filter(f => ['wallapop', 'ebay'].includes(f)).map(f => correr(f, referencias)))

// --- Precios añadidos a mano (src/data/precios-manuales.json) ---
// Para tiendas que no se pueden consultar automáticamente (Amazon, Fnac…). No se verifican: se marcan ⚠️,
// pasan a desactualizados a los 7 días y se ignoran a los 30.
const RUTA_MANUALES = join(raiz, 'src/data/precios-manuales.json')
const manuales = existsSync(RUTA_MANUALES) ? JSON.parse(readFileSync(RUTA_MANUALES, 'utf8')) : []
const diasDesde = f => (Date.parse(HOY) - Date.parse(f)) / 864e5
for (const m of manuales) {
  if (!juegosTodos.some(j => j.id === m.juego)) console.log(`[manual] id desconocido: ${m.juego}`)
  else if (diasDesde(m.fecha) > 30) console.log(`[manual] caducado (más de 30 días): ${m.juego} ${m.tienda}`)
}

// --- Fusión con lo que ya había ---
const r2 = n => Math.round(n * 100) / 100
for (const j of juegos) {
  const previas = [...(j.precios?.ofertas ?? []), ...(j.precios?.digitalOferta ? [j.precios.digitalOferta] : [])]
  const ofertas = []
  for (const f of Object.keys(FUENTES)) {
    const nombres = NOMBRE_TIENDA[f]
    if (fuentesActivas.includes(f) && !fallidas.has(f)) {
      for (const o of resultados[f]?.[j.id] ?? []) ofertas.push({ ...o, precio: r2(o.precio), consultado: HOY })
    } else {
      // Fuente no consultada o caída: se conservan sus ofertas, marcadas como desactualizadas si falló
      for (const o of previas.filter(o => nombres.includes(o.tienda.split(' · ')[0]) || (f === 'eshop' && o.tipo === 'digital')))
        ofertas.push(fallidas.has(f) && (!o.consultado || o.consultado < HOY) ? { ...o, desactualizado: true } : o)
    }
  }
  // Las manuales se vuelven a leer siempre del archivo (no se arrastran de la ejecución anterior)
  for (let i = ofertas.length - 1; i >= 0; i--) if (ofertas[i].manual) ofertas.splice(i, 1)
  for (const m of manuales.filter(m => m.juego === j.id && diasDesde(m.fecha) <= 30)) {
    ofertas.push({
      tienda: m.tienda, tipo: m.tipo, precio: r2(m.precio), url: m.url, consultado: m.fecha,
      manual: true, ...(m.verificado ? {} : { sinVerificar: true }),
      nota: `${m.nota ?? 'añadido a mano'} el ${m.fecha.split('-').reverse().join('/')}${m.verificado ? '' : '; sin verificar'}`,
      ...(diasDesde(m.fecha) > 7 ? { desactualizado: true } : {}),
    })
  }
  // Comprobación de cordura con el precio digital: descarta packs de mejora sueltos (muy baratos)
  // y packs con consola (muy caros) que se hayan colado por el nombre
  const ref = ofertas.find(o => o.tipo === 'digital')?.precio
  const razonable = o => o.tipo !== 'nuevo' || o.precio <= 150 && (!ref || (o.precio >= ref * 0.4 && !(o.precio > ref * 2 && o.precio > 100)))
  for (const o of ofertas.filter(o => !razonable(o))) console.log(`[descartado] ${j.id}: ${o.tienda} ${o.precio} € (${o.url})`)
  // Deduplica por URL
  const vistas = new Set()
  // Una fila por ficha y vendedor; y si la misma tienda repite precio en otra ficha, solo una
  const unicas = ofertas.filter(razonable).filter(o => { const k1 = o.url + o.tienda + o.tipo, k2 = o.tienda + o.tipo + o.precio + (o.agotado ? 'a' : ''); if (vistas.has(k1) || vistas.has(k2)) return false; vistas.add(k1); vistas.add(k2); return true })
  const mejor = (tipo, campo = 'precio') => {
    const l = unicas.filter(o => o.tipo === tipo && !o.agotado).sort((a, b) => a[campo] - b[campo] || (a.desactualizado ? 1 : -1))
    return l[0] ?? null
  }
  const n = mejor('nuevo'), u = mejor('usado'), d = mejor('digital')
  j.precios = {
    nuevo: n ? { minimo: n.precio, tienda: n.tienda, url: n.url } : null,
    usado: u ? { minimo: u.precio, tienda: u.tienda, url: u.url } : null,
    digital: d ? { precio: d.precio, url: d.url, ...(d.precioMejora ? { precioMejora: d.precioMejora } : {}), ...(d.precioNormal ? { precioNormal: d.precioNormal } : {}) } : null,
    ofertas: unicas.filter(o => o.tipo !== 'digital').sort((a, b) => a.tipo.localeCompare(b.tipo) || a.precio - b.precio),
    ...(d ? { digitalOferta: d } : {}),
    actualizado: unicas.length ? unicas.reduce((a, o) => (o.consultado > a ? o.consultado : a), '') || HOY : HOY,
  }
  if (n || unicas.some(o => o.tipo === 'nuevo')) j.fisico = true
}

// --- Historial de precios (src/data/historial.json): un punto cada vez que cambia el mejor precio ---
// Formato: { id: { nuevo: [[fechaISO, precio], ...], usado: [...], digital: [...] } }. Se guardan 2 años.
const RUTA_HISTORIAL = join(raiz, 'src/data/historial.json')
const historial = existsSync(RUTA_HISTORIAL) ? JSON.parse(readFileSync(RUTA_HISTORIAL, 'utf8')) : {}
const AHORA = new Date().toISOString().slice(0, 16) + 'Z'
const limite = new Date(Date.now() - 730 * 864e5).toISOString()
const HORAS_MINIMAS = 6 // un precio anterior que duró menos que esto no cuenta para una "bajada"
for (const j of juegos) {
  if (!j.precios) continue
  const h = (historial[j.id] ??= {})
  const actual = { nuevo: j.precios.nuevo?.minimo, usado: j.precios.usado?.minimo, digital: j.precios.digital?.precio }
  for (const [tipo, precio] of Object.entries(actual)) {
    if (!precio) continue
    const serie = (h[tipo] ??= [])
    if (serie.at(-1)?.[1] !== precio) serie.push([AHORA, precio])
    while (serie.length > 1 && serie[0][0] < limite) serie.shift()
  }
  // Mínimo histórico y bajada reciente (nuevo y digital; el usado es una mediana y varía demasiado)
  const minimos = {}
  let bajada = null
  for (const tipo of ['nuevo', 'usado', 'digital']) {
    const serie = h[tipo]
    if (!serie?.length || !actual[tipo]) continue
    const min = serie.reduce((a, p) => (p[1] < a[1] ? p : a))
    minimos[tipo] = { precio: min[1], fecha: min[0], desde: serie[0][0], maximo: Math.max(...serie.map(p => p[1])) }
    if (tipo === 'usado' || serie.length < 2) continue
    const [tUlt, pUlt] = serie.at(-1), [tAnt, pAnt] = serie.at(-2)
    const dias = (Date.now() - Date.parse(tUlt)) / 864e5
    const duro = (Date.parse(tUlt) - Date.parse(tAnt)) / 3600e3
    const pct = Math.round((1 - pUlt / pAnt) * 100)
    if (pUlt < pAnt && dias <= 7 && duro >= HORAS_MINIMAS && pct >= 5 && pAnt - pUlt >= 1 && (!bajada || pct > bajada.pct))
      bajada = { tipo, antes: pAnt, ahora: pUlt, pct, fecha: tUlt }
  }
  j.precios.minimos = minimos
  if (bajada) j.precios.bajada = bajada
  else delete j.precios.bajada
}
writeFileSync(RUTA_HISTORIAL, JSON.stringify(historial) + '\n')

writeFileSync(RUTA_JSON, JSON.stringify(juegosTodos, null, 2) + '\n')
// Hora de la última consulta completa (la web la muestra en la cabecera)
if (!SOLO_ID && !SOLO_FUENTES) writeFileSync(join(raiz, 'src/data/meta.json'), JSON.stringify({ comprobado: new Date().toISOString() }, null, 2) + '\n')
// En una consulta parcial (--solo/--id) se conserva el estado de las tiendas no consultadas
for (const [t, e] of Object.entries(estadoPrevio)) if (!estadoTiendas[t]) estadoTiendas[t] = { ...e, nota: (e.nota ?? '') + (e.fecha ? ` (consulta del ${e.fecha})` : '') }
// Recuento real de ofertas guardadas por tienda
for (const e of Object.values(estadoTiendas)) e.ofertas = 0
for (const j of juegosTodos) {
  for (const o of j.precios?.ofertas ?? []) { const t = estadoTiendas[o.tienda.replace(' (seminuevo)', '').split(' · ')[0]]; if (t) t.ofertas++ }
  if (j.precios?.digital && estadoTiendas['eShop Nintendo']) estadoTiendas['eShop Nintendo'].ofertas++
}
writeFileSync(RUTA_ESTADO, JSON.stringify(Object.fromEntries(Object.entries(estadoTiendas).map(([t, e]) => [t, { ...e, nota: e.nota?.replace(/ \(consulta del [^)]*\)$/, ''), fecha: e.fecha ?? HOY }])), null, 2))

// ---------------------------------------------------------------------------------------------
// PRECIOS.md
const eur = v => v.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €'
const con = c => juegosTodos.filter(c).length
const md = []
md.push('# Precios del catálogo', '')
md.push(`Última consulta: ${HOY}. Generado por \`npm run prices\` (scripts/update-prices.js). Los precios cambian a menudo: compruébalos en la tienda.`, '')
md.push(`- Con precio nuevo: **${con(j => j.precios?.nuevo)}** de ${juegosTodos.length}`)
md.push(`- Con precio usado: **${con(j => j.precios?.usado)}**`)
md.push(`- Con precio digital (eShop): **${con(j => j.precios?.digital)}**`)
md.push(`- Sin ningún precio: **${con(j => !j.precios?.nuevo && !j.precios?.usado && !j.precios?.digital)}**`, '')
md.push('⭐ = precio elegido como mejor en su categoría. ⚠️ = precio sin verificar (añadido a mano), no actualizado en la última consulta (la tienda falló) o de una fecha anterior.')
md.push('En el usado de Wallapop y eBay el precio es la **mediana** de los anuncios razonables; el enlace lleva al anuncio más cercano a esa mediana.', '')
md.push('## Estado de las tiendas', '')
md.push('| Tienda | Estado | Notas | Ofertas guardadas |', '|---|---|---|---|')
for (const [t, e] of Object.entries(estadoTiendas)) md.push(`| ${t} | ${e.estado} | ${(e.nota ?? '').replace(/\|/g, '/')} | ${e.ofertas ?? 0} |`)
md.push('')
md.push('## Enlaces por juego', '')
for (const j of [...juegosTodos].sort((a, b) => a.titulo.localeCompare(b.titulo, 'es'))) {
  const p = j.precios
  md.push(`### ${j.titulo}`)
  const lineas = []
  const marca = (o, elegido) => `${elegido ? '⭐ ' : ''}${o.desactualizado || o.sinVerificar || (o.consultado && o.consultado < HOY) ? '⚠️ ' : ''}`
  for (const o of p?.ofertas ?? []) {
    const elegido = (o.tipo === 'nuevo' && p.nuevo?.url === o.url) || (o.tipo === 'usado' && p.usado?.url === o.url)
    lineas.push(`- ${marca(o, elegido)}${o.tipo === 'nuevo' ? 'Nuevo' : 'Usado'} — ${o.tienda} — ${eur(o.precio)} — ${o.url}${o.nota ? ` (${o.nota})` : ''}`)
  }
  if (p?.digitalOferta) {
    const o = p.digitalOferta
    lineas.push(`- ${marca(o, true)}Digital — eShop — ${eur(o.precio)} — ${o.url}${o.precioMejora ? ` (pack de mejora: ${eur(o.precioMejora)})` : ''}`)
  }
  md.push(...(lineas.length ? lineas : ['- Sin precios encontrados']), '')
}
writeFileSync(RUTA_MD, md.join('\n'))

console.log(`\nNuevo: ${con(j => j.precios?.nuevo)} · Usado: ${con(j => j.precios?.usado)} · Digital: ${con(j => j.precios?.digital)} · Sin precio: ${con(j => !j.precios?.nuevo && !j.precios?.usado && !j.precios?.digital)}`)
console.log('PRECIOS.md regenerado.')
