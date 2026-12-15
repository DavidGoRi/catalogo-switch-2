import { motion, useReducedMotion } from 'motion/react'
import { formatoEuros, type Juego } from '../lib/games'
import { CountUp } from './CountUp'
import { PriceHistory } from './PriceHistory'

const fecha = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })

const IconoExterno = () => (
  <svg aria-hidden width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
  </svg>
)

interface Destacado {
  clave: string
  titulo: string
  precio: number | null
  detalle: string
  url?: string
}

/** Sección "Precios" de la ficha: mejores precios destacados y tabla con todas las tiendas. */
export function PriceSection({ juego }: { juego: Juego }) {
  const reducir = useReducedMotion()
  const p = juego.precios
  const proximamente = juego.estado === 'Próximamente'
  const vacio = proximamente ? 'Próximamente' : 'Sin datos'

  const destacados: Destacado[] = [
    { clave: 'nuevo', titulo: 'Mejor precio nuevo', precio: p?.nuevo?.minimo ?? null, detalle: p?.nuevo?.tienda ?? vacio, url: p?.nuevo?.url },
    {
      clave: 'usado',
      titulo: 'Usado (precio típico)',
      precio: p?.usado?.minimo ?? null,
      detalle: p?.usado ? `${p.usado.tienda} · mediana de anuncios` : vacio,
      url: p?.usado?.url,
    },
    {
      clave: 'digital',
      titulo: 'Digital (eShop)',
      precio: p?.digital?.precio ?? null,
      detalle: p?.digital
        ? p.digital.precioMejora
          ? `Pack de mejora: ${formatoEuros(p.digital.precioMejora)}`
          : 'Nintendo eShop'
        : vacio,
      url: p?.digital?.url,
    },
  ]
  // El más barato de los tres recibe el brillo
  const conPrecio = destacados.filter(d => d.precio !== null)
  const masBarato = conPrecio.length > 1 ? conPrecio.reduce((a, b) => (b.precio! < a.precio! ? b : a)).clave : null

  const filas = [
    ...(p?.ofertas ?? []),
    ...(p?.digital ? [{ tienda: 'Nintendo eShop', tipo: 'digital' as const, precio: p.digital.precio, url: p.digital.url, ...(p.digital.precioNormal ? { nota: `en oferta, precio normal ${formatoEuros(p.digital.precioNormal)}` } : {}) }] : []),
  ]
  const disponibles = filas.filter(f => !('agotado' in f && f.agotado))
  const minimoFila = disponibles.length ? Math.min(...disponibles.map(f => f.precio)) : null

  return (
    <section aria-labelledby="titulo-precios" className="space-y-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="titulo-precios" className="text-2xl font-bold tracking-tight">Precios</h2>
        {p?.actualizado && (
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Actualizado el <time dateTime={p.actualizado}>{fecha.format(new Date(p.actualizado + 'T12:00:00'))}</time>
          </p>
        )}
      </div>

      {p?.bajada && (
        <p className="inline-flex flex-wrap items-center gap-2 rounded-2xl bg-emerald-600/10 px-4 py-2.5 text-sm text-emerald-900 dark:bg-emerald-500/15 dark:text-emerald-200">
          <span aria-hidden className="text-emerald-600 dark:text-emerald-400">▼</span>
          <strong>El precio {p.bajada.tipo === 'nuevo' ? 'nuevo' : 'digital'} ha bajado un {p.bajada.pct}%</strong>
          <span>
            de {formatoEuros(p.bajada.antes)} a {formatoEuros(p.bajada.ahora)} el {fecha.format(new Date(p.bajada.fecha))}
          </span>
        </p>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        {destacados.map((d, i) => {
          const brilla = d.clave === masBarato
          const Contenedor = d.url ? motion.a : motion.div
          return (
            <Contenedor
              key={d.clave}
              {...(d.url ? { href: d.url, target: '_blank', rel: 'noopener noreferrer' } : {})}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.35 + i * 0.08 }}
              whileHover={d.url && !reducir ? { y: -3 } : undefined}
              className={`relative block overflow-hidden rounded-3xl border p-5 ${
                brilla ? 'border-rojo/60 bg-rojo/5 dark:bg-rojo/10' : 'border-zinc-200 bg-white/60 dark:border-zinc-800 dark:bg-zinc-900/50'
              }`}
            >
              {brilla && (
                <>
                  {/* Brillo: halo que late solo con opacidad */}
                  <motion.span
                    aria-hidden
                    className="pointer-events-none absolute -inset-px rounded-3xl shadow-[0_0_28px_rgb(230_0_18/0.45)]"
                    animate={reducir ? { opacity: 0.6 } : { opacity: [0.25, 0.8, 0.25] }}
                    transition={reducir ? undefined : { duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
                  />
                  <span className="absolute right-4 top-4 rounded-full bg-rojo px-2 py-0.5 text-[11px] font-semibold text-white">Más barato</span>
                </>
              )}
              <p className="text-sm font-medium text-zinc-500 dark:text-zinc-400">{d.titulo}</p>
              <p className="mt-1 text-3xl font-extrabold tracking-tight">
                {d.precio !== null ? <CountUp valor={d.precio} /> : <span className="text-xl text-zinc-400 dark:text-zinc-500">{vacio}</span>}
              </p>
              <p className="mt-1 flex items-center gap-1.5 text-sm text-zinc-600 dark:text-zinc-300">
                {d.detalle}
                {d.url && <span className="sr-only">(se abre en una pestaña nueva)</span>}
                {d.url && <IconoExterno />}
              </p>
            </Contenedor>
          )
        })}
      </div>

      {filas.length > 0 ? (
        <div className="overflow-x-auto rounded-3xl border border-zinc-200 bg-white/60 dark:border-zinc-800 dark:bg-zinc-900/50">
          <table className="w-full min-w-[30rem] text-left text-sm">
            <caption className="sr-only">Precios de {juego.titulo} por tienda</caption>
            <thead className="text-xs uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              <tr>
                <th scope="col" className="px-5 py-3 font-semibold">Tienda</th>
                <th scope="col" className="px-3 py-3 font-semibold">Formato</th>
                <th scope="col" className="px-3 py-3 text-right font-semibold">Precio</th>
                <th scope="col" className="px-5 py-3"><span className="sr-only">Enlace</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {filas.map((f, i) => {
                const agotado = 'agotado' in f && !!f.agotado
                const mejor = !agotado && f.precio === minimoFila
                const desactualizado = 'desactualizado' in f && f.desactualizado
                const sinVerificar = 'sinVerificar' in f && f.sinVerificar
                const nota = 'nota' in f ? f.nota : undefined
                return (
                  <motion.tr
                    key={f.url}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.5 + Math.min(i, 12) * 0.05 }}
                    className={mejor ? 'bg-rojo/5 dark:bg-rojo/10' : agotado ? 'opacity-60' : undefined}
                  >
                    <th scope="row" className="px-5 py-3 font-semibold">
                      {f.tienda}
                      {nota && <span className="block text-xs font-normal text-zinc-500 dark:text-zinc-400">{nota}</span>}
                    </th>
                    <td className="px-3 py-3 capitalize text-zinc-600 dark:text-zinc-300">{f.tipo}</td>
                    <td className="whitespace-nowrap px-3 py-3 text-right font-semibold tabular-nums">
                      {(desactualizado || sinVerificar) && (
                        <span title={desactualizado ? 'No se pudo actualizar en la última consulta' : 'Precio añadido a mano, sin verificar automáticamente'} className="mr-1">
                          ⚠️<span className="sr-only">{desactualizado ? 'Precio sin actualizar:' : 'Precio sin verificar:'}</span>
                        </span>
                      )}
                      {formatoEuros(f.precio)}
                      {mejor && <span className="ml-2 rounded-full bg-rojo px-1.5 py-0.5 text-[10px] font-bold uppercase text-white">Mejor</span>}
                      {agotado && <span className="ml-2 rounded-full bg-zinc-200 px-1.5 py-0.5 text-[10px] font-bold uppercase text-zinc-700 dark:bg-zinc-700 dark:text-zinc-200">Agotado</span>}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <a
                        href={f.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-zinc-300 px-3 py-1.5 text-xs font-semibold transition-colors hover:border-rojo hover:bg-rojo hover:text-white dark:border-zinc-700"
                      >
                        Ver en tienda <IconoExterno />
                        <span className="sr-only">: {f.tienda}, se abre en una pestaña nueva</span>
                      </a>
                    </td>
                  </motion.tr>
                )
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="rounded-3xl border border-dashed border-zinc-300 p-5 text-sm text-zinc-500 dark:border-zinc-700 dark:text-zinc-400">
          {proximamente ? 'Todavía no hay precios: el juego aún no ha salido.' : 'No hemos encontrado precios de este juego en las tiendas consultadas.'}
        </p>
      )}

      {p && <PriceHistory juego={juego} />}

      <p className="text-xs text-zinc-500 dark:text-zinc-400">
        Los precios pueden haber cambiado desde la última actualización: compruébalos en la tienda antes de comprar. Solo se tiene en cuenta la edición física estándar;
        el precio de segunda mano es la mediana de los anuncios razonables.
      </p>
    </section>
  )
}
