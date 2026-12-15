import { memo, useRef } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from 'motion/react'
import { formatoEuros, tituloCorto, type Juego } from '../lib/games'
import { EstadoBadge, GenreChip, MultiBadge, TypeBadge } from './Badges'
import { PricePills } from './PricePills'
import { SmartImage } from './SmartImage'

interface Props {
  juego: Juego
  prioridad?: boolean
}

/** Tarjeta con elevación, inclinación 3D que sigue al ratón y brillo en el borde. Solo anima transform/opacity. */
function GameCardBase({ juego, prioridad }: Props) {
  const { search } = useLocation()
  const reducir = useReducedMotion()
  const ref = useRef<HTMLAnchorElement>(null)

  // Posición del puntero normalizada (-0.5 … 0.5)
  const px = useMotionValue(0)
  const py = useMotionValue(0)
  const muelle = { stiffness: 260, damping: 22, mass: 0.6 }
  const rotateY = useSpring(useTransform(px, [-0.5, 0.5], [-9, 9]), muelle)
  const rotateX = useSpring(useTransform(py, [-0.5, 0.5], [8, -8]), muelle)
  // El brillo se desplaza con transform (no con background-position)
  const brilloX = useSpring(useTransform(px, [-0.5, 0.5], ['-35%', '35%']), muelle)
  const brilloY = useSpring(useTransform(py, [-0.5, 0.5], ['-35%', '35%']), muelle)
  const opacidadBrillo = useSpring(0, { stiffness: 200, damping: 25 })

  const mover = (e: React.PointerEvent) => {
    if (reducir || e.pointerType !== 'mouse' || !ref.current) return
    const r = ref.current.getBoundingClientRect()
    px.set((e.clientX - r.left) / r.width - 0.5)
    py.set((e.clientY - r.top) / r.height - 0.5)
  }
  const entrar = (e: React.PointerEvent) => {
    if (e.pointerType === 'mouse') opacidadBrillo.set(1)
  }
  const salir = () => {
    px.set(0)
    py.set(0)
    opacidadBrillo.set(0)
  }

  const titulo = tituloCorto(juego)

  return (
    <motion.div
      whileHover={reducir ? undefined : { y: -6 }}
      transition={{ type: 'spring', stiffness: 300, damping: 22 }}
      style={{ perspective: 900 }}
      className="h-full"
    >
      <motion.div style={reducir ? undefined : { rotateX, rotateY, transformStyle: 'preserve-3d' }} className="h-full">
        <Link
          ref={ref}
          to={{ pathname: `/juego/${juego.id}`, search }}
          onPointerMove={mover}
          onPointerEnter={entrar}
          onPointerLeave={salir}
          aria-label={`${juego.titulo}. ${juego.tipo}${juego.multiplataforma ? ', multiplataforma' : ''}${juego.estado === 'Próximamente' ? ', próximamente' : ''}${juego.precios?.nuevo ? `. Nuevo desde ${formatoEuros(juego.precios.nuevo.minimo)}` : ''}${juego.precios?.usado ? `. Usado desde ${formatoEuros(juego.precios.usado.minimo)}` : ''}. Ver ficha`}
          className="group relative flex h-full flex-col overflow-hidden rounded-3xl border border-zinc-200/80 bg-white/80 shadow-sm backdrop-blur transition-shadow duration-300 hover:shadow-2xl hover:shadow-rojo/15 dark:border-white/10 dark:bg-zinc-900/70 dark:hover:shadow-rojo/20"
        >
          {/* Brillo en el borde: capa con borde rojo que aparece al pasar el ratón */}
          <motion.span
            aria-hidden
            style={{ opacity: opacidadBrillo }}
            className="pointer-events-none absolute inset-0 z-20 rounded-3xl ring-2 ring-inset ring-rojo/60"
          />
          {/* Reflejo que sigue al ratón */}
          <motion.span
            aria-hidden
            style={{ x: brilloX, y: brilloY, opacity: opacidadBrillo }}
            className="pointer-events-none absolute -inset-1/4 z-10 bg-[radial-gradient(circle_at_center,rgb(255_255_255/0.22),transparent_45%)]"
          />

          <motion.div layoutId={`portada-${juego.id}`} className="relative aspect-[3/4] overflow-hidden rounded-t-3xl">
            <SmartImage
              src={juego.portada}
              alt={`Carátula de ${juego.titulo}`}
              titulo={titulo}
              prioridad={prioridad}
              className="h-full w-full"
              imgClassName="transition-transform duration-500 ease-out group-hover:scale-105"
            />
            <div className="absolute left-3 top-3 flex flex-col items-start gap-1.5">
              <TypeBadge tipo={juego.tipo} />
              <MultiBadge juego={juego} />
              <EstadoBadge estado={juego.estado} />
            </div>
          </motion.div>

          <div className="flex flex-1 flex-col gap-3 p-4">
            <motion.h3 layoutId={`titulo-${juego.id}`} className="line-clamp-2 text-base font-semibold leading-snug">
              {titulo}
            </motion.h3>
            <PricePills juego={juego} />
            <div className="mt-auto flex flex-wrap gap-1.5">
              {juego.generos.slice(0, 3).map(g => (
                <GenreChip key={g} genero={g} pequeño />
              ))}
            </div>
          </div>
        </Link>
      </motion.div>
    </motion.div>
  )
}

export const GameCard = memo(GameCardBase)
