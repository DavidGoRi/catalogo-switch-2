import { useEffect, useRef } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { SmartImage } from './SmartImage'

interface Props {
  imagenes: string[]
  indice: number | null
  titulo: string
  onCerrar: () => void
  onCambiar: (i: number) => void
}

/** Visor a pantalla completa: flechas, Esc, deslizar en móvil. */
export function Lightbox({ imagenes, indice, titulo, onCerrar, onCambiar }: Props) {
  const cerrarRef = useRef<HTMLButtonElement>(null)
  const abierto = indice !== null
  const total = imagenes.length

  useEffect(() => {
    if (!abierto) return
    const previo = document.activeElement as HTMLElement | null
    cerrarRef.current?.focus()
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); onCerrar() }
      if (e.key === 'ArrowRight') { e.stopPropagation(); onCambiar(((indice ?? 0) + 1) % total) }
      if (e.key === 'ArrowLeft') { e.stopPropagation(); onCambiar(((indice ?? 0) - 1 + total) % total) }
    }
    window.addEventListener('keydown', tecla, true)
    return () => {
      window.removeEventListener('keydown', tecla, true)
      previo?.focus()
    }
  }, [abierto, indice, total, onCerrar, onCambiar])

  const boton = 'grid h-12 w-12 place-items-center rounded-full bg-white/10 text-white backdrop-blur transition-colors hover:bg-white/20'

  return (
    <AnimatePresence>
      {indice !== null && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={`Captura ${indice + 1} de ${total} de ${titulo}`}
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/90 p-4 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onCerrar}
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={indice}
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.97 }}
              transition={{ duration: 0.22 }}
              drag={total > 1 ? 'x' : false}
              dragConstraints={{ left: 0, right: 0 }}
              dragElastic={0.6}
              onDragEnd={(_, info) => {
                if (info.offset.x < -80) onCambiar((indice + 1) % total)
                else if (info.offset.x > 80) onCambiar((indice - 1 + total) % total)
              }}
              onClick={e => e.stopPropagation()}
              className="w-full max-w-6xl"
            >
              <SmartImage
                src={imagenes[indice]}
                alt={`Captura ${indice + 1} de ${titulo}`}
                titulo={titulo}
                prioridad
                className="aspect-video w-full rounded-2xl bg-zinc-900"
                imgClassName="!object-contain"
              />
            </motion.div>
          </AnimatePresence>

          <button ref={cerrarRef} type="button" onClick={onCerrar} aria-label="Cerrar visor" className={`${boton} absolute right-4 top-4`}>
            <svg aria-hidden width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
          </button>
          {total > 1 && (
            <>
              <button type="button" aria-label="Captura anterior" onClick={e => { e.stopPropagation(); onCambiar((indice - 1 + total) % total) }} className={`${boton} absolute left-4 top-1/2 -translate-y-1/2`}>
                <svg aria-hidden width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="m15 18-6-6 6-6" /></svg>
              </button>
              <button type="button" aria-label="Captura siguiente" onClick={e => { e.stopPropagation(); onCambiar((indice + 1) % total) }} className={`${boton} absolute right-4 top-1/2 -translate-y-1/2`}>
                <svg aria-hidden width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="m9 18 6-6-6-6" /></svg>
              </button>
              <p className="absolute bottom-5 left-1/2 -translate-x-1/2 rounded-full bg-white/10 px-3 py-1 text-sm tabular-nums text-white/90" aria-live="polite">
                {indice + 1} / {total}
              </p>
            </>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  )
}
