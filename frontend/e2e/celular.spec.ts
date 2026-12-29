import { expect, Page, test } from '@playwright/test';

import { abrirCajaSiHaceFalta, administrador, clienteNuevo, iniciarSesion, registrar, revisarAccesibilidad } from './apoyo';

// En un celular (proyecto «celular» de playwright.config.ts): la tienda entra en el ancho y se puede comprar
async function sinScrollHorizontal(page: Page): Promise<void> {
  const desborde = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(desborde).toBeLessThanOrEqual(0);
}

test('el catálogo y el producto entran en el ancho del celular', async ({ page }) => {
  await page.goto('/catalogo');
  await expect(page.locator('app-tarjeta-producto')).toHaveCount(3);
  await sinScrollHorizontal(page);
  await revisarAccesibilidad(page);

  await page.locator('app-tarjeta-producto').filter({ hasText: 'Pala de punta' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Pala de punta' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Agregar al carrito' })).toBeVisible();
  await sinScrollHorizontal(page);
  await revisarAccesibilidad(page);
});

// HU-09 RF-23 a RF-25: el encabezado medía 227 px y el primer precio de la portada quedaba fuera de la vista
test('en el celular, «Cerrar sesión» está en «Mis datos» y el encabezado sigue bajo con la sesión iniciada', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Iniciar sesión' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Crear cuenta' })).toBeHidden();

  await registrar(page, clienteNuevo());
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Cerrar sesión' })).toBeHidden();
  expect((await page.locator('app-root > header').boundingBox())!.height).toBeLessThan(160);

  await page.getByRole('link', { name: /^Mis datos de/ }).click();
  await page.getByRole('button', { name: 'Cerrar sesión' }).click();
  await expect(page).toHaveURL(/\/inicio-sesion$/);
});

test('los productos entran en la primera vista y los filtros se ven plegados', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('app-tarjeta-producto').first()).toBeVisible();
  expect((await page.locator('app-root > header').boundingBox())!.height).toBeLessThan(160);
  await expect(page.locator('app-tarjeta-producto app-precio').first()).toBeInViewport();
  // El título de la primera sección ya está en el cartel: queda solo para los lectores de pantalla
  const titulo = page.locator('app-carrusel h2').first();
  await expect(titulo).toBeAttached();
  expect((await titulo.boundingBox())!.width).toBeLessThan(2);

  await page.goto('/catalogo?categoria=1&marca=Truper&precioMin=1&precioMax=9999&disponibles=true');
  await expect(page.getByRole('button', { name: 'Filtros (4)' })).toBeVisible();
  await sinScrollHorizontal(page);

  await page.goto('/catalogo?disponibles=true');
  await expect(page.getByRole('button', { name: 'Filtros (1)' })).toBeVisible();
  await revisarAccesibilidad(page);
  await page.getByRole('button', { name: 'Filtros (1)' }).click();
  await page.getByRole('button', { name: /^Ver \d+ productos?$/ }).click();
  await expect(page.locator('app-tarjeta-producto').first()).toBeInViewport();
  await page.getByRole('button', { name: 'Quitar Solo disponibles' }).click();
  await expect(page).toHaveURL(/\/catalogo$/);
});

// Se detenía demasiado arriba. En una pantalla baja: con 3 productos la portada es corta y, si no, llega antes al final
test('al tocar una sección en la cinta, queda justo debajo del letrero', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 420 });
  await page.goto('/');
  await page.locator('.cinta button').nth(1).click();
  await expect
    .poll(async () => {
      const placa = (await page.locator('.secciones > .placa').nth(1).boundingBox())!;
      const letrero = (await page.locator('.letrero').boundingBox())!;
      return Math.round(placa.y - letrero.y - letrero.height);
    })
    .toBeLessThan(30);
});

// Defecto de HU-10 (28/12/2026): volvía arriba, porque la lista llega después
test('al volver de un producto, el catálogo sigue donde estaba', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 420 });
  await page.route('**/api/productos', async (ruta) => {
    await new Promise((listo) => setTimeout(listo, 500));
    await ruta.continue();
  });
  const tarjetas = page.locator('app-tarjeta-producto');
  const posicion = () => page.evaluate(() => Math.round(window.scrollY));
  await page.goto('/catalogo');
  await expect(tarjetas).toHaveCount(3);
  await tarjetas.last().scrollIntoViewIfNeeded();
  const antes = await posicion();
  expect(antes).toBeGreaterThan(100);

  await tarjetas.last().click();
  await expect(page).toHaveURL(/\/producto\//);
  await expect.poll(posicion).toBe(0);
  await page.goBack();

  await expect(tarjetas).toHaveCount(3);
  await expect.poll(posicion).toBe(antes);
});

test('desde el celular se registra y agrega al carrito', async ({ page }) => {
  await registrar(page, clienteNuevo());

  await page.goto('/catalogo');
  await page.locator('app-tarjeta-producto').filter({ hasText: 'Pala de punta' }).click();
  await page.getByRole('button', { name: 'Agregar al carrito' }).click();
  await expect(page.getByText('Se agregó al carrito.')).toBeVisible();

  await page.getByRole('link', { name: 'Ver carrito' }).click();
  await expect(page.locator('.linea')).toHaveCount(1);
  await expect(page.getByText('Verifique su correo para confirmar el pedido.')).toBeVisible();
  await sinScrollHorizontal(page);
});

// HU-23: en el mostrador también se vende desde un celular: «Nueva venta» y el comprobante entran en el ancho
test('desde el celular se vende en el mostrador', async ({ page }) => {
  const { correo, contrasena } = administrador();
  await iniciarSesion(page, correo, contrasena);

  await abrirCajaSiHaceFalta(page);
  await sinScrollHorizontal(page);
  await revisarAccesibilidad(page);

  await page.goto('/ventas/nueva');
  await page.getByLabel('Buscar producto').fill('martillo');
  await page.locator('button.resultado').filter({ hasText: 'Martillo de uña' }).click();
  await expect(page.locator('.linea')).toHaveCount(1);
  await sinScrollHorizontal(page);
  await revisarAccesibilidad(page);

  await page.getByLabel('Recibido en efectivo (Bs)').fill('100');
  await page.getByRole('button', { name: 'Cobrar en efectivo' }).click();
  await expect(page.locator('.ticket')).toContainText('No válido como factura');
  await sinScrollHorizontal(page);
  await revisarAccesibilidad(page);
});

