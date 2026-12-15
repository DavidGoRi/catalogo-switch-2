interface Props {
  titulo: string
  className?: string
  /** Variante pequeña para miniaturas. */
  compacto?: boolean
}

/** Sustituto elegante cuando un juego no tiene imagen (o la imagen falla). */
export function Placeholder({ titulo, className = '', compacto = false }: Props) {
  // Tono estable a partir del título, siempre dentro de la gama roja/violeta
  let h = 0
  for (const c of titulo) h = (h * 31 + c.charCodeAt(0)) % 360
  const tono = 340 + (h % 50)
  return (
    <div
      role="img"
      aria-label={`Sin imagen disponible: ${titulo}`}
      className={`relative flex h-full w-full items-end overflow-hidden ${className}`}
      style={{
        background: `linear-gradient(145deg, hsl(${tono} 70% 32%), hsl(${tono + 30} 45% 12%) 70%)`,
      }}
    >
      <div aria-hidden className="absolute -right-6 -top-6 h-28 w-28 rounded-full border-[10px] border-white/10" />
      <div aria-hidden className="absolute -bottom-10 -left-8 h-32 w-32 rounded-full bg-white/5" />
      <p
        className={`relative line-clamp-4 font-semibold leading-tight text-white/90 ${
          compacto ? 'p-2 text-[10px]' : 'p-4 text-base'
        }`}
      >
        {titulo}
      </p>
    </div>
  )
}
