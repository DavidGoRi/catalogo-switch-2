import type { EstadoJuego, TipoJuego } from '../lib/games'

export function TypeBadge({ tipo, className = '' }: { tipo: TipoJuego; className?: string }) {
  if (tipo === 'Juego de Switch 2') return null // su etiqueta es la de multiplataforma
  const exclusivo = tipo === 'Exclusivo'
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide shadow-sm ${
        exclusivo
          ? 'bg-rojo text-white'
          : 'bg-white/90 text-zinc-900 ring-1 ring-zinc-900/10 dark:bg-zinc-900/90 dark:text-zinc-100 dark:ring-white/15'
      } ${className}`}
    >
      {tipo}
    </span>
  )
}

/** Atributo: el juego también sale en otras plataformas. */
export function MultiBadge({ juego, className = '' }: { juego: { multiplataforma?: boolean }; className?: string }) {
  if (!juego.multiplataforma) return null
  return (
    <span
      title="También sale en otras consolas o en PC"
      className={`inline-flex items-center gap-1 rounded-full bg-sky-600 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-white shadow-sm ${className}`}
    >
      Multiplataforma
    </span>
  )
}

export function EstadoBadge({ estado, className = '' }: { estado: EstadoJuego; className?: string }) {
  if (estado === 'Disponible') return null
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full bg-amber-300 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-amber-950 shadow-sm ${className}`}
    >
      <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-amber-950/70" />
      Próximamente
    </span>
  )
}

export function GenreChip({ genero, pequeño = false }: { genero: string; pequeño?: boolean }) {
  return (
    <span
      className={`rounded-full bg-zinc-900/5 font-medium text-zinc-700 dark:bg-white/10 dark:text-zinc-300 ${
        pequeño ? 'px-2 py-0.5 text-[11px]' : 'px-3 py-1 text-sm'
      }`}
    >
      {genero}
    </span>
  )
}
