import { AnimatePresence, motion } from 'motion/react'
import type { Juego } from '../lib/games'
import { GameCard } from './GameCard'

interface Props {
  juegos: Juego[]
  onLimpiar: () => void
}

/** Rejilla responsive con entrada escalonada y reordenación animada (layout animations). */
export function GameGrid({ juegos, onLimpiar }: Props) {
  if (!juegos.length) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col items-center gap-4 rounded-3xl border border-dashed border-zinc-300 px-6 py-20 text-center dark:border-zinc-700"
      >
        <p className="text-lg font-semibold">No hay juegos con esos filtros</p>
        <p className="max-w-sm text-sm text-zinc-500 dark:text-zinc-400">Prueba con otro nombre o quita algún género.</p>
        <motion.button
          type="button"
          whileHover={{ scale: 1.04 }}
          whileTap={{ scale: 0.95 }}
          onClick={onLimpiar}
          className="rounded-full bg-rojo px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-rojo/30"
        >
          Quitar todos los filtros
        </motion.button>
      </motion.div>
    )
  }

  return (
    <motion.ul layout className="grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4 xl:grid-cols-5">
      <AnimatePresence mode="popLayout" initial>
        {juegos.map((j, i) => (
          <motion.li
            key={j.id}
            layout="position"
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.15 } }}
            transition={{
              type: 'spring',
              stiffness: 320,
              damping: 30,
              delay: Math.min(i, 15) * 0.035,
              // La reordenación no espera al escalonado de entrada
              layout: { type: 'spring', stiffness: 350, damping: 34 },
            }}
          >
            <GameCard juego={j} prioridad={i < 10} />
          </motion.li>
        ))}
      </AnimatePresence>
    </motion.ul>
  )
}
