import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'

interface Props {
  valor: string
  onCambio: (v: string) => void
}

/** Buscador en tiempo real. Atajo: tecla "/" para enfocarlo. */
export function SearchBar({ valor, onCambio }: Props) {
  const ref = useRef<HTMLInputElement>(null)
  const [foco, setFoco] = useState(false)

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (e.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName)) {
        e.preventDefault()
        ref.current?.focus()
      }
    }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [])

  return (
    <motion.div
      animate={{ scale: foco ? 1.01 : 1 }}
      transition={{ type: 'spring', stiffness: 400, damping: 30 }}
      className="relative"
    >
      <label htmlFor="buscador" className="sr-only">
        Buscar juego por nombre
      </label>
      <svg
        aria-hidden
        className={`pointer-events-none absolute left-4 top-1/2 z-10 h-5 w-5 -translate-y-1/2 transition-colors ${
          foco ? 'texto-acento' : 'text-zinc-400'
        }`}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      >
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
      </svg>
      <input
        id="buscador"
        ref={ref}
        type="search"
        value={valor}
        onChange={e => onCambio(e.target.value)}
        onFocus={() => setFoco(true)}
        onBlur={() => setFoco(false)}
        onKeyDown={e => e.key === 'Escape' && onCambio('')}
        placeholder="Buscar por nombre…"
        autoComplete="off"
        className="h-14 w-full rounded-2xl border border-zinc-200 bg-white/80 pl-12 pr-24 text-base shadow-sm outline-none backdrop-blur transition-[border-color,box-shadow] placeholder:text-zinc-500 focus:border-rojo/60 focus:shadow-[0_0_0_4px_rgb(230_0_18/0.15)] dark:border-zinc-800 dark:bg-zinc-900/70 [&::-webkit-search-cancel-button]:hidden"
      />
      <div className="absolute right-3 top-1/2 z-10 flex -translate-y-1/2 items-center gap-2">
        <AnimatePresence>
          {valor && (
            <motion.button
              type="button"
              initial={{ opacity: 0, scale: 0.6 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.6 }}
              whileTap={{ scale: 0.85 }}
              onClick={() => {
                onCambio('')
                ref.current?.focus()
              }}
              aria-label="Borrar búsqueda"
              className="grid h-8 w-8 place-items-center rounded-full text-zinc-500 hover:bg-zinc-900/5 dark:hover:bg-white/10"
            >
              <svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            </motion.button>
          )}
        </AnimatePresence>
        <kbd className="hidden rounded-md border border-zinc-300 px-2 py-0.5 text-xs text-zinc-500 sm:block dark:border-zinc-700">/</kbd>
      </div>
    </motion.div>
  )
}
