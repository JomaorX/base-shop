import { test, expect } from "@playwright/test";
import { BACKEND, PAIS, envWeb, tokenAdmin } from "./ayuda";

/**
 * Cesta abandonada: alguien deja su email en el pago y no compra. Aparece en el panel
 * (Cestas abandonadas), se le puede mandar el recordatorio una sola vez, y el enlace del
 * email le devuelve su cesta en la tienda.
 */
test("cesta abandonada: aparece en el panel, se avisa una vez y el enlace la recupera", async ({ page, request }) => {
  const clave = envWeb("PUBLIC_MEDUSA_PUBLISHABLE_KEY")!;
  const h = { "x-publishable-api-key": clave };
  const { regions } = await (await request.get(`${BACKEND}/store/regions`, { headers: h })).json();
  const region = regions.find((r: any) => r.countries?.some((c: any) => c.iso_2 === PAIS)) ?? regions[0];
  const { products } = await (
    await request.get(`${BACKEND}/store/products?limit=20&fields=title,*variants,+variants.inventory_quantity&region_id=${region.id}`, { headers: h })
  ).json();
  // Un producto con stock (otras pruebas pueden haber agotado alguno).
  const producto = products.find((p: any) => p.variants.some((v: any) => v.inventory_quantity > 1));
  const variante = producto.variants.find((v: any) => v.inventory_quantity > 1);
  const email = `abandono-${Date.now()}@ejemplo.com`;

  // Una cesta con un producto y el email puesto, sin pagar.
  const { cart } = await (await request.post(`${BACKEND}/store/carts`, { headers: h, data: { region_id: region.id, email } })).json();
  const conArticulo = await request.post(`${BACKEND}/store/carts/${cart.id}/line-items`, { headers: h, data: { variant_id: variante.id, quantity: 1 } });
  expect(conArticulo.ok(), await conArticulo.text()).toBeTruthy();

  // En el panel (sin esperar las 2 horas: minutos=0).
  const token = await tokenAdmin(request);
  const a = { Authorization: `Bearer ${token}` };
  const lista = await (await request.get(`${BACKEND}/admin/cestas?minutos=0`, { headers: a })).json();
  const mia = lista.cestas.find((c: any) => c.id === cart.id);
  expect(mia, "la cesta debería salir en Cestas abandonadas").toBeTruthy();
  expect(mia.email).toBe(email);
  expect(mia.articulos).toBe(1);
  expect(mia.avisada).toBeNull();

  // Recordatorio: la primera vez sí, la segunda no.
  expect((await request.post(`${BACKEND}/admin/cestas/${cart.id}/avisar`, { headers: a })).ok()).toBeTruthy();
  const otra = await request.post(`${BACKEND}/admin/cestas/${cart.id}/avisar`, { headers: a });
  expect(otra.status()).toBe(409);
  const tras = await (await request.get(`${BACKEND}/admin/cestas?minutos=0`, { headers: a })).json();
  expect(tras.cestas.find((c: any) => c.id === cart.id).avisada).toBeTruthy();

  // El enlace del email lleva al pago con esa cesta.
  await page.goto(`/${PAIS}/recuperar?cesta=${cart.id}`);
  await expect(page).toHaveURL(new RegExp(`/${PAIS}/checkout`));
  await expect(page.getByText(producto.title).first()).toBeVisible({ timeout: 15_000 });
});

/** Stock bajo: el panel lista lo agotado o con pocas unidades, con el umbral que se pida. */
test("stock bajo: lista las variantes por debajo del mínimo", async ({ request }) => {
  const a = { Authorization: `Bearer ${await tokenAdmin(request)}` };
  const normal = await (await request.get(`${BACKEND}/admin/stock`, { headers: a })).json();
  expect(normal.minimo).toBeGreaterThanOrEqual(0);
  for (const f of normal.filas) expect(f.disponible).toBeLessThanOrEqual(f.minimo);
  // Con un umbral enorme salen todas las variantes con inventario, y las agotadas primero.
  const todo = await (await request.get(`${BACKEND}/admin/stock?minimo=100000`, { headers: a })).json();
  expect(todo.filas.length).toBeGreaterThan(normal.filas.length - 1);
  expect(todo.filas.length).toBeGreaterThanOrEqual(10);
  const primeraConStock = todo.filas.findIndex((f: any) => !f.agotado);
  expect(todo.filas.slice(primeraConStock).every((f: any) => !f.agotado)).toBeTruthy();
});
