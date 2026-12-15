#!/usr/bin/env node
/**
 * Añade (o actualiza) un precio puesto a mano en src/data/precios-manuales.json.
 * Sirve para tiendas que no se pueden consultar automáticamente, como Amazon.
 *
 * Uso:
 *   npm run manual -- <url> <precio> [id-del-juego] [--usado] [--sin-verificar] [--nota "texto"]
 *   npm run manual -- --lista          # muestra los precios manuales y cuántos días les quedan
 *   npm run manual -- --quitar <id>    # borra los de ese juego
 *
 * Si no se da el id, se deduce del título que lleva la URL (p. ej. amazon.es/Assassins-Creed-Shadows-Switch/dp/…).
 * La URL debe ser la de la ficha que has visitado: no se inventan ni se reconstruyen enlaces.
 * Cada precio caduca a los 30 días (update-prices.js deja de usarlo).
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..')
const RUTA = join(raiz, 'src/data/precios-manuales.json')
const juegos = JSON.parse(readFileSync(join(raiz, 'src/data/games.json'), 'utf8'))
const manuales = existsSync(RUTA) ? JSON.parse(readFileSync(RUTA, 'utf8')) : []
const guardar = () => writeFileSync(RUTA, JSON.stringify(manuales, null, 2) + '\n')
const hoy = new Date().toISOString().slice(0, 10)
const dias = f => Math.floor((Date.parse(hoy) - Date.parse(f)) / 864e5)

const args = process.argv.slice(2)
const opcion = n => { const i = args.indexOf(n); if (i < 0) return undefined; const v = args[i + 1]; args.splice(i, 2); return v }
const bandera = n => { const i = args.indexOf(n); if (i < 0) return false; args.splice(i, 1); return true }
const salir = m => { console.error(m); process.exit(1) }

if (bandera('--lista')) {
  if (!manuales.length) console.log('No hay precios manuales.')
  for (const m of manuales) console.log(`${m.juego.padEnd(45)} ${m.tienda} ${m.tipo} ${m.precio} € · ${m.fecha} (${30 - dias(m.fecha)} días)`)
  process.exit(0)
}
const quitar = opcion('--quitar')
if (quitar) {
  const antes = manuales.length
  for (let i = manuales.length - 1; i >= 0; i--) if (manuales[i].juego === quitar) manuales.splice(i, 1)
  guardar(); console.log(`Quitados ${antes - manuales.length} precios de ${quitar}.`); process.exit(0)
}

const nota = opcion('--nota')
const usado = bandera('--usado')
const sinVerificar = bandera('--sin-verificar')
const [url, precioTxt, idDado] = args
if (!url || !precioTxt) salir('Uso: npm run manual -- <url> <precio> [id-del-juego] [--usado] [--sin-verificar] [--nota "texto"]')

let u
try { u = new URL(url) } catch { salir(`URL no válida: ${url}`) }
const precio = Number(String(precioTxt).replace(',', '.').replace(/[€\s]/g, ''))
if (!(precio > 0 && precio < 500)) salir(`Precio no válido: ${precioTxt}`)

const host = u.hostname.replace(/^www\./, '')
const TIENDAS = { 'amazon.es': 'Amazon.es', 'carrefour.es': 'Carrefour', 'fnac.es': 'Fnac', 'pccomponentes.com': 'PcComponentes', 'worten.es': 'Worten', 'toysrus.es': 'Toys R Us', 'eci.es': 'El Corte Inglés', 'elcorteingles.es': 'El Corte Inglés' }
const tienda = TIENDAS[host] ?? host

// En Amazon basta con /dp/<ASIN>: se quita el rastreo (ref, sr, tag…), pero el enlace sigue siendo el visitado
let limpia = url
const asin = u.pathname.match(/\/(?:dp|gp\/product)\/([A-Z0-9]{10})/)
if (host === 'amazon.es' && asin) limpia = `https://www.amazon.es${u.pathname.slice(0, u.pathname.indexOf(asin[1]) + 10)}`

const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/['’™®]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()
let juego
if (idDado) {
  juego = juegos.find(j => j.id === idDado) ?? salir(`No existe el juego "${idDado}".`)
} else {
  const texto = norm(decodeURIComponent(u.pathname))
  const puntuar = j => {
    const p = norm(j.titulo.replace(/[–-]\s*Nintendo Switch.*$/i, '')).split(' ').filter(w => w.length > 1)
    return p.length ? p.filter(w => texto.includes(w)).length / p.length : 0
  }
  const lista = juegos.map(j => [puntuar(j), j]).filter(([s]) => s >= 0.8).sort((a, b) => b[0] - a[0] || b[1].titulo.length - a[1].titulo.length)
  if (!lista.length) salir('No sé de qué juego es la URL: añade el id como tercer argumento.')
  if (lista.length > 1 && lista[0][0] === lista[1][0]) salir('Varios juegos encajan: ' + lista.slice(0, 5).map(([, j]) => j.id).join(', ') + '. Indica el id.')
  juego = lista[0][1]
}

const tipo = usado ? 'usado' : 'nuevo'
const entrada = {
  juego: juego.id, tienda, tipo, precio, url: limpia, fecha: hoy,
  nota: nota ?? (usado ? 'segunda mano, comprobado a mano' : 'edición física estándar, comprobada a mano'),
  verificado: !sinVerificar,
}
const i = manuales.findIndex(m => m.juego === juego.id && m.tienda === tienda && m.tipo === tipo)
if (i >= 0) manuales[i] = entrada; else manuales.push(entrada)
guardar()
console.log(`${i >= 0 ? 'Actualizado' : 'Añadido'}: ${juego.titulo} · ${tienda} · ${tipo} · ${precio} € (caduca en 30 días)\n${limpia}`)
console.log('Para verlo en la web: npm run prices -- --id ' + juego.id + '  (o espera a la próxima actualización horaria)')
