import { test, expect } from "@playwright/test";
import { BACKEND, PAIS, anadirPrimerProducto, pagar, rellenarEnvio, tokenAdmin, vigilarErrores } from "./ayuda";

/**
 * Compra completa en un móvil (Pixel 7): menú, ficha, cesta lateral, pago y confirmación,
 * con el dedo y en pantalla estrecha. Se ejecuta en el proyecto «movil».
 */
test("compra completa en el móvil", async ({ page, request }) => {
  const errores = vigilarErrores(page);

  // El menú del móvil lleva al catálogo.
  await page.goto(`/${PAIS}`);
  await page.getByRole("button", { name: /Abrir menú|Menú/ }).first().tap();
  await expect(page.getByRole("link", { name: /relojes/i }).first()).toBeVisible();

  await anadirPrimerProducto(page);
  // La cesta lateral ocupa la pantalla y deja seguir al pago.
  const tramitar = page.getByRole("link", { name: "Tramitar pedido" });
  await expect(tramitar).toBeInViewport();
  await tramitar.tap();

  await rellenarEnvio(page);
  const id = await pagar(page);
  expect(id).toMatch(/^order_/);
  await expect(page.getByRole("heading", { name: /Gracias/ })).toBeVisible();

  // Nada se sale de la pantalla por los lados.
  const ancho = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(ancho, "la página de confirmación no debe tener scroll horizontal").toBeLessThanOrEqual(1);

  const token = await tokenAdmin(request);
  const r = await request.get(`${BACKEND}/admin/orders/${id}?fields=id,email`, { headers: { Authorization: `Bearer ${token}` } });
  expect(r.ok()).toBeTruthy();
  expect(errores).toEqual([]);
});
