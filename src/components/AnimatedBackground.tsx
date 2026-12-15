import { motion, useReducedMotion } from 'motion/react'

/** Degradado sutil en movimiento: manchas desenfocadas que solo se trasladan (transform). */
export function AnimatedBackground() {
  const reducir = useReducedMotion()
  const manchas = [
    { c: 'bg-rojo/25 dark:bg-rojo/20', pos: 'left-[-10%] top-[-10%] h-[50vmax] w-[50vmax]', x: [0, 80, -40, 0], y: [0, 60, 120, 0], d: 26 },
    { c: 'bg-fuchsia-500/15 dark:bg-fuchsia-600/10', pos: 'right-[-15%] top-[20%] h-[45vmax] w-[45vmax]', x: [0, -90, 30, 0], y: [0, 80, -40, 0], d: 32 },
    { c: 'bg-sky-400/15 dark:bg-indigo-500/10', pos: 'bottom-[-20%] left-[25%] h-[40vmax] w-[40vmax]', x: [0, 60, -70, 0], y: [0, -70, -20, 0], d: 38 },
  ]
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      {manchas.map((m, i) => (
        <motion.div
          key={i}
          className={`absolute rounded-full blur-3xl will-change-transform ${m.c} ${m.pos}`}
          animate={reducir ? undefined : { x: m.x, y: m.y }}
          transition={{ duration: m.d, repeat: Infinity, ease: 'easeInOut' }}
        />
      ))}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,transparent_0%,rgb(250_250_250/0.6)_70%)] dark:bg-[radial-gradient(ellipse_at_top,transparent_0%,rgb(9_9_12/0.75)_70%)]" />
    </div>
  )
}
