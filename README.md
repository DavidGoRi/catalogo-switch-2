# Catálogo Nintendo Switch 2

[![Pruebas y publicación](https://github.com/DavidGoRi/catalogo-switch-2/actions/workflows/pages.yml/badge.svg)](https://github.com/DavidGoRi/catalogo-switch-2/actions/workflows/pages.yml)

**Web publicada:** https://davidgori.github.io/catalogo-switch-2/

Web estática con los juegos de Nintendo Switch 2: los **exclusivos**, las **Nintendo Switch 2 Edition** (versiones mejoradas de juegos de Switch 1) y las **versiones de Switch 2** de juegos multiplataforma con edición física. Tiene búsqueda en tiempo real, filtros por tipo (exclusivos o Switch 2 Edition), formato (físico o sin edición física), género, estado y precio, y una ficha animada para cada juego con sus **precios en España**: nuevo, segunda mano y digital, con enlace a cada tienda. La portada destaca los **chollos** (bajadas, ofertas de la eShop y mínimos históricos), hay un **feed RSS** para recibirlos como avisos, cada juego tiene su **vista previa al compartir** el enlace y la web se puede **instalar en el móvil** y abrir sin conexión.

Hecha con Vite, React, TypeScript, Tailwind CSS 4 y Motion. No tiene backend: `npm run build` genera una carpeta `dist/` lista para Netlify, Vercel o GitHub Pages.

> Proyecto no oficial y sin relación con Nintendo. No usa logotipos de Nintendo. Las carátulas y capturas pertenecen a sus propietarios.

## Instalación

Necesitas Node.js 20 o superior.

```bash
npm install
npm run dev        # servidor de desarrollo en http://localhost:5173
npm run build      # compila a dist/ (comprueba también los tipos)
npm run preview    # sirve dist/ para revisarla
npm run prices     # vuelve a consultar los precios y regenera PRECIOS.md
```

## Qué juegos entran

- **Exclusivo:** solo se puede jugar en Switch 2. No sale en Switch 1, en otras consolas ni en PC.
- **Switch 2 Edition:** un juego de Switch 1 con una edición propia mejorada para Switch 2 (pack de mejora o versión completa).
- **Juego de Switch 2:** un juego nativo de Switch 2 (no es de Switch 1) que no está en la lista de exclusivos y que tiene **edición física** en tiendas españolas (caja con cartucho o Game Key Card), como *Assassin's Creed Shadows*. Llevan el atributo `multiplataforma: true` (etiqueta azul en la tarjeta y la ficha), que no es un filtro. Estos los añade solo `npm run prices`: ver abajo.
- **No entran:** las versiones de otras consolas sin edición física de Switch 2, ni los juegos de Switch 1 que solo reciben un parche gratuito sin edición propia.

Los datos se recopilaron en diciembre de 2026 a partir de la lista de juegos de Switch 2 de la Wikipedia en inglés, las guías de Nintendo Life y la prensa especializada.

## Estructura

```
src/
  data/games.json        ← todos los datos del catálogo
  lib/games.ts           ← tipos, filtrado, orden y formato de fechas
  hooks/useFiltros.ts    ← filtros guardados en la URL (?q=&tipo=&genero=&estado=&orden=&pmin=&pmax=)
  hooks/useTema.ts       ← modo oscuro/claro (oscuro por defecto)
  components/
    GameGrid, GameCard   ← rejilla y tarjetas (inclinación 3D, brillo, layout animations)
    Filters, SearchBar   ← filtros y buscador (tecla "/" para enfocarlo)
    GameDetail           ← ficha a pantalla completa en /juego/:id
    Gallery, Lightbox    ← carrusel de capturas y visor
    SmartImage, Placeholder ← skeleton, fade-in y sustituto si no hay imagen
    PriceSection         ← precios de la ficha: mejores precios y tabla de tiendas
    PricePills, RangeSlider, CountUp ← píldoras de la tarjeta, filtro de precio y cifras animadas
    Chollos              ← fila de chollos de la portada (solo sin filtros)
    PriceHistory         ← gráfica del historial de precios
    ThemeToggle, AnimatedBackground, RevealTitle, Header, Badges, UltimaActualizacion
public/
  manifest.webmanifest, sw.js, icons/ ← web instalable y modo sin conexión
scripts/
  fetch-images.js        ← rellena portada y capturas en games.json
  update-prices.js       ← rellena "precios" en games.json y genera PRECIOS.md
  precio-manual.js       ← npm run manual: precios puestos a mano (Amazon…)
  post-build.js          ← tras compilar: 404.html, páginas para compartir y feed.xml
  avisar-telegram.js     ← opcional: chollos nuevos a un canal de Telegram
  actualizar-local.ps1   ← actualización de precios desde el PC (tarea programada)
  iconos.js              ← genera los iconos PNG desde public/favicon.svg
tests/catalogo.spec.ts   ← pruebas de Playwright (npm test)
```

## Añadir o editar juegos

Todo está en `src/data/games.json`, un array con un objeto por juego:

```json
{
  "id": "mario-kart-world",
  "titulo": "Mario Kart World",
  "tipo": "Exclusivo",
  "generos": ["Carreras", "Party"],
  "descripcion": "Dos a cuatro frases con tus palabras.",
  "desarrollador": "Nintendo EPD",
  "editor": "Nintendo",
  "fechaLanzamiento": "2025-06-05",
  "estado": "Disponible",
  "portada": null,
  "capturas": []
}
```

| Campo | Notas |
|---|---|
| `id` | Slug único en minúsculas y con guiones. Es la URL de la ficha: `/juego/<id>`. |
| `tipo` | `"Exclusivo"`, `"Switch 2 Edition"` o `"Juego de Switch 2"`. |
| `multiplataforma` | `true` si también sale en otras consolas o PC (se muestra como etiqueta, no es un filtro); `false` en los exclusivos. |
| `fisico` | `true` si tiene edición física (cartucho o Game Key Card) en tiendas españolas. Lo pone `npm run prices` cuando el juego tiene ficha de Switch 2 en GAME, Xtralife, MediaMarkt o El Corte Inglés, o un precio nuevo; una vez marcado no se quita. Con `npm run prices -- --solo-catalogo` se recalcula sin consultar precios. |
| `nsuid` | Solo en los añadidos automáticamente: identificador del juego en la eShop. |
| `generos` | Array en español. Usa los géneros que ya existen para que los filtros no se dispersen. Los chips se generan solos a partir del JSON. |
| `fechaLanzamiento` | `AAAA-MM-DD`, o `null` si aún no hay día. |
| `ventanaLanzamiento` | Opcional. Texto si solo hay año o trimestre: `"2027"`, `"2.º trimestre de 2027"`. |
| `estado` | `"Disponible"` o `"Próximamente"`. Cámbialo cuando salga el juego. |
| `portada`, `capturas` | URL de imágenes. Déjalos en `null` y `[]` y ejecuta el script de imágenes. |
| `mejoras` | Solo en las Switch 2 Edition: lista de lo que añade la edición. |
| `alias` | Opcional. Nombres con los que se vende en España ("Leyendas Pokémon: Z-A"), para que el script de precios encuentre el juego. |
| `precios` | Lo rellena `npm run prices`; no hace falta tocarlo. Ver [Precios](#precios). |

Después de editar, `npm run dev` recarga la página sola.

## Actualizar las imágenes

La web no llama a ninguna API: lee las URL guardadas en el JSON. Para rellenarlas:

1. Copia `.env.example` a `.env`. Opcionalmente, añade claves gratuitas:
   - **IGDB** (la mejor fuente: carátulas y capturas de casi todos los juegos de Nintendo): crea una aplicación en <https://dev.twitch.tv/console/apps> y pon `IGDB_CLIENT_ID` e `IGDB_CLIENT_SECRET`.
   - **RAWG**: pide una clave en <https://rawg.io/apidocs> y ponla en `VITE_RAWG_KEY`.
2. Ejecuta:

```bash
npm run fetch-images                    # solo juegos sin portada o con menos de 3 capturas
npm run fetch-images -- --force         # vuelve a buscarlas todas
npm run fetch-images -- --id star-fox   # un solo juego
```

El script prueba, por orden, IGDB, RAWG, Steam, Wikipedia y la **eShop de Nintendo**. Las tres últimas no necesitan clave. De Steam solo acepta fichas de tipo "juego" (nunca DLC, libros de arte ni bandas sonoras). La eShop da la portada y, de la ficha oficial del juego, su galería de capturas (solo las carpetas de galería, no los decorados de la página), con una pausa de 1,5 s entre fichas; así también los exclusivos de Nintendo tienen capturas sin configurar IGDB ni RAWG. Al terminar, el script muestra qué juegos siguen sin portada.

Si un juego no tiene imagen o la URL falla, la web enseña un placeholder con el título. Nunca muestra una imagen rota.

## Precios

### Juegos multiplataforma nuevos

Antes de consultar los precios, `npm run prices` busca juegos nuevos:

1. Lee de la eShop española todos los juegos nativos de Switch 2 (`system_type:nintendoswitch2`), quitando los de Switch 1 y los packs de mejora.
2. Se queda con los que no están en el catálogo y tienen ficha de Switch 2 en GAME, Xtralife, MediaMarkt o El Corte Inglés, es decir, edición física.
3. Los añade como `"Juego de Switch 2"` con `multiplataforma: true`, con el título, el editor, la fecha, los géneros y las imágenes de la eShop. La descripción es un resumen breve generado a partir de esos datos: puedes cambiarla a mano y no se vuelve a pisar.

También pasa a "Disponible" cualquier juego cuya fecha de lanzamiento ya haya llegado. Para saltarse este paso: `npm run prices -- --sin-catalogo`.


Cada juego tiene un objeto `precios` con el mercado español en euros:

```json
"precios": {
  "nuevo":   { "minimo": 79.99, "tienda": "Xtralife", "url": "https://…" },
  "usado":   { "minimo": 65, "tienda": "Wallapop", "url": "https://…" },
  "digital": { "precio": 79.99, "url": "https://…", "precioMejora": 9.99 },
  "ofertas": [{ "tienda": "GAME", "tipo": "nuevo", "precio": 79.99, "url": "https://…" }],
  "actualizado": "2026-12-15"
}
```

- **Nuevo:** el precio más bajo de la edición física estándar de Switch 2. Se descartan ediciones coleccionista, packs con consola y accesorios.
- **Usado:** la **mediana** de los anuncios razonables (entre el 30 % y el 130 % del precio nuevo), no el más barato. El enlace lleva al anuncio más cercano a esa mediana.
- **Digital:** precio del juego en la eShop española. En las Switch 2 Edition, `precioMejora` es el paquete de mejora para quien ya tiene el juego de Switch 1.
- Si no hay datos, el campo vale `null` y la web muestra "Sin datos" (o "Próximamente" si el juego no ha salido).

`npm run prices` consulta otra vez todas las fuentes, actualiza el JSON y regenera `PRECIOS.md`, la lista completa de enlaces por juego. Opciones: `-- --id mario-kart-world` (un juego) y `-- --solo eshop,game` (algunas fuentes).

| Fuente | Cómo se consulta |
|---|---|
| Nintendo eShop | API pública de búsqueda de Nintendo Europa y API oficial de precios |
| GAME (y seminuevos), Xtralife, MediaMarkt, El Corte Inglés | Sus buscadores están prohibidos en `robots.txt`, así que el script busca las fichas en los sitemaps que publican y lee el precio estructurado (schema.org) de cada ficha |
| Wallapop | API pública de búsqueda (anuncios de España) |
| eBay.es | eBay Browse API. Necesita `EBAY_CLIENT_ID` y `EBAY_CLIENT_SECRET` en `.env` (<https://developer.ebay.com/my/keys>); sin ellas se omite |
| Amazon.es, Fnac, Carrefour, CeX | No se consultan: prohíben el acceso automatizado o lo bloquean (Cloudflare). El script lo deja anotado. Sus precios se pueden añadir a mano (ver abajo) |
| idealo, Chollometro, PcComponentes, Worten, Toys R Us | Revisados y descartados: bloquean los agentes automáticos o de IA en `robots.txt`, devuelven 403 o no tienen fichas de Switch 2 en sus sitemaps |

En las tiendas con *marketplace* (MediaMarkt), además del precio de la propia tienda se guarda la oferta más barata de cada vendedor externo, con su nombre ("MediaMarkt · vendido por …"), porque a veces es la más barata. Si la propia tienda tiene el juego agotado, la oferta se guarda con `agotado: true`: aparece atenuada con la etiqueta "Agotado", sirve para saber que existe la edición física y no cuenta como mejor precio, mínimo ni bajada.

Los juegos gratuitos (`"gratuito": true`, como Asphalt Legends o Disney Speedstorm) muestran "Gratis" en el precio digital. En el resto, un precio de 0 € en la eShop es una mejora gratuita y se ignora. Para encontrar en la eShop los juegos cuyo nombre en España es distinto, `alias` incluye el título español (por ejemplo, "Guardianes de la Noche -Kimetsu no Yaiba-").

**Precios a mano (Amazon y otras tiendas que no se pueden consultar):** usa el enlace de la ficha que has visto en el navegador (nunca uno inventado o reconstruido):

```powershell
npm run manual -- "https://www.amazon.es/…/dp/B0F2N91DQ8" 56,12        # deduce el juego por el título de la URL
npm run manual -- "https://www.amazon.es/dp/B0XXXXXXXX" 26.99 assassins-creed-shadows
npm run manual -- "<url>" 18 <id> --usado --nota "segunda mano, Amazon Warehouse"
npm run manual -- --lista             # qué hay y cuántos días le quedan
npm run manual -- --quitar <id>
```

En Amazon quita del enlace el rastreo (`ref=`, `sr=`…) y deja `/dp/<ASIN>`. Si vuelves a poner el mismo juego, tienda y tipo, se actualiza en vez de duplicarse. Se marca como verificado (sin ⚠️) salvo que pases `--sin-verificar`: hazlo solo si es la edición física estándar y la vende la propia tienda. El archivo que escribe es `src/data/precios-manuales.json`:

```json
[{ "juego": "donkey-kong-bananza", "tienda": "Amazon.es", "tipo": "nuevo", "precio": 56.12,
   "url": "https://www.amazon.es/…/dp/B0F2N91DQ8", "fecha": "2026-12-15", "nota": "precio visto por el usuario" }]
```

Entran en la comparación como cualquier otra oferta. Llevan ⚠️ salvo que añadas `"verificado": true` (por ejemplo, si lo has comprobado con una captura: edición física y vendido por la propia tienda). En cualquier caso, como el script no puede volver a comprobarlos, pasan a desactualizados a los 7 días y se ignoran a los 30. Ejecuta `npm run prices -- --solo eshop` para aplicarlos sin consultar otra vez todas las tiendas. La forma oficial de tener Amazon automático es su Product Advertising API, que exige una cuenta de afiliado de Amazon con ventas.

El script respeta `robots.txt`, espera 1,5 s entre peticiones a la misma web, se identifica con un User-Agent propio y no intenta saltarse captchas ni bloqueos. Si una tienda falla, conserva sus últimos precios y los marca como desactualizados (⚠️ en la web y en `PRECIOS.md`). Los sitemaps se guardan 20 horas en `.cache/`.

**Actualización cada hora:** `.github/workflows/prices.yml` ejecuta el script en GitHub Actions dos veces por hora (minutos 7 y 37) y sube `games.json`, `historial.json` y `PRECIOS.md` solo si cambian. Son dos porque GitHub avisa de que puede retrasar o saltarse ejecuciones programadas (llegó a no lanzar ninguna en 14 horas). Si al subir choca con una actualización del PC, en los trozos en conflicto ganan los precios más recientes y se comprueba que el JSON sigue siendo válido. Cada ejecución completa guarda su hora en `src/data/meta.json`, y al publicar, `pages.yml` toma la hora de la última ejecución correcta, así que la cabecera de la web muestra cuándo se comprobaron los precios ("hace 12 minutos"). El punto se pone ámbar si la última comprobación tiene más de 3 horas.

**Disparador externo (cron-job.org):** como el `schedule` de GitHub no se llegó a lanzar nunca en este repositorio, un servicio gratuito, [cron-job.org](https://cron-job.org), pide a GitHub cada 30 minutos que ejecute `prices.yml`. Para configurarlo:

1. **Token de GitHub** (solo puede lanzar los workflows de este repositorio): *Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token*. Pon un nombre (`cron-job.org precios`), la caducidad más larga que permita, *Repository access → Only select repositories →* `catalogo-switch-2` y, en *Permissions*, **Actions: Read and write** (nada más). Copia el token: solo se muestra una vez.
2. **Tarea en cron-job.org** (*Create cronjob*):
   - URL: `https://api.github.com/repos/DavidGoRi/catalogo-switch-2/actions/workflows/prices.yml/dispatches`
   - Horario: cada 30 minutos (personalizado: minutos 7 y 37 de cada hora).
   - En *Advanced*: método **POST**; cabeceras `Authorization: Bearer <token>`, `Accept: application/vnd.github+json`, `X-GitHub-Api-Version: 2022-11-28` y `Content-Type: application/json`; cuerpo `{"ref":"main"}`.
   - Activa el aviso por correo si falla.
3. Pulsa *Test run*: debe responder **204** y aparecer una ejecución "workflow_dispatch" en la pestaña *Actions*.

Si dos ejecuciones coinciden, la segunda espera a que termine la primera (`concurrency`). Cuando caduque el token, cron-job.org empezará a recibir 401: genera otro y cámbialo en la cabecera.

Desde los servidores de GitHub, MediaMarkt y Wallapop responden con 403. Por eso hay también una actualización desde tu PC (abajo); un precio conservado solo lleva ⚠️ si es de otro día.

**Actualización desde tu PC:** `scripts/actualizar-local.ps1` hace lo mismo que el workflow desde tu conexión: consulta todas las tiendas y, si algo ha cambiado, hace commit y push (lo que vuelve a publicar la web). Trabaja en una **copia aparte** del repositorio (un `git worktree` en `%LOCALAPPDATA%\CatalogoSwitch2\copia-precios`, que crea la primera vez), nunca en tu carpeta: puedes seguir editando el proyecto mientras se ejecuta, que no tocará tus cambios. Si al subir choca con otra actualización, se pone encima (en los conflictos ganan sus precios, que son los más recientes). El cerrojo `.cache/actualizar-local.lock` guarda el PID y se ignora si ese proceso ya no existe. Deja un resumen en `.cache/actualizar-local.log`.

La lanza cada hora (en el minuto 47, para no coincidir con GitHub) la tarea programada de Windows `CatalogoSwitch2-precios`, solo con tu sesión iniciada y sin abrir ventanas. Tiene activado "ejecutar lo antes posible si se perdió una ejecución", así que al encender o reanudar el PC hace la que faltaba:

```powershell
# Crearla (ya está creada en este PC)
schtasks /Create /TN "CatalogoSwitch2-precios" /SC HOURLY /MO 1 /ST 21:47 /TR "conhost.exe --headless powershell.exe -NoProfile -ExecutionPolicy Bypass -File \"C:\Users\<usuario>\Documents\Switch2Catalogo\scripts\actualizar-local.ps1\""
# Recuperar ejecuciones perdidas y permitirla con batería
$t = Get-ScheduledTask -TaskName 'CatalogoSwitch2-precios'; $t.Settings.StartWhenAvailable = $true
$t.Settings.DisallowStartIfOnBatteries = $false; Set-ScheduledTask -InputObject $t
schtasks /Run /TN "CatalogoSwitch2-precios"      # lanzarla ahora
schtasks /Change /TN "CatalogoSwitch2-precios" /DISABLE   # pausarla
schtasks /Delete /TN "CatalogoSwitch2-precios" /F         # quitarla
```

### Historial y bajadas de precio

Cada consulta añade a `src/data/historial.json` un punto por juego y tipo (nuevo, usado, digital) cuando cambia el mejor precio, y guarda dos años. Con eso:

- `precios.minimos`: el precio más bajo registrado de cada tipo y su fecha. La ficha muestra una gráfica escalonada (con tabla) y avisa si el juego está en su mínimo.
- `precios.bajada`: si en los últimos 7 días el mejor precio nuevo o digital ha bajado al menos un 5 % (y 1 €) respecto a un precio que duró 6 horas o más. La tarjeta lleva la etiqueta "Bajada −X %" y se puede ordenar por "Mayor bajada de precio". El usado no cuenta porque es una mediana de anuncios y varía mucho.

El historial se descarga aparte (unos 6 kB comprimidos) solo al abrir una ficha.

### Chollos y avisos

La portada (sin filtros) muestra una fila **Chollos ahora**, de mayor a menor descuento, con tres tipos:

- **Bajada reciente**: `precios.bajada` (ver arriba).
- **Oferta eShop**: la eShop tiene el juego rebajado. Se guarda el precio normal en `precios.digital.precioNormal`, y la ficha lo indica en la tabla.
- **Mínimo histórico**: el precio actual (nuevo o digital) es el más bajo registrado y antes estuvo al menos un 5 % (y 1 €) más caro (`precios.minimos[tipo].maximo`).

Los mismos chollos se publican en **`feed.xml`** (RSS), enlazado en la cabecera. Se puede seguir con cualquier lector de RSS o con un bot de Telegram que lea feeds. Cada entrada cambia de identificador si baja otra vez el precio, así que el lector la muestra como nueva.

**Avisos en un canal de Telegram (opcional, gratis):**

1. En Telegram, abre @BotFather, envía `/newbot` y guarda el token que te da.
2. Crea un canal, añade el bot como administrador y anota su nombre (`@mi_canal`).
3. En GitHub, en *Settings → Secrets and variables → Actions*, crea los secretos `TELEGRAM_BOT_TOKEN` y `TELEGRAM_CHAT_ID` (el `@mi_canal`).

En cada publicación, `scripts/avisar-telegram.js` compara el feed nuevo con el que está en línea y envía solo los chollos que no estaban (máximo 10 por vez). Sin los secretos no hace nada. Para incluir eBay, añade las dos claves como *secrets* del repositorio.

## Despliegue

- **Netlify:** comando `npm run build`, carpeta `dist`. El archivo `public/_redirects` hace que las rutas `/juego/...` funcionen al recargar.
- **Vercel:** se detecta como proyecto Vite. `vercel.json` incluye la reescritura de rutas.
- **GitHub Pages:** si se publica en `https://usuario.github.io/<repo>/`, compila con la ruta base:

  ```bash
  BASE_PATH=/<repo>/ npm run build          # bash
  $env:BASE_PATH="/<repo>/"; npm run build  # PowerShell
  ```

  Publica la carpeta `dist` (por ejemplo, con la acción `actions/deploy-pages`). Tras compilar, `scripts/post-build.js` crea `dist/404.html` para que las fichas funcionen al recargar, una página `dist/juego/<id>/index.html` por juego y `dist/feed.xml`. Los enlaces absolutos del feed y de Open Graph usan `SITE_URL` (por defecto, la web publicada).

  Este repositorio ya lo hace solo con `.github/workflows/pages.yml`: compila, **pasa las pruebas** y publica en cada push a `main` y después de cada actualización de precios. Si una prueba falla, no se publica (la web anterior sigue en línea) y el informe queda como artefacto de la ejecución.

### Vista previa al compartir

Cada juego tiene su propia página estática con su título, una descripción con el precio y su portada en las etiquetas Open Graph. Al pegar un enlace `…/juego/<id>` en WhatsApp, Telegram, Discord o X se ve su tarjeta. La página carga la misma web, así que funciona igual.

### Web instalable y sin conexión

`public/manifest.webmanifest` y `public/sw.js` permiten instalarla ("Añadir a pantalla de inicio" en el móvil o el icono de instalar en Chrome/Edge). El *service worker* (solo en la versión publicada):

- páginas: primero la red y, sin conexión, la última copia;
- código y datos (`/assets/`, con hash en el nombre): desde la caché;
- portadas y capturas: la copia guardada y se renueva por detrás (máximo 400).

Sin conexión se ve el catálogo con los últimos precios descargados. Si cambias `sw.js` de forma que la caché antigua ya no sirva, sube `VERSION`. Los iconos se generan con `npm run iconos` desde `public/favicon.svg`.

## Pruebas

`tests/catalogo.spec.ts` comprueba con Playwright la web compilada en escritorio y en móvil: portada, filtros (sin "Multiplataforma"), búsqueda, ficha con historial y cierre con Esc, "Gratis", etiqueta multiplataforma, tema claro/oscuro, Open Graph, feed RSS, manifiesto e iconos.

```powershell
npx playwright install chromium   # la primera vez
npm run build
npm test
```

## Accesibilidad y animaciones

- Se puede usar entero con el teclado. Atajos: `/` enfoca el buscador; en la ficha, `←`/`→` cambian de juego y `Esc` la cierra; en el visor, las flechas pasan de captura.
- Todas las imágenes tienen texto alternativo y el contraste cumple WCAG AA en los dos temas.
- Las animaciones solo usan `transform` y `opacity`. Las imágenes se cargan de forma diferida (`loading="lazy"`).
- Si el sistema tiene activado **reducir movimiento** (`prefers-reduced-motion`), se quitan la inclinación, el fondo animado, el escalonado y el título letra a letra.

## Autor

<!-- author-section -->
Hecho por **David Gómez Rivas**, técnico de soporte IT y sistemas. **Disponible para trabajar** en soporte IT o administración de sistemas (presencial o remoto).

[![LinkedIn](https://img.shields.io/badge/LinkedIn-David_G%C3%B3mez_Rivas-0A66C2?logo=linkedin&logoColor=white)](https://www.linkedin.com/in/david-gomez-rivas-6026501b7/) [![Email](https://img.shields.io/badge/Email-david.gm.ri%40gmail.com-EA4335?logo=gmail&logoColor=white)](mailto:david.gm.ri@gmail.com) [![Ko-fi](https://img.shields.io/badge/Ko--fi-Ap%C3%B3yame-FF5E5B?logo=kofi&logoColor=white)](https://ko-fi.com/davidgmri)

Si te resulta útil, puedes [invitarme a un café en Ko-fi](https://ko-fi.com/davidgmri). Es totalmente opcional y la web seguirá siendo gratis.

<!-- requests-section -->
**¿Quieres que arregle o mejore algo?** Escríbeme a [david.gm.ri@gmail.com](mailto:david.gm.ri@gmail.com?subject=%5Bcatalogo-switch-2%5D%20) indicando **de qué repositorio** se trata (este es **catalogo-switch-2**) y **qué fallo, cambio o mejora** quieres que haga.

Más proyectos en [github.com/DavidGoRi](https://github.com/DavidGoRi).

## Aviso

Proyecto personal sin ánimo de lucro y no oficial. Nintendo Switch 2 y los nombres e imágenes de los juegos pertenecen a sus propietarios. Los precios son orientativos: se comprueban cada hora y cada uno enlaza a la tienda de donde sale.
