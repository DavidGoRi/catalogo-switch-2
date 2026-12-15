import { expect, test } from '@playwright/test'

const tarjetas = (page: import('@playwright/test').Page) => page.locator('#catalogo a[href*="/juego/"]')

test('la portada muestra el catálogo, la hora de los precios y los chollos', async ({ page }) => {
  await page.goto('./')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Nintendo Switch 2')
  await expect(tarjetas(page).first()).toBeVisible()
  expect(await tarjetas(page).count()).toBeGreaterThan(20)
  await expect(page.getByText(/Precios comprobados/)).toBeVisible()
  await expect(page.getByRole('link', { name: /Avisos de chollos/ })).toHaveAttribute('href', /feed\.xml$/)
  const chollos = page.getByRole('region', { name: /Chollos ahora/ })
  if (await chollos.count()) await expect(chollos.getByRole('link').first()).toContainText('%')
})

test('el filtro de tipo deja solo exclusivos y no ofrece «Multiplataforma»', async ({ page }) => {
  await page.goto('./')
  const tipo = page.getByRole('radiogroup', { name: 'Tipo de juego' })
  await expect(tipo.getByRole('radio')).toHaveText(['Todos', 'Exclusivos', 'Switch 2 Edition'])
  await tipo.getByRole('radio', { name: 'Exclusivos' }).click()
  await expect(page).toHaveURL(/tipo=exclusivos/)
  // Las tarjetas que salen se animan un momento: se espera a que solo queden exclusivos
  await expect
    .poll(async () => {
      const etiquetas = await tarjetas(page).evaluateAll(as => as.map(a => a.getAttribute('aria-label') ?? ''))
      return etiquetas.length > 0 && etiquetas.every(e => e.includes('. Exclusivo'))
    }, { timeout: 10_000 })
    .toBe(true)
})

test('la búsqueda encuentra un juego por su nombre', async ({ page }) => {
  await page.goto('./')
  await page.locator('#buscador').fill('mario kart')
  await expect(tarjetas(page).filter({ hasText: 'Mario Kart World' })).toBeVisible()
})

test('la ficha muestra precios e historial y se cierra con Escape', async ({ page }) => {
  await page.goto('juego/mario-kart-world')
  const ficha = page.getByRole('dialog')
  await expect(ficha.getByRole('heading', { name: 'Mario Kart World' })).toBeVisible()
  await expect(ficha.getByRole('table').first()).toBeVisible()
  await expect(ficha.locator('#titulo-historial')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page).not.toHaveURL(/\/juego\//)
})

test('un juego gratuito muestra «Gratis» en digital', async ({ page }) => {
  await page.goto('juego/asphalt-legends')
  await expect(page.getByRole('dialog').getByText('Gratis').first()).toBeVisible()
})

test('un juego multiplataforma lo indica en la ficha', async ({ page }) => {
  await page.goto('juego/assassins-creed-shadows')
  const ficha = page.getByRole('dialog')
  await expect(ficha.getByText('Multiplataforma').first()).toBeVisible()
  await expect(ficha.getByText('Juego de Switch 2')).toBeVisible()
})

test('el botón de tema cambia entre oscuro y claro', async ({ page }) => {
  await page.goto('./')
  await expect(page.locator('html')).toHaveClass(/dark/)
  await page.getByRole('button', { name: 'Activar modo claro' }).click()
  await expect(page.locator('html')).not.toHaveClass(/dark/)
})

test('cada juego tiene su vista previa para compartir (Open Graph)', async ({ request }) => {
  const html = await (await request.get('juego/mario-kart-world/')).text()
  expect(html).toContain('<meta property="og:title" content="Mario Kart World"')
  expect(html).toMatch(/<meta property="og:image" content="https:\/\//)
  expect(html.match(/property="og:title"/g)).toHaveLength(1)
})

test('el feed RSS es válido y enlaza a las fichas', async ({ request }) => {
  const r = await request.get('feed.xml')
  expect(r.ok()).toBeTruthy()
  const xml = await r.text()
  expect(xml).toContain('<rss version="2.0"')
  expect(xml).toMatch(/<channel>[\s\S]*<\/channel>/)
  for (const link of xml.match(/<item>[\s\S]*?<link>([^<]+)<\/link>/g) ?? []) expect(link).toContain('/juego/')
})

test('la web se puede instalar: manifiesto, iconos y service worker', async ({ request }) => {
  const manifiesto = await (await request.get('manifest.webmanifest')).json()
  expect(manifiesto.display).toBe('standalone')
  for (const icono of manifiesto.icons) expect((await request.get(icono.src)).ok()).toBeTruthy()
  expect((await request.get('sw.js')).ok()).toBeTruthy()
})
