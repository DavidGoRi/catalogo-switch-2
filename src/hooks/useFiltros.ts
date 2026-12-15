import { useCallback, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import type { FiltroEstado, FiltroFormato, FiltroTipo, Filtros, Orden } from '../lib/games'

const TIPOS: FiltroTipo[] = ['todos', 'exclusivos', 'ediciones', 'multiplataforma']
const ESTADOS: FiltroEstado[] = ['todos', 'disponible', 'proximamente']
const FORMATOS: FiltroFormato[] = ['todos', 'fisico', 'digital']
const ORDENES: Orden[] = ['fecha', 'alfabetico', 'genero', 'precio-nuevo', 'precio-usado', 'bajada']
const numero = (v: string | null) => (v !== null && v !== '' && Number.isFinite(Number(v)) ? Number(v) : null)

const valido = <T extends string>(v: string | null, lista: T[], def: T): T =>
  v && (lista as string[]).includes(v) ? (v as T) : def

/** Los filtros viven en la URL (?q=&tipo=&genero=&estado=&formato=&orden=&pmin=&pmax=) para poder compartirlos y volver atrás. */
export function useFiltros() {
  const [params, setParams] = useSearchParams()

  const filtros: Filtros = useMemo(
    () => ({
      q: params.get('q') ?? '',
      tipo: valido(params.get('tipo'), TIPOS, 'todos'),
      estado: valido(params.get('estado'), ESTADOS, 'todos'),
      formato: valido(params.get('formato'), FORMATOS, 'todos'),
      generos: params.getAll('genero'),
      orden: valido(params.get('orden'), ORDENES, 'fecha'),
      pmin: numero(params.get('pmin')),
      pmax: numero(params.get('pmax')),
    }),
    [params],
  )

  const cambiar = useCallback(
    (cambios: Partial<Filtros>) => {
      setParams(
        prev => {
          const sig = new URLSearchParams(prev)
          for (const [clave, valor] of Object.entries(cambios)) {
            if (clave === 'generos') {
              sig.delete('genero')
              for (const g of valor as string[]) sig.append('genero', g)
              continue
            }
            if (clave === 'pmin' || clave === 'pmax') {
              if (valor === null || valor === undefined) sig.delete(clave)
              else sig.set(clave, String(valor))
              continue
            }
            const porDefecto = clave === 'orden' ? 'fecha' : clave === 'q' ? '' : 'todos'
            if (!valor || valor === porDefecto) sig.delete(clave)
            else sig.set(clave, String(valor))
          }
          return sig
        },
        { replace: true, preventScrollReset: true },
      )
    },
    [setParams],
  )

  const limpiar = useCallback(() => setParams(new URLSearchParams(), { replace: true }), [setParams])

  const activos =
    (filtros.q ? 1 : 0) + (filtros.tipo !== 'todos' ? 1 : 0) + (filtros.estado !== 'todos' ? 1 : 0) + (filtros.formato !== 'todos' ? 1 : 0) + filtros.generos.length +
    (filtros.pmin !== null || filtros.pmax !== null ? 1 : 0)

  return { filtros, cambiar, limpiar, activos }
}
