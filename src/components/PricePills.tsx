import { formatoEuros, type Juego } from '../lib/games'

/** Dos píldoras en la tarjeta: "Nuevo desde …" y "Usado desde …". */
export function PricePills({ juego }: { juego: Juego }) {
  const p = juego.precios
  const proximamente = juego.estado === 'Próximamente'
  const vacio = proximamente ? 'Próximamente' : 'Sin datos'
  const pildora = 'inline-flex items-baseline gap-1 rounded-full px-2.5 py-1 text-xs'
  return (
    <div className="flex flex-wrap gap-1.5">
      <span className={`${pildora} ${p?.nuevo ? 'bg-rojo/10 text-rojo-oscuro dark:bg-rojo/15 dark:text-rojo-claro' : 'bg-zinc-100 text-zinc-500 dark:bg-white/5 dark:text-zinc-400'}`}>
        Nuevo{' '}
        {p?.nuevo ? <>desde <strong className="font-semibold tabular-nums">{formatoEuros(p.nuevo.minimo)}</strong></> : <span>· {vacio}</span>}
      </span>
      <span className={`${pildora} ${p?.usado ? 'bg-zinc-900/5 text-zinc-800 dark:bg-white/10 dark:text-zinc-100' : 'bg-zinc-100 text-zinc-500 dark:bg-white/5 dark:text-zinc-400'}`}>
        Usado{' '}
        {p?.usado ? <>desde <strong className="font-semibold tabular-nums">{formatoEuros(p.usado.minimo)}</strong></> : <span>· {vacio}</span>}
      </span>
      {p?.bajada && (
        <span className={`${pildora} bg-emerald-600 font-semibold text-white`} title={`${p.bajada.tipo === 'nuevo' ? 'Nuevo' : 'Digital'}: antes ${formatoEuros(p.bajada.antes)}, ahora ${formatoEuros(p.bajada.ahora)}`}>
          <span aria-hidden>▼</span> Bajada −{p.bajada.pct}%
        </span>
      )}
    </div>
  )
}
