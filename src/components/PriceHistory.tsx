import { useEffect, useMemo, useRef, useState } from 'react'
import { formatoEuros, type Juego } from '../lib/games'

type Tipo = 'nuevo' | 'usado' | 'digital'
type Serie = [string, number][]
type Historial = Partial<Record<Tipo, Serie>>

const NOMBRE: Record<Tipo, string> = { nuevo: 'Nuevo', usado: 'Usado', digital: 'Digital' }
const fechaCorta = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short' })
const fechaLarga = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })
const soloFecha = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })

// El historial (un archivo aparte) solo se descarga al abrir una ficha
let cache: Promise<Record<string, Historial>> | null = null
const cargar = () => (cache ??= import('../data/historial.json').then(m => m.default as unknown as Record<string, Historial>))

const ALTO = 200
const M = { izq: 48, der: 16, arr: 16, aba: 28 }

/** Gráfica escalonada del mejor precio a lo largo del tiempo, con mínimo histórico y tabla. */
export function PriceHistory({ juego }: { juego: Juego }) {
  const [hist, setHist] = useState<Historial | null>(null)
  const [tipo, setTipo] = useState<Tipo>('nuevo')
  const [ancho, setAncho] = useState(640)
  const [hover, setHover] = useState<number | null>(null)
  const caja = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let vivo = true
    cargar().then(h => vivo && setHist(h[juego.id] ?? {}))
    return () => { vivo = false }
  }, [juego.id])

  useEffect(() => {
    const el = caja.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setAncho(Math.max(280, e.contentRect.width)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [hist])

  const tipos = (['nuevo', 'usado', 'digital'] as Tipo[]).filter(t => hist?.[t]?.length)
  const activo: Tipo = tipos.includes(tipo) ? tipo : tipos[0]
  const serie = useMemo(() => (hist && activo ? (hist[activo] ?? []).map(([t, p]) => ({ t: Date.parse(t), p })) : []), [hist, activo])

  if (!hist || !tipos.length) return null

  const ahora = Date.now()
  const t0 = serie[0].t
  const t1 = Math.max(ahora, t0 + 864e5)
  const precios = serie.map(s => s.p)
  const pMin = Math.min(...precios), pMax = Math.max(...precios)
  const pad = Math.max(2, (pMax - pMin) * 0.2)
  const y0 = Math.max(0, Math.floor((pMin - pad) / 5) * 5), y1 = Math.ceil((pMax + pad) / 5) * 5
  const w = ancho - M.izq - M.der, h = ALTO - M.arr - M.aba
  const x = (t: number) => M.izq + ((t - t0) / (t1 - t0)) * w
  const y = (p: number) => M.arr + (1 - (p - y0) / (y1 - y0)) * h

  // Línea escalonada: cada precio se mantiene hasta el siguiente cambio, y el último hasta ahora
  let d = `M${x(serie[0].t)},${y(serie[0].p)}`
  serie.forEach((s, i) => {
    if (i) d += `H${x(s.t)}V${y(s.p)}`
  })
  d += `H${x(t1)}`

  const ticksY = [y0, (y0 + y1) / 2, y1]
  const ticksX = [t0, t0 + (t1 - t0) / 2, t1]
  const minimo = juego.precios?.minimos?.[activo]
  const idxMin = serie.findIndex(s => s.p === pMin)
  const actual = serie.at(-1)!.p
  const enMinimo = serie.length > 1 && actual === pMin

  // Hover: el precio vigente en el instante bajo el cursor
  const vigente = (t: number) => {
    let i = 0
    while (i + 1 < serie.length && serie[i + 1].t <= t) i++
    return i
  }
  const mover = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const px = ((e.clientX - r.left) / r.width) * ancho
    if (px < M.izq || px > ancho - M.der) return setHover(null)
    setHover(t0 + ((px - M.izq) / w) * (t1 - t0))
  }
  const iHover = hover !== null ? vigente(hover) : null

  return (
    <section aria-labelledby="titulo-historial" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 id="titulo-historial" className="text-lg font-semibold">Historial de precios</h3>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            {serie.length > 1 && minimo ? (
              <>
                Mínimo histórico: <strong className="text-zinc-900 dark:text-white">{formatoEuros(minimo.precio)}</strong> ({soloFecha.format(new Date(minimo.fecha))})
                {enMinimo && <span className="ml-2 rounded-full bg-emerald-600 px-2 py-0.5 text-[11px] font-semibold text-white">Ahora en su mínimo</span>}
                {' · '}datos desde el {soloFecha.format(new Date(t0))}
              </>
            ) : (
              <>Sin cambios de precio desde el {soloFecha.format(new Date(t0))}, cuando empezó el historial</>
            )}
          </p>
        </div>
        {tipos.length > 1 && (
          <div role="group" aria-label="Tipo de precio" className="inline-flex rounded-full border border-zinc-200 bg-white/60 p-1 dark:border-zinc-800 dark:bg-zinc-900/60">
            {tipos.map(t => (
              <button
                key={t}
                type="button"
                aria-pressed={t === activo}
                onClick={() => { setTipo(t); setHover(null) }}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${t === activo ? 'bg-rojo text-white' : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white'}`}
              >
                {NOMBRE[t]}
              </button>
            ))}
          </div>
        )}
      </div>

      <div ref={caja} className="relative rounded-3xl border border-zinc-200 bg-white/60 p-3 dark:border-zinc-800 dark:bg-zinc-900/50">
        <svg
          width="100%"
          viewBox={`0 0 ${ancho} ${ALTO}`}
          role="img"
          aria-label={`Precio ${NOMBRE[activo].toLowerCase()} desde el ${soloFecha.format(new Date(t0))}: mínimo ${formatoEuros(pMin)}, máximo ${formatoEuros(pMax)}, ahora ${formatoEuros(actual)}`}
          onPointerMove={mover}
          onPointerLeave={() => setHover(null)}
          className="block touch-none overflow-visible"
        >
          {ticksY.map(v => (
            <g key={v}>
              <line x1={M.izq} x2={ancho - M.der} y1={y(v)} y2={y(v)} className="stroke-zinc-200 dark:stroke-zinc-800" strokeWidth={1} />
              <text x={M.izq - 8} y={y(v)} dy="0.32em" textAnchor="end" className="fill-zinc-500 text-[11px] tabular-nums dark:fill-zinc-400">
                {Math.round(v)} €
              </text>
            </g>
          ))}
          {ticksX.map((t, i) => (
            <text key={t} x={x(t)} y={ALTO - 6} textAnchor={i === 0 ? 'start' : i === 2 ? 'end' : 'middle'} className="fill-zinc-500 text-[11px] dark:fill-zinc-400">
              {i === 2 ? 'Ahora' : fechaCorta.format(new Date(t))}
            </text>
          ))}
          <path d={d} fill="none" strokeWidth={2} strokeLinejoin="round" className="stroke-rojo dark:stroke-rojo-claro" />
          {serie.map(s => (
            <circle key={s.t} cx={x(s.t)} cy={y(s.p)} r={4} strokeWidth={2} className="fill-rojo stroke-white dark:fill-rojo-claro dark:stroke-zinc-900">
              <title>{`${formatoEuros(s.p)} desde el ${fechaLarga.format(new Date(s.t))}`}</title>
            </circle>
          ))}
          {serie.length > 1 && idxMin >= 0 && (
            <text x={x(serie[idxMin].t)} y={y(pMin) + 18} textAnchor="middle" className="fill-zinc-700 text-[11px] font-semibold dark:fill-zinc-200">
              Mín. {formatoEuros(pMin)}
            </text>
          )}
          {hover !== null && iHover !== null && (
            <g pointerEvents="none">
              <line x1={x(hover)} x2={x(hover)} y1={M.arr} y2={ALTO - M.aba} className="stroke-zinc-400 dark:stroke-zinc-500" strokeWidth={1} />
              <circle cx={x(hover)} cy={y(serie[iHover].p)} r={5} strokeWidth={2} className="fill-rojo stroke-white dark:fill-rojo-claro dark:stroke-zinc-900" />
            </g>
          )}
        </svg>
        {hover !== null && iHover !== null && (
          <div
            className="pointer-events-none absolute top-2 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs shadow-lg dark:border-zinc-700 dark:bg-zinc-900"
            style={{ left: `clamp(8px, calc(${((x(hover) / ancho) * 100).toFixed(2)}% - 70px), calc(100% - 150px))` }}
          >
            <div className="font-semibold tabular-nums">{formatoEuros(serie[iHover].p)}</div>
            <div className="text-zinc-500 dark:text-zinc-400">{fechaCorta.format(new Date(hover))}</div>
          </div>
        )}
      </div>

      <details className="text-sm">
        <summary className="cursor-pointer text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white">Ver los cambios de precio en una tabla</summary>
        <table className="mt-3 w-full text-left">
          <thead className="text-xs uppercase text-zinc-500 dark:text-zinc-400">
            <tr><th className="py-1.5 font-medium">Desde</th><th className="py-1.5 text-right font-medium">Precio {NOMBRE[activo].toLowerCase()}</th></tr>
          </thead>
          <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
            {[...serie].reverse().map(s => (
              <tr key={s.t}><td className="py-1.5">{fechaLarga.format(new Date(s.t))}</td><td className="py-1.5 text-right tabular-nums">{formatoEuros(s.p)}</td></tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  )
}
