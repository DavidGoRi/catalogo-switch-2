import { animate, motion, useMotionValue, useReducedMotion, useTransform } from 'motion/react'
import { useEffect } from 'react'
import type { Tema } from '../hooks/useTema'
import { ThemeToggle } from './ThemeToggle'
import { UltimaActualizacion } from './UltimaActualizacion'

/** Número que cuenta hasta su valor al cambiar (solo cambia el texto, sin reflujo de layout costoso). */
function Contador({ valor }: { valor: number }) {
  const reducir = useReducedMotion()
  const mv = useMotionValue(valor)
  const texto = useTransform(mv, v => Math.round(v).toString())
  useEffect(() => {
    if (reducir) { mv.set(valor); return }
    const c = animate(mv, valor, { duration: 0.5, ease: 'easeOut' })
    return () => c.stop()
  }, [valor, mv, reducir])
  return <motion.span className="tabular-nums">{texto}</motion.span>
}

interface Props {
  visibles: number
  total: number
  exclusivos: number
  ediciones: number
  multiplataforma: number
  tema: Tema
  alternarTema: () => void
}

export function Header({ visibles, total, exclusivos, ediciones, multiplataforma, tema, alternarTema }: Props) {
  return (
    <header className="flex flex-col gap-6 pt-8 sm:pt-12">
      <div className="flex items-start justify-between gap-4">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        >
          <p className="mb-3 inline-flex items-center gap-2 rounded-full border border-rojo/30 bg-rojo/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider texto-acento">
            <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-rojo" />
            Exclusivos, Switch 2 Edition y versiones de Switch 2
          </p>
          <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl lg:text-6xl">
            Catálogo <span className="texto-acento">Nintendo Switch 2</span>
          </h1>
        </motion.div>
        <ThemeToggle tema={tema} alternar={alternarTema} />
      </div>
      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.15 }}
        className="text-zinc-600 dark:text-zinc-400"
        aria-live="polite"
      >
        <strong className="text-zinc-900 dark:text-white">
          <Contador valor={visibles} />
        </strong>{' '}
        {visibles === total ? 'juegos' : `de ${total} juegos`} · {exclusivos} exclusivos, {ediciones} Switch 2 Edition y {multiplataforma} multiplataforma en el catálogo
      </motion.p>
      <UltimaActualizacion />
    </header>
  )
}
