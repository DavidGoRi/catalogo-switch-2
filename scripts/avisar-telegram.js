#!/usr/bin/env node
/**
 * Opcional: publica en un canal o grupo de Telegram los chollos nuevos.
 *
 * Compara dist/feed.xml (recién compilado) con el feed.xml que está publicado ahora en la web:
 * avisa solo de las entradas que no estaban, así que no hace falta guardar ningún estado.
 * Si no puede leer el feed publicado (primera vez), no envía nada para no inundar el canal.
 *
 * Necesita dos secretos del repositorio (Settings → Secrets and variables → Actions):
 *   TELEGRAM_BOT_TOKEN  el token que da @BotFather al crear el bot
 *   TELEGRAM_CHAT_ID    el canal (@nombre_del_canal) o el id del grupo; el bot debe ser administrador
 * Sin ellos no hace nada. Máximo 10 mensajes por ejecución.
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const { TELEGRAM_BOT_TOKEN: token, TELEGRAM_CHAT_ID: chat } = process.env
if (!token || !chat) {
  console.log('Telegram: sin TELEGRAM_BOT_TOKEN o TELEGRAM_CHAT_ID; no se envía nada.')
  process.exit(0)
}
const SITIO = (process.env.SITE_URL ?? 'https://davidgori.github.io/catalogo-switch-2/').replace(/\/?$/, '/')
const raiz = join(dirname(fileURLToPath(import.meta.url)), '..')
const UA = 'CatalogoSwitch2/1.0 (proyecto personal; avisos de chollos)'

const desescapar = s => s.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
const entradas = xml => [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(([, it]) => ({
  guid: desescapar(it.match(/<guid[^>]*>([^<]*)<\/guid>/)?.[1] ?? ''),
  titulo: desescapar(it.match(/<title>([^<]*)<\/title>/)?.[1] ?? ''),
  texto: desescapar(it.match(/<description>([^<]*)<\/description>/)?.[1] ?? ''),
  url: desescapar(it.match(/<link>([^<]*)<\/link>/)?.[1] ?? ''),
}))

const nuevo = entradas(readFileSync(join(raiz, 'dist/feed.xml'), 'utf8'))
let publicado
try {
  const r = await fetch(SITIO + 'feed.xml', { headers: { 'User-Agent': UA }, cache: 'no-store' })
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  publicado = new Set(entradas(await r.text()).map(e => e.guid))
} catch (e) {
  console.log(`Telegram: no se pudo leer el feed publicado (${e.message}); esta vez no se avisa.`)
  process.exit(0)
}

const avisos = nuevo.filter(e => !publicado.has(e.guid)).slice(0, 10)
console.log(`Telegram: ${avisos.length} chollos nuevos.`)
for (const a of avisos) {
  const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chat, text: `🔻 ${a.titulo}\n${a.texto}\n${a.url}` }),
  })
  if (!r.ok) console.log(`  Error ${r.status} al enviar "${a.titulo}"`)
  await new Promise(res => setTimeout(res, 1100)) // Telegram limita a ~1 mensaje por segundo en un mismo chat
}
