import { useEffect, useState } from 'react'
import { formatoEuros } from '../lib/games'

interface Props {
  min: number
  max: number
  /** null = sin límite en ese extremo. */
  desde: number | null
  hasta: number | null
  onCambio: (desde: number | null, hasta: number | null) => void
}

/** Deslizador doble de precio: dos <input type="range"> superpuestos, accesibles con teclado. */
export function RangeSlider({ min, max, desde, hasta, onCambio }: Props) {
  const [a, setA] = useState(desde ?? min)
  const [b, setB] = useState(hasta ?? max)

  // Sincroniza con la URL (p. ej. al pulsar "Quitar filtros")
  useEffect(() => setA(desde ?? min), [desde, min])
  useEffect(() => setB(hasta ?? max), [hasta, max])

  const confirmar = (na: number, nb: number) => onCambio(na <= min ? null : na, nb >= max ? null : nb)
  const pct = (v: number) => ((v - min) / (max - min || 1)) * 100
  const thumb =
    'pointer-events-none absolute inset-x-0 top-1/2 h-0 w-full -translate-y-1/2 appearance-none bg-transparent focus-visible:outline-none ' +
    '[&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:h-5 [&::-webkit-slider-thumb]:w-5 [&::-webkit-slider-thumb]:cursor-grab [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-white [&::-webkit-slider-thumb]:bg-rojo [&::-webkit-slider-thumb]:shadow-md [&::-webkit-slider-thumb]:transition-transform [&::-webkit-slider-thumb]:hover:scale-110 ' +
    '[&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:h-5 [&::-moz-range-thumb]:w-5 [&::-moz-range-thumb]:cursor-grab [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-white [&::-moz-range-thumb]:bg-rojo ' +
    'focus-visible:[&::-webkit-slider-thumb]:ring-4 focus-visible:[&::-webkit-slider-thumb]:ring-rojo/40 focus-visible:[&::-moz-range-thumb]:ring-4 focus-visible:[&::-moz-range-thumb]:ring-rojo/40'

  return (
    <div className="min-w-56 flex-1 sm:max-w-xs">
      <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
        <span className="text-zinc-500 dark:text-zinc-400" id="titulo-precio">Precio</span>
        <span className="font-medium tabular-nums" aria-live="polite">
          {formatoEuros(a)} – {formatoEuros(b)}{b >= max ? '+' : ''}
        </span>
      </div>
      <div className="relative h-6">
        <div className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-zinc-200 dark:bg-zinc-800" />
        <div
          className="absolute top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-rojo"
          style={{ left: `${pct(a)}%`, right: `${100 - pct(b)}%` }}
        />
        <input
          type="range"
          min={min}
          max={max}
          step={1}
          value={a}
          aria-label="Precio mínimo"
          aria-valuetext={formatoEuros(a)}
          onChange={e => setA(Math.min(Number(e.target.value), b - 1))}
          onPointerUp={() => confirmar(a, b)}
          onKeyUp={() => confirmar(a, b)}
          onBlur={() => confirmar(a, b)}
          className={`${thumb} ${a > max - 5 ? 'z-20' : 'z-10'}`}
        />
        <input
          type="range"
          min={min}
          max={max}
          step={1}
          value={b}
          aria-label="Precio máximo"
          aria-valuetext={formatoEuros(b)}
          onChange={e => setB(Math.max(Number(e.target.value), a + 1))}
          onPointerUp={() => confirmar(a, b)}
          onKeyUp={() => confirmar(a, b)}
          onBlur={() => confirmar(a, b)}
          className={`${thumb} z-10`}
        />
      </div>
    </div>
  )
}
