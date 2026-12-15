import { useEffect, useRef } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { motion } from 'motion/react'
import { textoFecha, tituloCorto, type Juego } from '../lib/games'
import { EstadoBadge, GenreChip, MultiBadge, TypeBadge } from './Badges'
import { Gallery } from './Gallery'
import { PriceSection } from './PriceSection'
import { RevealTitle } from './RevealTitle'
import { SmartImage } from './SmartImage'

interface Props {
  juego: Juego
  /** Lista visible (filtrada y ordenada) para los botones anterior/siguiente. */
  lista: Juego[]
}

/** Ficha a pantalla completa con su propia URL (/juego/:id). */
export function GameDetail({ juego, lista }: Props) {
  const navigate = useNavigate()
  const { search } = useLocation()
  const panel = useRef<HTMLDivElement>(null)
  const cerrarRef = useRef<HTMLButtonElement>(null)

  // Si el juego no está en la lista filtrada (enlace directo), se navega por el catálogo completo
  const i = lista.findIndex(j => j.id === juego.id)
  const anterior = i > 0 ? lista[i - 1] : null
  const siguiente = i >= 0 && i < lista.length - 1 ? lista[i + 1] : null

  const cerrar = () => navigate({ pathname: '/', search }, { preventScrollReset: true })
  const ir = (j: Juego | null) => j && navigate({ pathname: `/juego/${j.id}`, search }, { replace: true, preventScrollReset: true })

  // Bloquea el scroll del fondo y devuelve el foco al cerrar
  useEffect(() => {
    const previo = document.activeElement as HTMLElement | null
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    cerrarRef.current?.focus({ preventScroll: true })
    return () => {
      document.body.style.overflow = overflow
      previo?.focus({ preventScroll: true })
    }
  }, [])

  // Al cambiar de juego, vuelve arriba
  useEffect(() => {
    panel.current?.scrollTo({ top: 0 })
  }, [juego.id])

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName)) return
      if (e.key === 'Escape') cerrar()
      if (e.key === 'ArrowLeft' && anterior) ir(anterior)
      if (e.key === 'ArrowRight' && siguiente) ir(siguiente)
    }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  })

  // Mantiene el foco dentro del diálogo (Tab / Mayús+Tab)
  const atraparFoco = (e: React.KeyboardEvent) => {
    if (e.key !== 'Tab' || !panel.current) return
    const enfocables = panel.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), [tabindex="0"]')
    const primero = enfocables[0]
    const ultimo = enfocables[enfocables.length - 1]
    if (e.shiftKey && document.activeElement === primero) { e.preventDefault(); ultimo.focus() }
    else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primero.focus() }
  }

  const botonNav =
    'group flex min-w-0 flex-1 items-center gap-3 rounded-2xl border border-zinc-200 bg-white/70 p-3 text-left transition-colors hover:border-rojo/50 dark:border-zinc-800 dark:bg-zinc-900/60 dark:hover:border-rojo/60'

  return (
    <>
      <motion.div
        aria-hidden
        className="fixed inset-0 z-40 bg-zinc-50/80 backdrop-blur-xl dark:bg-[#09090c]/85"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.25 }}
      />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-ficha"
        onKeyDown={atraparFoco}
        className="fixed inset-0 z-50 overflow-y-auto overscroll-contain"
      >
        <motion.header
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          className="sticky top-0 z-10 border-b border-zinc-200/60 bg-zinc-50/70 backdrop-blur-lg dark:border-white/5 dark:bg-[#09090c]/70"
        >
          <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-3 sm:px-6">
            <motion.button
              ref={cerrarRef}
              type="button"
              onClick={cerrar}
              whileTap={{ scale: 0.94 }}
              className="flex items-center gap-2 rounded-full px-3 py-2 text-sm font-semibold hover:bg-zinc-900/5 dark:hover:bg-white/10"
            >
              <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="m15 18-6-6 6-6" /></svg>
              Catálogo
            </motion.button>
            <span className="ml-auto text-sm tabular-nums text-zinc-500 dark:text-zinc-400">
              {i >= 0 && `${i + 1} de ${lista.length}`}
            </span>
            {[
              { j: anterior, etiqueta: 'Juego anterior', d: 'm15 18-6-6 6-6' },
              { j: siguiente, etiqueta: 'Juego siguiente', d: 'm9 18 6-6-6-6' },
            ].map(b => (
              <motion.button
                key={b.etiqueta}
                type="button"
                disabled={!b.j}
                onClick={() => ir(b.j)}
                whileTap={b.j ? { scale: 0.88 } : undefined}
                aria-label={b.j ? `${b.etiqueta}: ${b.j.titulo}` : b.etiqueta}
                title={b.j ? `${b.etiqueta} (flecha ${b.etiqueta.endsWith('anterior') ? 'izquierda' : 'derecha'})` : undefined}
                className="grid h-10 w-10 place-items-center rounded-full border border-zinc-200 transition-colors hover:border-rojo/60 disabled:opacity-30 dark:border-zinc-800"
              >
                <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d={b.d} /></svg>
              </motion.button>
            ))}
          </div>
        </motion.header>

        <article className="mx-auto max-w-6xl px-4 pb-16 pt-6 sm:px-6 sm:pt-10">
          <motion.div layoutId={`titulo-${juego.id}`} className="mb-6 sm:mb-8">
            <RevealTitle
              key={juego.id}
              id="titulo-ficha"
              texto={juego.titulo}
              className="text-balance text-3xl font-extrabold leading-[1.08] tracking-tight [perspective:600px] sm:text-5xl lg:text-6xl"
            />
          </motion.div>

          <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] md:gap-8">
            <motion.div layoutId={`portada-${juego.id}`} className="relative mx-auto w-full max-w-xs overflow-hidden rounded-3xl shadow-2xl shadow-black/20 md:max-w-none md:self-start">
              <SmartImage
                src={juego.portada}
                alt={`Carátula de ${juego.titulo}`}
                titulo={tituloCorto(juego)}
                prioridad
                className="aspect-[3/4] w-full"
              />
            </motion.div>
            <Gallery key={juego.id} capturas={juego.capturas} titulo={juego.titulo} />
          </div>

          <motion.div
            key={juego.id}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.3 }}
            className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]"
          >
            <div className="space-y-6">
              <div className="flex flex-wrap items-center gap-2">
                <TypeBadge tipo={juego.tipo} className="!text-xs" />
                <MultiBadge juego={juego} className="!text-xs" />
                <EstadoBadge estado={juego.estado} className="!text-xs" />
              </div>
              <p className="text-pretty text-lg leading-relaxed text-zinc-700 dark:text-zinc-300">{juego.descripcion}</p>
              <div>
                <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">Géneros</h2>
                <ul className="flex flex-wrap gap-2">
                  {juego.generos.map(g => (
                    <li key={g}>
                      <Link
                        to={{ pathname: '/', search: `?genero=${encodeURIComponent(g)}` }}
                        className="inline-block transition-transform hover:-translate-y-0.5"
                        title={`Ver todos los juegos de ${g}`}
                      >
                        <GenreChip genero={g} />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
              {juego.mejoras && juego.mejoras.length > 0 && (
                <section className="rounded-3xl border border-zinc-200 bg-white/60 p-5 dark:border-zinc-800 dark:bg-zinc-900/50">
                  <h2 className="mb-3 font-semibold">Qué añade la Nintendo Switch 2 Edition</h2>
                  <ul className="space-y-2">
                    {juego.mejoras.map(m => (
                      <li key={m} className="flex gap-3 text-zinc-700 dark:text-zinc-300">
                        <span aria-hidden className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-rojo" />
                        {m}
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>

            <dl className="h-fit divide-y divide-zinc-200 rounded-3xl border border-zinc-200 bg-white/60 px-5 dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900/50">
              {[
                ['Desarrollador', juego.desarrollador],
                ['Editor', juego.editor],
                ['Lanzamiento', textoFecha(juego)],
                ['Tipo', juego.tipo],
                ['Multiplataforma', juego.multiplataforma === undefined ? '' : juego.multiplataforma ? 'Sí' : 'No'],
                ['Estado', juego.estado],
              ].filter(([, v]) => v).map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4 py-3.5 text-sm">
                  <dt className="text-zinc-500 dark:text-zinc-400">{k}</dt>
                  <dd className="text-right font-medium">{v}</dd>
                </div>
              ))}
            </dl>
          </motion.div>

          <motion.div key={`precios-${juego.id}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.35 }} className="mt-12">
            <PriceSection juego={juego} />
          </motion.div>

          {(anterior || siguiente) && (
            <nav aria-label="Otros juegos" className="mt-14 flex flex-col gap-3 sm:flex-row">
              {anterior ? (
                <button type="button" onClick={() => ir(anterior)} className={botonNav}>
                  <span aria-hidden className="text-zinc-400 transition-transform group-hover:-translate-x-1">←</span>
                  <SmartImage src={anterior.portada} alt="" titulo={tituloCorto(anterior)} compacto className="h-16 w-12 shrink-0 rounded-lg" />
                  <span className="min-w-0">
                    <span className="block text-xs text-zinc-500 dark:text-zinc-400">Anterior</span>
                    <span className="block truncate font-semibold">{tituloCorto(anterior)}</span>
                  </span>
                </button>
              ) : <span className="hidden flex-1 sm:block" />}
              {siguiente && (
                <button type="button" onClick={() => ir(siguiente)} className={`${botonNav} sm:flex-row-reverse sm:text-right`}>
                  <span aria-hidden className="text-zinc-400 transition-transform group-hover:translate-x-1">→</span>
                  <SmartImage src={siguiente.portada} alt="" titulo={tituloCorto(siguiente)} compacto className="h-16 w-12 shrink-0 rounded-lg" />
                  <span className="min-w-0">
                    <span className="block text-xs text-zinc-500 dark:text-zinc-400">Siguiente</span>
                    <span className="block truncate font-semibold">{tituloCorto(siguiente)}</span>
                  </span>
                </button>
              )}
            </nav>
          )}
        </article>
      </div>
    </>
  )
}
