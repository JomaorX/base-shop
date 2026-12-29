import { expect } from "@playwright/test";
import { BACKEND, PAIS, envWeb, tokenAdmin, test } from "./ayuda";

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

/** Selector de tienda de la barra: filtra productos, pedidos y las páginas propias del panel. */
test("selector de tienda: el panel muestra solo lo de la tienda elegida", async ({ page, request }) => {
  const token = await tokenAdmin(request);
  const h = { Authorization: `Bearer ${token}` };
  const { sales_channels } = await (await request.get(`${BACKEND}/admin/sales-channels?limit=50&fields=id,name`, { headers: h })).json();
  // Productos de cada tienda, para comparar.
  const productosDe = async (id: string) =>
    ((await (await request.get(`${BACKEND}/admin/products?limit=500&fields=id&sales_channel_id=${id}`, { headers: h })).json()).products as any[]).map((p) => p.id);
  const conProductos: { id: string; name: string; productos: string[] }[] = [];
  for (const c of sales_channels) {
    const productos = await productosDe(c.id);
    if (productos.length) conProductos.push({ ...c, productos });
  }
  test.skip(conProductos.length < 2, "Hace falta más de una tienda con productos");
  const tienda = conProductos.find((c) => c.productos.length <= 20) ?? conProductos[0];

  // Las API de las páginas propias filtran con ?canal=.
  const stock = await (await request.get(`${BACKEND}/admin/stock?minimo=1000&canal=${tienda.id}`, { headers: h })).json();
  expect(stock.filas.length).toBeGreaterThan(0);
  for (const f of stock.filas) expect(tienda.productos).toContain(f.product_id);
  const todo = await (await request.get(`${BACKEND}/admin/stock?minimo=1000`, { headers: h })).json();
  expect(todo.filas.length).toBeGreaterThan(stock.filas.length);
  for (const ruta of ["cestas", "devoluciones", "resenas", "lista-espera", "facturas"]) {
    expect((await request.get(`${BACKEND}/admin/${ruta}?canal=${tienda.id}`, { headers: h })).ok(), ruta).toBeTruthy();
  }

  // En el panel: elegir la tienda arriba.
  await page.goto(`${BACKEND}/app/login`);
  await page.locator("input[name=email]").fill(process.env.ADMIN_EMAIL || "admin@ejemplo.com");
  await page.locator("input[name=password]").fill(process.env.ADMIN_PASSWORD || "cambiar-esto");
  await page.locator("button[type=submit]").click();
  await page.waitForURL(/\/app(?!\/login)/);
  const barra = page.getByRole("toolbar", { name: "Atajos del panel" });
  try {
    await page.goto(`${BACKEND}/app/products`);
    await barra.getByRole("button", { name: /^Tienda:/ }).click();
    await page.getByRole("menuitemradio", { name: tienda.name }).click();
    await expect(barra.getByRole("button", { name: `Tienda: ${tienda.name}` })).toBeVisible();

    // Productos: Medusa filtra por el canal de venta.
    await expect(page).toHaveURL(new RegExp(`sales_channel_id=${tienda.id}`));
    await expect(page.locator("tbody tr")).toHaveCount(tienda.productos.length);

    // Pedidos: también, al entrar.
    await page.getByRole("link", { name: "Orders" }).or(page.getByRole("link", { name: "Pedidos" })).first().click();
    await expect(page).toHaveURL(new RegExp(`/orders\\?.*sales_channel_id=${tienda.id}`));

    // Stock bajo: solo productos de esa tienda.
    await page.goto(`${BACKEND}/app/stock`);
    await page.locator("#minimo").fill("1000");
    await expect(page.locator("tbody tr")).toHaveCount(stock.filas.length);

    // Volver a todas: el filtro se quita.
    await page.goto(`${BACKEND}/app/products`);
    await expect(page).toHaveURL(new RegExp(`sales_channel_id=${tienda.id}`));
    await barra.getByRole("button", { name: /^Tienda:/ }).click();
    await page.getByRole("menuitemradio", { name: "Todas las tiendas" }).click();
    await expect(page).not.toHaveURL(/sales_channel_id=/);
    await expect(barra.getByRole("button", { name: "Tienda: todas" })).toBeVisible();
  } finally {
    // Deja el panel en «todas» para el resto de pruebas.
    await page.evaluate(() => localStorage.removeItem("bp-tienda")).catch(() => {});
    const { user } = await (await request.get(`${BACKEND}/admin/users/me`, { headers: h })).json();
    await request.post(`${BACKEND}/admin/users/${user.id}`, { headers: h, data: { metadata: { ...(user.metadata || {}), tienda: null } } });
  }
});

/** Ficha de cosmético: se importa desde el Excel, se actualiza al reimportar y se edita en el producto. */
test("ficha de cosmético: importar, reimportar y editar en el panel", async ({ page, request }) => {
  const a = { Authorization: `Bearer ${await tokenAdmin(request)}` };
  const { sales_channels } = await (await request.get(`${BACKEND}/admin/sales-channels?limit=50&fields=id,name,metadata`, { headers: a })).json();
  const ondas = sales_channels.find((c: any) => c.metadata?.tienda === "ondas");
  test.skip(!ondas, "No está la tienda de cosméticos Ondas");
  expect(ondas.metadata.cosmetico).toBe(true);

  const n = Date.now().toString(36);
  const handle = `prueba-cosmetico-${n}`;
  const cab = "handle;titulo;opcion;valor;precio;sku;stock;estado;marca;modo_uso;ingredientes;precauciones;pao;responsable;origen";
  const csv = [cab, `${handle};Champú de prueba ${n};Formato;250 ml;9,90;COS-${n};5;borrador;Marca Prueba;Aplicar y aclarar.;Aqua, Glycerin.;Uso externo.;12 meses;Prueba SL, Calle 1, Madrid;España`].join("\n");
  const hecho = await (await request.post(`${BACKEND}/admin/importar`, { headers: a, data: { csv, tienda: "ondas" } })).json();
  expect(hecho.aplicado, JSON.stringify(hecho.plan?.errores)).toBe(true);
  const leer = async () => (await (await request.get(`${BACKEND}/admin/products?handle=${handle}&fields=id,metadata`, { headers: a })).json()).products[0];
  let p = await leer();
  try {
    expect(p.metadata.marca).toBe("Marca Prueba");
    expect(p.metadata.cosmetico).toEqual({ modo_uso: "Aplicar y aclarar.", ingredientes: "Aqua, Glycerin.", precauciones: "Uso externo.", pao: "12 meses", responsable: "Prueba SL, Calle 1, Madrid", origen: "España" });

    // Reimportar solo con ingredientes nuevos: cambia eso y lo demás se queda (las celdas vacías no borran).
    const csv2 = [cab, `${handle};;;250 ml;9,90;COS-${n};5;;;;Aqua, Glycerin, Parfum.;;;;`].join("\n");
    const previa = await (await request.post(`${BACKEND}/admin/importar`, { headers: a, data: { csv: csv2, tienda: "ondas", probar: true } })).json();
    expect(previa.plan.fichas).toEqual([{ handle, campos: ["Ingredientes (INCI)"] }]);
    expect((await (await request.post(`${BACKEND}/admin/importar`, { headers: a, data: { csv: csv2, tienda: "ondas" } })).json()).aplicado).toBe(true);
    p = await leer();
    expect(p.metadata.cosmetico.ingredientes).toBe("Aqua, Glycerin, Parfum.");
    expect(p.metadata.cosmetico.pao).toBe("12 meses");

    // La exportación lleva las columnas de la ficha.
    const exportado = await (await request.get(`${BACKEND}/admin/importar/exportar?tienda=ondas`, { headers: a })).text();
    expect(exportado.split(/\r?\n/)[0]).toContain(";marca;modo_uso;ingredientes;precauciones;pao;responsable;origen");
    expect(exportado).toContain("Aqua, Glycerin, Parfum.");

    // En el panel: la ficha se ve en el producto y se edita.
    await page.goto(`${BACKEND}/app/login`);
    await page.locator("input[name=email]").fill(process.env.ADMIN_EMAIL || "admin@ejemplo.com");
    await page.locator("input[name=password]").fill(process.env.ADMIN_PASSWORD || "cambiar-esto");
    await page.locator("button[type=submit]").click();
    await page.waitForURL(/\/app(?!\/login)/);
    await page.goto(`${BACKEND}/app/products/${p.id}`);
    const ficha = page.locator("[data-ficha-cosmetica]");
    await expect(ficha.getByText("Ficha de cosmético")).toBeVisible();
    await expect(ficha.getByText("Completa")).toBeVisible();
    await ficha.getByRole("button", { name: "Editar" }).click();
    await ficha.getByLabel("Duración una vez abierto").fill("6 meses");
    await ficha.getByLabel("Persona responsable").fill("");
    await ficha.getByRole("button", { name: "Guardar" }).click();
    await expect(ficha.getByText("Incompleta")).toBeVisible();
    await expect(ficha.getByText("Falta: Persona responsable.")).toBeVisible();
    p = await leer();
    expect(p.metadata.cosmetico.pao).toBe("6 meses");
    expect(p.metadata.cosmetico.responsable).toBeUndefined();
    expect(p.metadata.marca).toBe("Marca Prueba");
  } finally {
    await request.delete(`${BACKEND}/admin/products/${p.id}`, { headers: a });
  }
});

test("crea tu set: niveles por tienda en el panel, y la web los aplica", async ({ page, request }) => {
  const token = await tokenAdmin(request);
  const headers = { Authorization: `Bearer ${token}` };
  const leer = async () => (await (await request.get(`${BACKEND}/admin/sets`, { headers })).json()).tiendas as { canal: string; nombre: string; niveles: any[] }[];
  const ondas = (await leer()).find((t) => t.nombre.startsWith("Ondas"));
  test.skip(!ondas, "La tienda Ondas no está creada");
  const original = [{ unidades: 3, porcentaje: 10 }, { unidades: 5, porcentaje: 15 }];
  const guardar = (niveles: any[]) => request.post(`${BACKEND}/admin/sets`, { headers, data: { canal: ondas!.canal, niveles } });
  try {
    expect((await guardar(original)).ok()).toBeTruthy();
    // Con más productos, el descuento no puede ser menor.
    const mal = await guardar([{ unidades: 3, porcentaje: 10 }, { unidades: 5, porcentaje: 8 }]);
    expect(mal.status()).toBe(400);
    expect((await mal.json()).message).toContain("el descuento tiene que ser mayor");

    await page.goto(`${BACKEND}/app/login`);
    await page.locator("input[name=email]").fill(process.env.ADMIN_EMAIL || "admin@ejemplo.com");
    await page.locator("input[name=password]").fill(process.env.ADMIN_PASSWORD || "cambiar-esto");
    await page.locator("button[type=submit]").click();
    await page.waitForURL(/\/app(?!\/login)/);
    await page.goto(`${BACKEND}/app/sets`);
    const caja = page.locator("[data-sets-tienda^='Ondas']");
    await expect(caja.getByLabel("Desde (productos)")).toHaveCount(2);
    await caja.getByLabel("Descuento (%)").nth(1).fill("20");
    await caja.getByRole("button", { name: "Guardar" }).click();
    await expect.poll(async () => (await leer()).find((t) => t.nombre.startsWith("Ondas"))!.niveles).toEqual([original[0], { unidades: 5, porcentaje: 20 }]);
    if (process.env.CAPTURAS) await page.screenshot({ path: `${process.env.CAPTURAS}/sets.png` });
  } finally {
    await guardar(original);
  }
  expect((await leer()).find((t) => t.nombre.startsWith("Ondas"))!.niveles).toEqual(original);
});

test("regalo por importe y preguntas de un producto, desde el panel", async ({ page, request }) => {
  const headers = { Authorization: `Bearer ${await tokenAdmin(request)}` };
  const leer = async () => ((await (await request.get(`${BACKEND}/admin/regalo`, { headers })).json()).tiendas as any[]).find((t) => t.nombre.startsWith("Ondas"));
  const antes = await leer();
  test.skip(!antes?.regalo, "La tienda Ondas no tiene regalo");
  const { products } = await (await request.get(`${BACKEND}/admin/products?handle=aceite-argan&fields=id,metadata`, { headers })).json();
  try {
    await page.goto(`${BACKEND}/app/login`);
    await page.locator("input[name=email]").fill(process.env.ADMIN_EMAIL || "admin@ejemplo.com");
    await page.locator("input[name=password]").fill(process.env.ADMIN_PASSWORD || "cambiar-esto");
    await page.locator("button[type=submit]").click();
    await page.waitForURL(/\/app(?!\/login)/);
    await page.goto(`${BACKEND}/app/regalo`);
    const caja = page.locator("[data-regalo-tienda^='Ondas']");
    await expect(caja.getByText("Activo")).toBeVisible();
    await caja.getByLabel("Desde (€)").fill("62,50");
    await caja.getByRole("button", { name: "Guardar" }).click();
    await expect.poll(async () => (await leer()).regalo.desde).toBe(62.5);
    if (process.env.CAPTURAS) await page.screenshot({ path: `${process.env.CAPTURAS}/regalo.png` });
    await caja.getByRole("button", { name: "Quitar regalo" }).click();
    await expect(caja.getByText("Sin regalo")).toBeVisible();
    expect((await leer()).regalo).toBeNull();

    await page.goto(`${BACKEND}/app/products/${products[0].id}`);
    const faq = page.locator("[data-preguntas-producto]");
    await faq.getByRole("button", { name: "Añadir", exact: true }).click();
    await faq.getByLabel("Pregunta 1", { exact: true }).fill("¿Engrasa?");
    await faq.getByLabel("Respuesta 1").fill("No, con dos gotas.");
    if (process.env.CAPTURAS) await faq.screenshot({ path: `${process.env.CAPTURAS}/faq.png` });
    await faq.getByRole("button", { name: "Guardar" }).click();
    await expect(faq.getByRole("button", { name: "Editar" })).toBeVisible();
    await expect(faq.getByText("No, con dos gotas.")).toBeVisible();
    const { product } = await (await request.get(`${BACKEND}/admin/products/${products[0].id}?fields=id,metadata`, { headers })).json();
    expect(product.metadata.preguntas).toEqual([{ p: "¿Engrasa?", r: "No, con dos gotas." }]);
    expect(product.metadata.marca).toBe(products[0].metadata.marca);
  } finally {
    await request.post(`${BACKEND}/admin/regalo`, { headers, data: { canal: antes.canal, regalo: { variante: antes.regalo.variante, desde: 50 } } });
    await request.post(`${BACKEND}/admin/products/${products[0].id}`, { headers, data: { metadata: { ...products[0].metadata, preguntas: "" } } });
  }
});

test("extras de la ficha (medidores, pasos y va bien con), desde el panel", async ({ page, request }) => {
  const headers = { Authorization: `Bearer ${await tokenAdmin(request)}` };
  const { products } = await (await request.get(`${BACKEND}/admin/products?handle=champu-diario&fields=id,metadata`, { headers })).json();
  test.skip(!products[0], "La tienda Contrapelo no está creada");
  const url = `${BACKEND}/admin/products/${products[0].id}`;
  try {
    await page.goto(`${BACKEND}/app/login`);
    await page.locator("input[name=email]").fill(process.env.ADMIN_EMAIL || "admin@ejemplo.com");
    await page.locator("input[name=password]").fill(process.env.ADMIN_PASSWORD || "cambiar-esto");
    await page.locator("button[type=submit]").click();
    await page.waitForURL(/\/app(?!\/login)/);
    await page.goto(`${BACKEND}/app/products/${products[0].id}`);
    const caja = page.locator("[data-extras-ficha]");
    await expect(caja.getByText("Va bien con: Cera Mate Fuerte, Bálsamo de Barba")).toBeVisible();
    await caja.getByRole("button", { name: "Editar" }).click();
    await caja.getByRole("button", { name: "Añadir medidor" }).click();
    await caja.getByLabel("Nombre del medidor 1").fill("Espuma");
    await caja.getByLabel("Valor del medidor 1").fill("9"); // como mucho, 5
    await caja.getByRole("button", { name: "Quitar Bálsamo de Barba" }).click();
    await caja.getByRole("combobox").click();
    // Solo salen los productos de su tienda, sin la muestra de regalo.
    await expect(page.getByRole("option")).toHaveCount(3);
    await page.getByRole("option", { name: "Aceite de Barba" }).click();
    if (process.env.CAPTURAS) await caja.screenshot({ path: `${process.env.CAPTURAS}/extras.png` });
    await caja.getByRole("button", { name: "Guardar" }).click();
    await expect(caja.getByText("Espuma: 5 de 5")).toBeVisible();
    const { product } = await (await request.get(`${url}?fields=id,metadata`, { headers })).json();
    expect(product.metadata.medidores).toEqual([["Espuma", 5]]);
    expect(product.metadata.combina).toEqual(["cera-mate-fuerte", "aceite-de-barba"]);
    expect(product.metadata.cosmetico).toEqual(products[0].metadata.cosmetico);
  } finally {
    await request.post(url, { headers, data: { metadata: { ...products[0].metadata, medidores: "" } } });
  }
});

test("recogida en tienda: poner, cambiar y quitar locales desde el panel", async ({ page, request }) => {
  const headers = { Authorization: `Bearer ${await tokenAdmin(request)}` };
  const leer = async () => ((await (await request.get(`${BACKEND}/admin/recogida`, { headers })).json()).tiendas as any[]).find((t) => t.nombre.startsWith("Hilo"));
  const antes = await leer();
  test.skip(!antes || antes.locales.length > 0, "La tienda Hilo no está, o ya tiene locales");
  try {
    await page.goto(`${BACKEND}/app/login`);
    await page.locator("input[name=email]").fill(process.env.ADMIN_EMAIL || "admin@ejemplo.com");
    await page.locator("input[name=password]").fill(process.env.ADMIN_PASSWORD || "cambiar-esto");
    await page.locator("button[type=submit]").click();
    await page.waitForURL(/\/app(?!\/login)/);
    await page.goto(`${BACKEND}/app/recogida`);
    if (process.env.CAPTURAS) await page.screenshot({ path: `${process.env.CAPTURAS}/recogida-locales.png` });
    const caja = page.locator("[data-recogida-tienda^='Hilo']");
    await expect(caja.getByText("Sin recogida")).toBeVisible();
    await caja.getByRole("button", { name: "Añadir local" }).click();
    await caja.getByLabel("Nombre").fill("Taller");
    await caja.getByLabel("Dirección").fill("Calle Nueva 2");
    await caja.getByLabel("Código postal").fill("460");
    await caja.getByLabel("Ciudad").fill("Valencia");
    await caja.getByRole("button", { name: "Guardar" }).click();
    await expect(page.getByText("El código postal de «Taller» tiene 5 cifras.").first()).toBeVisible();
    await caja.getByLabel("Código postal").fill("46001");
    await caja.getByRole("button", { name: "Guardar" }).click();
    await expect(caja.getByText("1 local", { exact: true })).toBeVisible();
    const [local] = (await leer()).locales;
    await caja.getByLabel("Horario").fill("De 9 a 14 h");
    await caja.getByRole("button", { name: "Guardar" }).click();
    await expect.poll(async () => (await leer()).locales[0].horario).toBe("De 9 a 14 h");
    // Es el mismo local, no otro: los pedidos que lo eligieron siguen apuntando a él.
    expect((await leer()).locales[0].opcion).toBe(local.opcion);
    await caja.getByRole("button", { name: "Quitar Taller" }).click();
    await caja.getByRole("button", { name: "Guardar" }).click();
    await expect(caja.getByText("Sin recogida")).toBeVisible();
    expect((await leer()).locales).toEqual([]);
  } finally {
    await request.post(`${BACKEND}/admin/recogida`, { headers, data: { canal: antes.canal, locales: [] } });
  }
});
