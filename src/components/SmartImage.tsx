import { useState } from 'react'
import { motion } from 'motion/react'
import { Placeholder } from './Placeholder'

interface Props {
  src: string | null | undefined
  alt: string
  /** Título para el placeholder si no hay imagen. */
  titulo: string
  className?: string
  imgClassName?: string
  prioridad?: boolean
  compacto?: boolean
}

/** Imagen con skeleton animado, fade-in al cargar y placeholder si falta o falla. Nunca muestra una imagen rota. */
export function SmartImage({ src, alt, titulo, className = '', imgClassName = '', prioridad, compacto }: Props) {
  const [estado, setEstado] = useState<'cargando' | 'ok' | 'error'>(src ? 'cargando' : 'error')
  const [srcPrevio, setSrcPrevio] = useState(src)
  if (src !== srcPrevio) {
    setSrcPrevio(src)
    setEstado(src ? 'cargando' : 'error')
  }

  return (
    <div className={`relative overflow-hidden bg-zinc-200 dark:bg-zinc-800 ${className}`}>
      {estado === 'error' ? (
        <Placeholder titulo={titulo} compacto={compacto} />
      ) : (
        <>
          {estado === 'cargando' && (
            <div aria-hidden className="absolute inset-0 overflow-hidden">
              <div className="skeleton-brillo absolute inset-0 bg-gradient-to-r from-transparent via-white/25 to-transparent dark:via-white/10" />
            </div>
          )}
          <motion.img
            src={src ?? undefined}
            alt={alt}
            loading={prioridad ? 'eager' : 'lazy'}
            decoding="async"
            referrerPolicy="no-referrer"
            draggable={false}
            onLoad={() => setEstado('ok')}
            onError={() => setEstado('error')}
            initial={{ opacity: 0 }}
            animate={{ opacity: estado === 'ok' ? 1 : 0 }}
            transition={{ duration: 0.35 }}
            className={`h-full w-full object-cover ${imgClassName}`}
          />
        </>
      )}
    </div>
  )
}
