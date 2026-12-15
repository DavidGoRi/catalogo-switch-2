import datos from '../data/games.json'

/** 'Juego de Switch 2': versión nativa de Switch 2 que no es exclusiva ni una Switch 2 Edition. */
export type TipoJuego = 'Exclusivo' | 'Switch 2 Edition' | 'Juego de Switch 2'
export type EstadoJuego = 'Disponible' | 'Próximamente'

export interface Oferta {
  tienda: string
  tipo: 'nuevo' | 'usado'
  precio: number
  url: string
  /** Aclaración, p. ej. "mediana de 8 anuncios". */
  nota?: string
  /** La tienda falló en la última consulta y este precio es el último conocido. */
  desactualizado?: boolean
  /** Añadido a mano (src/data/precios-manuales.json): el script no lo comprueba. */
  sinVerificar?: boolean
  /** La tienda lo tiene sin existencias: se muestra, pero no cuenta como mejor precio. */
  agotado?: boolean
  consultado?: string
}

export interface MejorPrecio {
  minimo: number
  tienda: string
  url: string
}

export interface Precios {
  nuevo: MejorPrecio | null
  /** En usado, "minimo" es la mediana de los anuncios razonables. */
  usado: MejorPrecio | null
  /** precioNormal: precio sin rebaja cuando la eShop tiene el juego en oferta. */
  digital: { precio: number; url: string; precioMejora?: number; precioNormal?: number } | null
  ofertas: Oferta[]
  actualizado: string
  /** Precio más bajo registrado en el historial (fecha ISO) y desde cuándo hay datos. */
  minimos?: Partial<Record<'nuevo' | 'usado' | 'digital', { precio: number; fecha: string; desde: string; maximo?: number }>>
  /** Bajada reciente (últimos 7 días) del mejor precio nuevo o digital. */
  bajada?: { tipo: 'nuevo' | 'digital'; antes: number; ahora: number; pct: number; fecha: string }
}

export interface Juego {
  id: string
  titulo: string
  tipo: TipoJuego
  generos: string[]
  descripcion: string
  desarrollador: string
  editor: string
  /** Fecha ISO (AAAA-MM-DD) o null si solo hay ventana de lanzamiento. */
  fechaLanzamiento: string | null
  /** Texto libre cuando no hay fecha exacta, p. ej. "2027". */
  ventanaLanzamiento?: string
  estado: EstadoJuego
  portada: string | null
  capturas: string[]
  mejoras?: string[]
  /** Identificador del juego en la eShop (los añadidos automáticamente lo llevan). */
  nsuid?: string
  /** Tiene edición física (cartucho o Game Key Card) en tiendas españolas. */
  fisico?: boolean
  /** Free-to-play: el precio digital 0 € es el del juego completo. */
  gratuito?: boolean
  /** Sale también en otras consolas o en PC (false en los exclusivos; sin dato en algunas Switch 2 Edition). */
  multiplataforma?: boolean
  precios?: Precios
}

export const juegos = datos as Juego[]

export const generos = [...new Set(juegos.flatMap(j => j.generos))].sort((a, b) => a.localeCompare(b, 'es'))

export type Orden = 'fecha' | 'alfabetico' | 'genero' | 'precio-nuevo' | 'precio-usado' | 'bajada'
export type FiltroTipo = 'todos' | 'exclusivos' | 'ediciones'
export type FiltroEstado = 'todos' | 'disponible' | 'proximamente'
export type FiltroFormato = 'todos' | 'fisico' | 'digital'

export interface Filtros {
  q: string
  tipo: FiltroTipo
  estado: FiltroEstado
  formato: FiltroFormato
  generos: string[]
  orden: Orden
  /** Rango de precio (el más bajo de nuevo, usado o digital). null = sin límite. */
  pmin: number | null
  pmax: number | null
}

/** Precio más bajo del juego en cualquier formato, para el filtro de rango. */
export function precioMasBajo(j: Juego): number | null {
  const p = j.precios
  const v = [p?.nuevo?.minimo, p?.usado?.minimo, p?.digital?.precio].filter((x): x is number => typeof x === 'number')
  return v.length ? Math.min(...v) : null
}

const todosLosPrecios = (datos as Juego[]).map(precioMasBajo).filter((x): x is number => x !== null)
/** Límites del deslizador de precio. */
export const limitesPrecio = {
  min: todosLosPrecios.length ? Math.floor(Math.min(...todosLosPrecios)) : 0,
  max: todosLosPrecios.length ? Math.ceil(Math.max(...todosLosPrecios)) : 100,
}

const euros = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' })
const eurosEnteros = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })
/** 69,99 € · 45 € (sin decimales si son cero). */
export const formatoEuros = (v: number) => (v === 0 ? 'Gratis' : (Number.isInteger(v) ? eurosEnteros : euros).format(v))

/** Quita acentos y signos para comparar títulos. */
export const normalizar = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/** Clave para ordenar por fecha: los juegos con solo año van al final de ese año. */
function claveFecha(j: Juego) {
  if (j.fechaLanzamiento) return j.fechaLanzamiento
  const anio = j.ventanaLanzamiento?.match(/\d{4}/)?.[0] ?? '2099'
  return `${anio}-12-31`
}

export function filtrarJuegos(lista: Juego[], f: Filtros): Juego[] {
  const q = normalizar(f.q.trim())
  const res = lista.filter(j => {
    if (q && !normalizar(j.titulo).includes(q)) return false
    if (f.tipo === 'exclusivos' && j.tipo !== 'Exclusivo') return false
    if (f.tipo === 'ediciones' && j.tipo !== 'Switch 2 Edition') return false
    if (f.formato === 'fisico' && !j.fisico) return false
    if (f.formato === 'digital' && j.fisico) return false
    if (f.estado === 'disponible' && j.estado !== 'Disponible') return false
    if (f.estado === 'proximamente' && j.estado !== 'Próximamente') return false
    if (f.generos.length && !f.generos.every(g => j.generos.includes(g))) return false
    if (f.pmin !== null || f.pmax !== null) {
      const p = precioMasBajo(j)
      if (p === null) return false
      if (f.pmin !== null && p < f.pmin) return false
      if (f.pmax !== null && p > f.pmax) return false
    }
    return true
  })
  const porTitulo = (a: Juego, b: Juego) => a.titulo.localeCompare(b.titulo, 'es')
  if (f.orden === 'alfabetico') return res.sort(porTitulo)
  if (f.orden === 'genero')
    return res.sort((a, b) => a.generos[0].localeCompare(b.generos[0], 'es') || porTitulo(a, b))
  if (f.orden === 'precio-nuevo' || f.orden === 'precio-usado') {
    // De más barato a más caro; los juegos sin precio van al final
    const precio = (j: Juego) => (f.orden === 'precio-nuevo' ? j.precios?.nuevo?.minimo : j.precios?.usado?.minimo) ?? Infinity
    return res.sort((a, b) => precio(a) - precio(b) || porTitulo(a, b))
  }
  // Mayor bajada de precio primero; después, el resto por fecha
  if (f.orden === 'bajada')
    return res.sort((a, b) => (b.precios?.bajada?.pct ?? 0) - (a.precios?.bajada?.pct ?? 0) || claveFecha(b).localeCompare(claveFecha(a)) || porTitulo(a, b))
  // Fecha: lo más reciente (y lo próximo) primero
  return res.sort((a, b) => claveFecha(b).localeCompare(claveFecha(a)) || porTitulo(a, b))
}

const formato = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })

export function textoFecha(j: Juego) {
  if (j.fechaLanzamiento) return formato.format(new Date(j.fechaLanzamiento + 'T12:00:00'))
  return j.ventanaLanzamiento ?? 'Fecha por confirmar'
}

/** Título sin el sufijo "– Nintendo Switch 2 Edition", para tarjetas compactas. */
export function tituloCorto(j: Juego) {
  return j.titulo.replace(/\s*–\s*Nintendo Switch 2 Edition/, '')
}

/** Un chollo: bajada reciente, oferta de la eShop o precio en su mínimo histórico (con un precio anterior más alto). */
export interface Chollo { juego: Juego; motivo: 'bajada' | 'eshop' | 'minimo'; pct: number; antes: number; ahora: number; tipo: 'nuevo' | 'digital' }

export function chollo(j: Juego): Chollo | null {
  const p = j.precios
  if (!p) return null
  const opciones: Chollo[] = []
  if (p.bajada) opciones.push({ juego: j, motivo: 'bajada', pct: p.bajada.pct, antes: p.bajada.antes, ahora: p.bajada.ahora, tipo: p.bajada.tipo })
  const d = p.digital
  if (d?.precioNormal && d.precio > 0 && d.precio < d.precioNormal)
    opciones.push({ juego: j, motivo: 'eshop', pct: Math.round((1 - d.precio / d.precioNormal) * 100), antes: d.precioNormal, ahora: d.precio, tipo: 'digital' })
  for (const tipo of ['nuevo', 'digital'] as const) {
    const m = p.minimos?.[tipo]
    const actual = tipo === 'nuevo' ? p.nuevo?.minimo : d?.precio
    if (!m?.maximo || !actual || actual !== m.precio) continue
    const pct = Math.round((1 - actual / m.maximo) * 100)
    if (pct >= 5 && m.maximo - actual >= 1) opciones.push({ juego: j, motivo: 'minimo', pct, antes: m.maximo, ahora: actual, tipo })
  }
  return opciones.sort((a, b) => b.pct - a.pct)[0] ?? null
}

/** Los mejores chollos del catálogo, de mayor a menor descuento. */
export const chollos = (lista: Juego[]) =>
  lista.map(chollo).filter((c): c is Chollo => c !== null).sort((a, b) => b.pct - a.pct || a.juego.titulo.localeCompare(b.juego.titulo, 'es'))
