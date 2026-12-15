import { useEffect, useState } from 'react'
import meta from '../data/meta.json'

/**
 * Hora de la última comprobación de precios. En GitHub Pages llega de la última ejecución
 * correcta del workflow (VITE_PRECIOS_COMPROBADOS); si no, la que guardó el script en meta.json.
 */
const candidatas = [import.meta.env.VITE_PRECIOS_COMPROBADOS, meta.comprobado].filter(Boolean).map(t => new Date(t as string))
// Se ignoran horas futuras (reloj mal puesto)
const comprobado = candidatas.filter(d => !Number.isNaN(d.getTime()) && d.getTime() < Date.now() + 5 * 60000).sort((a, b) => b.getTime() - a.getTime())[0] ?? null

const relativo = new Intl.RelativeTimeFormat('es', { numeric: 'auto' })
function hace(d: Date, ahora: number) {
  const min = Math.round((d.getTime() - ahora) / 60000)
  if (min > -1) return 'ahora mismo'
  if (min > -60) return relativo.format(min, 'minute')
  const h = Math.round(min / 60)
  if (h > -24) return relativo.format(h, 'hour')
  return relativo.format(Math.round(h / 24), 'day')
}

export function UltimaActualizacion() {
  const [ahora, setAhora] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setAhora(Date.now()), 60000)
    return () => clearInterval(t)
  }, [])
  if (!comprobado) return null
  const viejo = ahora - comprobado.getTime() > 3 * 3600e3
  const exacto = comprobado.toLocaleString('es-ES', { dateStyle: 'long', timeStyle: 'short' })
  return (
    <p className="inline-flex flex-wrap items-center gap-2 text-sm text-zinc-500 dark:text-zinc-400">
      <span aria-hidden className={`h-2 w-2 rounded-full ${viejo ? 'bg-amber-400' : 'bg-emerald-500 animate-pulse'}`} />
      <span>
        Precios comprobados <time dateTime={comprobado.toISOString()} title={exacto}>{hace(comprobado, ahora)}</time>
        <span className="hidden sm:inline"> · {exacto}</span> · se actualizan cada hora
      </span>
      <a
        href={`${import.meta.env.BASE_URL}feed.xml`}
        className="inline-flex items-center gap-1 rounded-full border border-zinc-300 px-2 py-0.5 text-xs font-medium text-zinc-600 transition hover:border-rojo hover:text-rojo focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rojo dark:border-zinc-700 dark:text-zinc-300"
        title="Feed RSS con las bajadas, ofertas y mínimos históricos"
      >
        <svg aria-hidden viewBox="0 0 16 16" className="h-3 w-3 fill-current"><circle cx="3" cy="13" r="2" /><path d="M1 7a8 8 0 0 1 8 8H7a6 6 0 0 0-6-6zm0-5a13 13 0 0 1 13 13h-2A11 11 0 0 0 1 4z" /></svg>
        Avisos de chollos (RSS)
      </a>
    </p>
  )
}
