import { Link, useLocation } from 'react-router-dom'
import { motion, useReducedMotion } from 'motion/react'
import { formatoEuros, tituloCorto, type Chollo } from '../lib/games'
import { SmartImage } from './SmartImage'

const MOTIVO: Record<Chollo['motivo'], string> = {
  bajada: 'Bajada reciente',
  eshop: 'Oferta eShop',
  minimo: 'Mínimo histórico',
}

/** Fila desplazable con los mejores chollos: bajadas recientes, ofertas de la eShop y mínimos históricos. */
export function Chollos({ lista }: { lista: Chollo[] }) {
  const { search } = useLocation()
  const reducir = useReducedMotion()
  if (!lista.length) return null
  return (
    <section aria-labelledby="chollos-titulo" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="chollos-titulo" className="text-xl font-bold tracking-tight">
          Chollos ahora <span className="text-base font-semibold text-zinc-500 dark:text-zinc-400">· {lista.length}</span>
        </h2>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">Bajadas de la última semana, ofertas de la eShop y juegos en su mínimo histórico</p>
      </div>
      <ul className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-3 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8" aria-label="Chollos, de mayor a menor descuento">
        {lista.map((c, i) => (
          <motion.li
            key={c.juego.id}
            initial={reducir ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: Math.min(i, 10) * 0.04 }}
            className="w-44 shrink-0 snap-start sm:w-52"
          >
            <Link
              to={{ pathname: `/juego/${c.juego.id}`, search }}
              className="group flex h-full flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white/80 shadow-sm transition hover:-translate-y-1 hover:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rojo dark:border-zinc-800 dark:bg-zinc-900/80"
              aria-label={`${tituloCorto(c.juego)}: ${formatoEuros(c.ahora)} ${c.tipo === 'digital' ? 'en digital' : 'nuevo'}, antes ${formatoEuros(c.antes)}, ${c.pct}% menos. ${MOTIVO[c.motivo]}.`}
            >
              <div className="relative">
                <SmartImage src={c.juego.portada} alt="" titulo={c.juego.titulo} compacto className="aspect-square" imgClassName="h-full w-full object-cover transition duration-300 group-hover:scale-105" />
                <span className="absolute left-2 top-2 rounded-full bg-emerald-600 px-2 py-0.5 text-xs font-bold text-white shadow">−{c.pct}%</span>
              </div>
              <div className="flex flex-1 flex-col gap-1 p-3">
                <span className="line-clamp-2 text-sm font-semibold leading-snug">{tituloCorto(c.juego)}</span>
                <span className="mt-auto flex items-baseline gap-1.5">
                  <strong className="tabular-nums">{formatoEuros(c.ahora)}</strong>
                  <s className="text-xs tabular-nums text-zinc-500 dark:text-zinc-400">{formatoEuros(c.antes)}</s>
                </span>
                <span className="text-xs text-zinc-500 dark:text-zinc-400">
                  {MOTIVO[c.motivo]} · {c.tipo === 'digital' ? 'digital' : 'nuevo'}
                </span>
              </div>
            </Link>
          </motion.li>
        ))}
      </ul>
    </section>
  )
}
