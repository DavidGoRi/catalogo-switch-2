import { useId } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { limitesPrecio, type FiltroEstado, type FiltroFormato, type FiltroTipo, type Filtros as TFiltros, type Orden } from '../lib/games'
import { RangeSlider } from './RangeSlider'

interface Opcion<T extends string> {
  valor: T
  texto: string
}

/** Control segmentado con indicador deslizante (layoutId → solo transform). */
function Segmentado<T extends string>({
  etiqueta,
  opciones,
  valor,
  onCambio,
}: {
  etiqueta: string
  opciones: Opcion<T>[]
  valor: T
  onCambio: (v: T) => void
}) {
  const id = useId()
  return (
    <div role="radiogroup" aria-label={etiqueta} className="flex rounded-full border border-zinc-200 bg-white/70 p-1 backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/60">
      {opciones.map(o => {
        const activo = o.valor === valor
        return (
          <button
            key={o.valor}
            type="button"
            role="radio"
            aria-checked={activo}
            onClick={() => onCambio(o.valor)}
            onKeyDown={e => {
              const i = opciones.findIndex(x => x.valor === valor)
              if (e.key === 'ArrowRight') onCambio(opciones[(i + 1) % opciones.length].valor)
              if (e.key === 'ArrowLeft') onCambio(opciones[(i - 1 + opciones.length) % opciones.length].valor)
            }}
            tabIndex={activo ? 0 : -1}
            className={`relative whitespace-nowrap rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors sm:px-4 ${
              activo ? 'text-white' : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
            }`}
          >
            {activo && (
              <motion.span
                layoutId={`seg-${id}`}
                className="absolute inset-0 rounded-full bg-rojo shadow-md shadow-rojo/30"
                transition={{ type: 'spring', stiffness: 500, damping: 38 }}
              />
            )}
            <span className="relative">{o.texto}</span>
          </button>
        )
      })}
    </div>
  )
}

interface Props {
  filtros: TFiltros
  generos: string[]
  /** Cuántos juegos hay por género con el resto de filtros aplicados. */
  conteoGeneros: Record<string, number>
  onCambio: (c: Partial<TFiltros>) => void
  onLimpiar: () => void
  activos: number
}

export function Filters({ filtros, generos, conteoGeneros, onCambio, onLimpiar, activos }: Props) {
  const alternarGenero = (g: string) =>
    onCambio({
      generos: filtros.generos.includes(g) ? filtros.generos.filter(x => x !== g) : [...filtros.generos, g],
    })

  return (
    <section aria-label="Filtros" className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Segmentado<FiltroTipo>
          etiqueta="Tipo de juego"
          valor={filtros.tipo}
          onCambio={tipo => onCambio({ tipo })}
          opciones={[
            { valor: 'todos', texto: 'Todos' },
            { valor: 'exclusivos', texto: 'Exclusivos' },
            { valor: 'ediciones', texto: 'Switch 2 Edition' },
            { valor: 'multiplataforma', texto: 'Multiplataforma' },
          ]}
        />
        <Segmentado<FiltroEstado>
          etiqueta="Estado"
          valor={filtros.estado}
          onCambio={estado => onCambio({ estado })}
          opciones={[
            { valor: 'todos', texto: 'Todos' },
            { valor: 'disponible', texto: 'Disponible' },
            { valor: 'proximamente', texto: 'Próximamente' },
          ]}
        />
        <Segmentado<FiltroFormato>
          etiqueta="Formato"
          valor={filtros.formato}
          onCambio={formato => onCambio({ formato })}
          opciones={[
            { valor: 'todos', texto: 'Todos' },
            { valor: 'fisico', texto: 'Físico' },
            { valor: 'digital', texto: 'Sin edición física' },
          ]}
        />
        <RangeSlider
          min={limitesPrecio.min}
          max={limitesPrecio.max}
          desde={filtros.pmin}
          hasta={filtros.pmax}
          onCambio={(pmin, pmax) => onCambio({ pmin, pmax })}
        />
        <div className="ml-auto flex items-center gap-2">
          <label htmlFor="orden" className="text-sm text-zinc-500 dark:text-zinc-400">
            Ordenar por
          </label>
          <div className="relative">
            <select
              id="orden"
              value={filtros.orden}
              onChange={e => onCambio({ orden: e.target.value as Orden })}
              className="h-10 appearance-none rounded-full border border-zinc-200 bg-white/70 pl-4 pr-9 text-sm font-medium backdrop-blur transition-colors hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900/60 dark:hover:border-zinc-700"
            >
              <option value="fecha">Fecha de lanzamiento</option>
              <option value="alfabetico">Alfabético</option>
              <option value="genero">Género</option>
              <option value="precio-nuevo">Precio nuevo (más barato)</option>
              <option value="precio-usado">Precio usado (más barato)</option>
              <option value="bajada">Mayor bajada de precio</option>
            </select>
            <svg aria-hidden className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="m6 9 6 6 6-6" />
            </svg>
          </div>
        </div>
      </div>

      <div>
        <div className="mb-2 flex items-center gap-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400" id="titulo-generos">
            Géneros
          </h2>
          <AnimatePresence>
            {activos > 0 && (
              <motion.button
                type="button"
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -6 }}
                whileTap={{ scale: 0.94 }}
                onClick={onLimpiar}
                className="texto-acento text-xs font-semibold hover:underline"
              >
                Quitar filtros ({activos})
              </motion.button>
            )}
          </AnimatePresence>
        </div>
        <ul aria-labelledby="titulo-generos" className="sin-barra -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
          {generos.map(g => {
            const activo = filtros.generos.includes(g)
            const n = conteoGeneros[g] ?? 0
            const vacio = n === 0 && !activo
            return (
              <li key={g}>
                <motion.button
                  type="button"
                  aria-pressed={activo}
                  disabled={vacio}
                  onClick={() => alternarGenero(g)}
                  whileHover={vacio ? undefined : { y: -2 }}
                  whileTap={vacio ? undefined : { scale: 0.92 }}
                  transition={{ type: 'spring', stiffness: 500, damping: 25 }}
                  className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1.5 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                    activo
                      ? 'border-rojo bg-rojo text-white shadow-md shadow-rojo/25'
                      : 'border-zinc-200 bg-white/70 text-zinc-700 hover:border-zinc-400 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-300 dark:hover:border-zinc-600'
                  }`}
                >
                  <AnimatePresence initial={false}>
                    {activo && (
                      <motion.svg
                        aria-hidden
                        initial={{ scale: 0, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0, opacity: 0 }}
                        width="12"
                        height="12"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="3.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M20 6 9 17l-5-5" />
                      </motion.svg>
                    )}
                  </AnimatePresence>
                  {g}
                  <span className={`text-xs tabular-nums ${activo ? 'text-white/90' : 'text-zinc-500 dark:text-zinc-400'}`}>{n}</span>
                </motion.button>
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}
