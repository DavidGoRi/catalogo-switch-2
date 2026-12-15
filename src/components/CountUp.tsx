import { useEffect, useRef } from 'react'
import { animate, useInView, useReducedMotion } from 'motion/react'
import { formatoEuros } from '../lib/games'

/** Cifra en euros que cuenta desde 0 al aparecer. Con movimiento reducido se muestra directamente. */
export function CountUp({ valor, className }: { valor: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const visto = useInView(ref, { once: true, margin: '-40px' })
  const reducir = useReducedMotion()

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (reducir || !visto) {
      el.textContent = formatoEuros(valor)
      return
    }
    const ctrl = animate(0, valor, {
      duration: 0.9,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: v => { const r = Math.round(v * 100) / 100; el.textContent = r === 0 && valor !== 0 ? '0 €' : formatoEuros(r) },
      onComplete: () => { el.textContent = formatoEuros(valor) },
    })
    return () => ctrl.stop()
  }, [valor, visto, reducir])

  // El texto inicial es el valor final: así los lectores de pantalla y la primera pintura son correctos
  return (
    <span ref={ref} className={`tabular-nums ${className ?? ''}`}>
      {formatoEuros(valor)}
    </span>
  )
}
