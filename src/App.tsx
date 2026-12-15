import { useMemo } from 'react'
import { useParams } from 'react-router-dom'
import { AnimatePresence, LayoutGroup } from 'motion/react'
import { AnimatedBackground } from './components/AnimatedBackground'
import { Chollos } from './components/Chollos'
import { Filters } from './components/Filters'
import { GameDetail } from './components/GameDetail'
import { GameGrid } from './components/GameGrid'
import { Header } from './components/Header'
import { SearchBar } from './components/SearchBar'
import { useFiltros } from './hooks/useFiltros'
import { useTema } from './hooks/useTema'
import { chollos, filtrarJuegos, generos, juegos } from './lib/games'

const exclusivos = juegos.filter(j => j.tipo === 'Exclusivo').length
const ediciones = juegos.filter(j => j.tipo === 'Switch 2 Edition').length
const multiplataforma = juegos.filter(j => j.multiplataforma).length
const listaChollos = chollos(juegos)

export default function App() {
  const { id } = useParams()
  const { filtros, cambiar, limpiar, activos } = useFiltros()
  const { tema, alternar } = useTema()

  const visibles = useMemo(() => filtrarJuegos(juegos, filtros), [filtros])

  // Cuántos juegos quedarían en cada género con los demás filtros aplicados
  const conteoGeneros = useMemo(() => {
    const base = filtrarJuegos(juegos, { ...filtros, generos: [] }).filter(j =>
      filtros.generos.every(g => j.generos.includes(g)),
    )
    const c: Record<string, number> = {}
    for (const j of base) for (const g of j.generos) c[g] = (c[g] ?? 0) + 1
    return c
  }, [filtros])

  const seleccionado = id ? juegos.find(j => j.id === id) : undefined
  // En un enlace directo a un juego que no pasa los filtros, se navega por el catálogo completo
  const listaNav = seleccionado && !visibles.some(j => j.id === seleccionado.id) ? filtrarJuegos(juegos, { ...filtros, q: '', tipo: 'todos', estado: 'todos', formato: 'todos', generos: [], pmin: null, pmax: null }) : visibles

  return (
    <LayoutGroup>
      <AnimatedBackground />
      <a href="#catalogo" className="sr-only z-50 rounded-full bg-rojo px-4 py-2 text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4">
        Saltar al catálogo
      </a>
      <div className="mx-auto flex max-w-7xl flex-col gap-8 px-4 pb-16 sm:px-6 lg:px-8" aria-hidden={seleccionado ? true : undefined} inert={seleccionado ? true : undefined}>
        <Header
          visibles={visibles.length}
          total={juegos.length}
          exclusivos={exclusivos}
          ediciones={ediciones}
          multiplataforma={multiplataforma}
          tema={tema}
          alternarTema={alternar}
        />
        <div className="sticky top-0 z-30 -mx-4 bg-gradient-to-b from-zinc-50 via-zinc-50/90 to-transparent px-4 pb-4 pt-3 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8 dark:from-[#09090c] dark:via-[#09090c]/90">
          <SearchBar valor={filtros.q} onCambio={q => cambiar({ q })} />
        </div>
        <Filters
          filtros={filtros}
          generos={generos}
          conteoGeneros={conteoGeneros}
          onCambio={cambiar}
          onLimpiar={limpiar}
          activos={activos}
        />
        {/* Los chollos solo se muestran en la portada, sin filtros: con filtros estorbarían */}
        {activos === 0 && <Chollos lista={listaChollos} />}
        <main id="catalogo" tabIndex={-1} className="outline-none">
          <h2 className="sr-only">Juegos</h2>
          <GameGrid juegos={visibles} onLimpiar={limpiar} />
        </main>
        <footer className="border-t border-zinc-200 pt-6 text-sm text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
          Datos recopilados en diciembre de 2026 a partir de Nintendo, Wikipedia y prensa especializada. Proyecto no oficial, sin relación con Nintendo. Imágenes de IGDB, RAWG, Steam o Wikipedia; pertenecen a sus propietarios.
        </footer>
      </div>
      <AnimatePresence>
        {seleccionado && <GameDetail key="ficha" juego={seleccionado} lista={listaNav} />}
      </AnimatePresence>
    </LayoutGroup>
  )
}
