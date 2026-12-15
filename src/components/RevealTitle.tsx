import { motion, useReducedMotion } from 'motion/react'

/** Título que entra letra a letra (cada palabra se mantiene unida para no partirla al saltar de línea). */
export function RevealTitle({ texto, className = "", id }: { texto: string; className?: string; id?: string }) {
  const reducir = useReducedMotion()
  if (reducir) return <h1 id={id} className={className}>{texto}</h1>
  let n = 0
  const palabras = texto.split(' ')
  const paso = Math.min(0.025, 0.9 / texto.length)
  return (
    <h1 id={id} className={className} aria-label={texto}>
      {palabras.map((p, i) => (
        <span key={i} aria-hidden className="inline-block whitespace-nowrap">
          {[...p].map((letra, j) => (
            <motion.span
              key={j}
              className="inline-block"
              initial={{ opacity: 0, y: '0.45em', rotateX: -60 }}
              animate={{ opacity: 1, y: 0, rotateX: 0 }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1], delay: 0.12 + n++ * paso }}
            >
              {letra}
            </motion.span>
          ))}
          {i < palabras.length - 1 && <span className="inline-block">&nbsp;</span>}
        </span>
      ))}
    </h1>
  )
}
