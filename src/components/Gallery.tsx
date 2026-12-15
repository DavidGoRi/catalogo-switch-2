import { useCallback, useRef, useState } from 'react'
import { motion } from 'motion/react'
import { Lightbox } from './Lightbox'
import { SmartImage } from './SmartImage'

interface Props {
  capturas: string[]
  titulo: string
}

/** Carrusel de capturas (scroll-snap) que abre un lightbox al pulsar. */
export function Gallery({ capturas, titulo }: Props) {
  const pista = useRef<HTMLUListElement>(null)
  const [abierta, setAbierta] = useState<number | null>(null)
  const [actual, setActual] = useState(0)

  const desplazar = (dir: 1 | -1) => {
    const el = pista.current
    if (!el) return
    el.scrollBy({ left: dir * el.clientWidth * 0.85, behavior: 'smooth' })
  }
  const alDesplazar = () => {
    const el = pista.current
    if (!el) return
    const ancho = el.firstElementChild?.clientWidth ?? 1
    setActual(Math.round(el.scrollLeft / (ancho + 12)))
  }
  const cerrar = useCallback(() => setAbierta(null), [])

  if (!capturas.length) {
    return (
      <div className="flex aspect-video w-full flex-col items-center justify-center gap-2 rounded-3xl border border-dashed border-zinc-300 bg-white/40 text-center dark:border-zinc-700 dark:bg-zinc-900/40">
        <svg aria-hidden width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-zinc-400"><rect x="3" y="5" width="18" height="14" rx="2" /><circle cx="9" cy="10" r="2" /><path d="m21 16-5-5-9 8" /></svg>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">Todavía no hay capturas de este juego.</p>
      </div>
    )
  }

  const flecha =
    'absolute top-1/2 z-10 hidden h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-white/85 text-zinc-900 shadow-lg backdrop-blur transition-[opacity,transform] hover:scale-105 active:scale-95 sm:grid dark:bg-zinc-900/85 dark:text-white'

  return (
    <div className="relative">
      <ul
        ref={pista}
        onScroll={alDesplazar}
        aria-label={`Capturas de ${titulo}`}
        className="sin-barra flex snap-x snap-mandatory gap-3 overflow-x-auto rounded-3xl"
      >
        {capturas.map((src, i) => (
          <motion.li
            key={src}
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1], delay: 0.25 + i * 0.08 }}
            className="w-[88%] shrink-0 snap-start sm:w-[85%]"
          >
            <button
              type="button"
              onClick={() => setAbierta(i)}
              aria-label={`Ampliar captura ${i + 1} de ${capturas.length}`}
              className="group block w-full overflow-hidden rounded-3xl"
            >
              <SmartImage
                src={src}
                alt={`Captura ${i + 1} de ${titulo}`}
                titulo={titulo}
                prioridad={i === 0}
                className="aspect-video w-full rounded-3xl"
                imgClassName="transition-transform duration-500 group-hover:scale-[1.03]"
              />
            </button>
          </motion.li>
        ))}
      </ul>
      {capturas.length > 1 && (
        <>
          <button type="button" aria-label="Capturas anteriores" onClick={() => desplazar(-1)} className={`${flecha} left-3 ${actual === 0 ? 'pointer-events-none opacity-0' : ''}`}>
            <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="m15 18-6-6 6-6" /></svg>
          </button>
          <button type="button" aria-label="Capturas siguientes" onClick={() => desplazar(1)} className={`${flecha} right-3 ${actual >= capturas.length - 1 ? 'pointer-events-none opacity-0' : ''}`}>
            <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="m9 18 6-6-6-6" /></svg>
          </button>
          <div aria-hidden className="mt-3 flex justify-center gap-1.5">
            {capturas.map((_, i) => (
              <span key={i} className="h-1.5 w-6 overflow-hidden rounded-full bg-zinc-300 dark:bg-zinc-700">
                <motion.span
                  className="block h-full w-full origin-left rounded-full bg-rojo"
                  animate={{ scaleX: i === actual ? 1 : 0 }}
                  transition={{ duration: 0.25 }}
                />
              </span>
            ))}
          </div>
        </>
      )}
      <Lightbox imagenes={capturas} indice={abierta} titulo={titulo} onCerrar={cerrar} onCambiar={setAbierta} />
    </div>
  )
}
