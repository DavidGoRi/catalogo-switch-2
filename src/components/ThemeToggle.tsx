import { AnimatePresence, motion } from 'motion/react'
import type { Tema } from '../hooks/useTema'

export function ThemeToggle({ tema, alternar }: { tema: Tema; alternar: () => void }) {
  const oscuro = tema === 'oscuro'
  return (
    <motion.button
      type="button"
      onClick={alternar}
      whileTap={{ scale: 0.9 }}
      whileHover={{ scale: 1.06 }}
      aria-label={oscuro ? 'Activar modo claro' : 'Activar modo oscuro'}
      title={oscuro ? 'Modo claro' : 'Modo oscuro'}
      className="relative grid h-10 w-10 place-items-center overflow-hidden rounded-full border border-zinc-300 bg-white/70 text-zinc-700 backdrop-blur dark:border-zinc-700 dark:bg-zinc-900/70 dark:text-zinc-200"
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.svg
          key={tema}
          initial={{ rotate: -90, opacity: 0, scale: 0.5 }}
          animate={{ rotate: 0, opacity: 1, scale: 1 }}
          exit={{ rotate: 90, opacity: 0, scale: 0.5 }}
          transition={{ duration: 0.22 }}
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
        >
          {oscuro ? (
            <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
          ) : (
            <>
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
            </>
          )}
        </motion.svg>
      </AnimatePresence>
    </motion.button>
  )
}
