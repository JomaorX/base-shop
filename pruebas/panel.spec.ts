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

/**
 * Importar productos desde CSV: vista previa sin tocar nada, errores claros, creación con stock
 * y, al reimportar, cambio de precio y stock de las variantes por SKU.
 */
test("importar productos desde una hoja de cálculo", async ({ request }) => {
  const a = { Authorization: `Bearer ${await tokenAdmin(request)}` };
  const n = Date.now().toString(36);
  const handle = `prueba-import-${n}`;
  const csv = [
    "handle;titulo;descripcion;gama;opcion;valor;precio;sku;stock;estado",
    `${handle};Producto importado ${n};Creado por las pruebas;Importados;Formato;250 ml;12,50;IMP-${n}-250;7;borrador`,
    `${handle};;;;;1 L;29,90;IMP-${n}-1000;3;`,
  ].join("\n");

  // Plantilla y exportación descargan CSV.
  const plantilla = await request.get(`${BACKEND}/admin/importar/plantilla`, { headers: a });
  expect(plantilla.headers()["content-type"]).toContain("text/csv");
  expect(await plantilla.text()).toContain("handle;titulo");

  // Errores: precio mal escrito.
  const malo = await request.post(`${BACKEND}/admin/importar`, { headers: a, data: { csv: csv.replace("12,50", "doce"), probar: true } });
  expect(malo.status()).toBe(422);
  expect(JSON.stringify(await malo.json())).toContain("Precio «doce» no válido");

  // Vista previa: no crea nada.
  const previa = await (await request.post(`${BACKEND}/admin/importar`, { headers: a, data: { csv, probar: true } })).json();
  expect(previa.aplicado).toBe(false);
  expect(previa.plan.crear).toEqual([expect.objectContaining({ handle, variantes: 2, estado: "borrador", gama: "Importados" })]);

  // Importar de verdad.
  const hecho = await (await request.post(`${BACKEND}/admin/importar`, { headers: a, data: { csv } })).json();
  expect(hecho.aplicado).toBe(true);
  const { products } = await (await request.get(`${BACKEND}/admin/products?handle=${handle}&fields=id,title,status,*variants,*variants.prices,*collection`, { headers: a })).json();
  expect(products).toHaveLength(1);
  expect(products[0].status).toBe("draft");
  expect(products[0].collection.title).toBe("Importados");
  const precio = (sku: string) => products[0].variants.find((v: any) => v.sku === sku).prices.find((p: any) => p.currency_code === "eur").amount;
  expect(precio(`IMP-${n}-250`)).toBe(12.5);

  // Reimportar con otro precio y stock: solo cambia eso.
  const csv2 = csv.replace("12,50", "14,00").replace(";7;", ";20;");
  const previa2 = await (await request.post(`${BACKEND}/admin/importar`, { headers: a, data: { csv: csv2, probar: true } })).json();
  expect(previa2.plan.crear).toHaveLength(0);
  expect(previa2.plan.actualizar).toEqual([expect.objectContaining({ sku: `IMP-${n}-250`, precio: [12.5, 14], stock: [7, 20] })]);
  expect(previa2.plan.sin_cambios).toBe(1);
  expect((await (await request.post(`${BACKEND}/admin/importar`, { headers: a, data: { csv: csv2 } })).json()).aplicado).toBe(true);

  // La exportación refleja los cambios.
  const exportado = await (await request.get(`${BACKEND}/admin/importar/exportar`, { headers: a })).text();
  expect(exportado).toMatch(new RegExp(`;1 L;;;29,9;IMP-${n}-1000;3;`));
  expect(exportado).toMatch(new RegExp(`;250 ml;;;14;IMP-${n}-250;20;`));
  const again = await (await request.get(`${BACKEND}/admin/products?handle=${handle}&fields=*variants,*variants.prices`, { headers: a })).json();
  expect(again.products[0].variants.find((v: any) => v.sku === `IMP-${n}-250`).prices.find((p: any) => p.currency_code === "eur").amount).toBe(14);

  // Limpieza: el producto de prueba no se queda en el catálogo.
  await request.delete(`${BACKEND}/admin/products/${products[0].id}`, { headers: a });
});

/** La guía de uso está dentro del panel, por apartados, con enlace a cada página. */
test("guía del panel: apartados y enlaces", async ({ page }) => {
  await page.goto(`${BACKEND}/app/login`);
  await page.locator("input[name=email]").fill(process.env.ADMIN_EMAIL || "admin@ejemplo.com");
  await page.locator("input[name=password]").fill(process.env.ADMIN_PASSWORD || "cambiar-esto");
  await page.locator("button[type=submit]").click();
  await page.waitForURL(/\/app(?!\/login)/);
  await page.goto(`${BACKEND}/app/guia#devoluciones`);
  await expect(page.getByRole("heading", { name: "Devoluciones y cancelaciones" })).toBeVisible();
  await page.getByRole("navigation", { name: "Apartados de la guía" }).getByRole("button", { name: "Importar desde Excel" }).click();
  await expect(page.getByRole("heading", { name: "Importar desde Excel" })).toBeVisible();
  await expect(page.getByText("Descargar plantilla").first()).toBeVisible();
  await page.getByRole("link", { name: "Ir a Importar productos" }).click();
  await expect(page).toHaveURL(/\/app\/importar/);
});

/** Barra de arriba a la derecha: buscador Ctrl+K (páginas y pedidos), favoritos y guía. */
test("barra del panel: Ctrl+K, favoritos y guía", async ({ page }) => {
  await page.goto(`${BACKEND}/app/login`);
  await page.locator("input[name=email]").fill(process.env.ADMIN_EMAIL || "admin@ejemplo.com");
  await page.locator("input[name=password]").fill(process.env.ADMIN_PASSWORD || "cambiar-esto");
  await page.locator("button[type=submit]").click();
  await page.waitForURL(/\/app(?!\/login)/);
  const barra = page.getByRole("toolbar", { name: "Atajos del panel" });
  await expect(barra).toBeVisible();

  // Ctrl+K → buscar una página y abrirla.
  await page.keyboard.press("Control+k");
  const buscador = page.getByRole("dialog", { name: "Buscar en el panel" });
  await expect(buscador).toBeVisible();
  await buscador.getByRole("textbox").fill("stock bajo");
  await expect(buscador.getByRole("option", { name: /Stock bajo/ }).first()).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/app\/stock/);
  await expect(page.getByRole("heading", { name: "Stock bajo" })).toBeVisible();

  // Favoritos: añadir esta página, sale en la lista y se guarda en el usuario.
  await barra.getByRole("button", { name: /Favoritos/ }).click();
  // Si un intento anterior la dejó en favoritos, se quita primero.
  const quitar = page.getByText("Quitar esta página de favoritos");
  if (await quitar.isVisible()) await quitar.click();
  await page.getByText("Añadir esta página a favoritos").click();
  await expect(page.getByRole("menuitem", { name: /Stock bajo/ })).toBeVisible();
  // Se guarda en el usuario (en segundo plano: se espera a que llegue).
  await expect
    .poll(() => page.evaluate(() => fetch("/admin/users/me", { credentials: "include" }).then((r) => r.json()).then((d) => d.user?.metadata?.favoritos)), { timeout: 10000 })
    .toEqual(expect.arrayContaining([expect.objectContaining({ ruta: "/stock" })]));
  await page.getByText("Quitar esta página de favoritos").click();
  await expect(page.getByRole("menuitem", { name: /Stock bajo/ })).toHaveCount(0);

  // Guía.
  await page.keyboard.press("Escape");
  await page.locator("body").click({ position: { x: 5, y: 400 } });
  await barra.getByRole("button", { name: /Guía/ }).click();
  await expect(page).toHaveURL(/\/app\/guia/);
});
