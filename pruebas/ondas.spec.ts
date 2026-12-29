import { expect } from "@playwright/test";
import { BACKEND, PAIS, rellenarEnvio, tokenAdmin, vigilarErrores, test } from "./ayuda";

/**
 * Tercera tienda (Ondas, peluquería): una tarjeta por producto con precio «desde», marcas y
 * filtro por marca, formatos por volumen ordenados con su precio por litro, y ficha de cosmético
 * (modo de uso, ingredientes, precauciones, duración una vez abierto, persona responsable). Se ejecuta en el proyecto «ondas» (web en :8002).
 */
test.describe("Tienda Ondas (peluquería)", () => {
  test.beforeEach(async ({ request, baseURL }) => {
    const viva = await request.get(`${baseURL}/${PAIS}/`, { timeout: 3_000 }).then((r) => r.ok()).catch(() => false);
    test.skip(!viva, "La web de Ondas no está arrancada: npm run dev -- hilo ondas");
  });

  test("móvil: nada se sale de la pantalla", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    for (const ruta of ["/", "/productos", "/producto/aceite-argan", "/crea-tu-set", "/profesionales", "/checkout"]) {
      await page.goto(`/${PAIS}${ruta}`);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), ruta).toBeLessThanOrEqual(0);
    }
  });

  test("catálogo: una tarjeta por producto, marcas y filtro por marca", async ({ page }) => {
    const errores = vigilarErrores(page);
    await page.goto(`/${PAIS}/productos`);
    const tarjetas = page.locator("#rejilla > li");
    await expect(tarjetas).toHaveCount(8);
    // Con dos formatos de precio distinto: «Desde» y precio por litro.
    const champu = tarjetas.filter({ hasText: "Champú Hidratante" });
    await expect(champu).toContainText("Raíz Botanics");
    await expect(champu).toContainText("Desde 14,90 €");
    await expect(champu).toContainText("59,60 €/L");

    // Filtro por marca (y se combina con el de gama).
    await page.getByRole("combobox", { name: "Filtrar por marca" }).selectOption({ label: "Brisa (3)" });
    await expect(page.locator("#rejilla > li:not([hidden])")).toHaveCount(3);
    await expect(page).toHaveURL(/marca=brisa/);
    await page.getByRole("button", { name: /Styling/ }).click();
    await expect(page.locator("#rejilla > li:not([hidden])")).toHaveCount(2);
    await page.getByRole("combobox", { name: "Filtrar por marca" }).selectOption("");
    await page.getByRole("button", { name: /Todos/ }).click();
    await expect(page.locator("#rejilla > li:not([hidden])")).toHaveCount(8);
    expect(errores).toEqual([]);
  });

  test("ficha: formatos de menor a mayor, precio por litro, modo de uso y a la cesta", async ({ page }) => {
    await page.goto(`/${PAIS}/producto/champu-hidratante`);
    await expect(page.getByText(/Raíz Botanics · Champús/i)).toBeVisible();
    await expect(page.getByText("IVA incluido · Envío gratis desde 35 €")).toBeVisible();
    const formatos = page.getByRole("group", { name: /Formato/ }).getByRole("button");
    await expect(formatos).toHaveText(["250 ml", "1000 ml"]);
    await expect(page.locator("[data-precio-unidad]")).toHaveText(/59,60 €\/L/);
    await formatos.filter({ hasText: "1000 ml" }).click();
    await expect(page.locator("[data-precio-unidad]")).toHaveText(/39,90 €\/L/);
    await expect(page.getByText(/con envío gratis/)).toBeVisible();

    await page.getByText("Modo de uso").click();
    await expect(page.getByText(/masajea el cuero cabelludo/)).toBeVisible();
    await expect(page.getByText("Ingredientes", { exact: true })).toBeVisible();
    // Ficha de cosmético: precauciones y datos del envase en la ficha técnica.
    await page.getByText("Precauciones", { exact: true }).click();
    await expect(page.getByText(/Evitar el contacto con los ojos/)).toBeVisible();
    await expect(page.getByText("Duración una vez abierto")).toBeVisible();
    await expect(page.getByText("Persona responsable")).toBeVisible();

    await page.getByRole("button", { name: "Añadir a la cesta" }).click();
    await expect(page.getByRole("dialog").getByText("1000 ml").first()).toBeVisible();
  });

  test("agotado: el protector térmico no se puede comprar", async ({ page }) => {
    await page.goto(`/${PAIS}/producto/protector-termico`);
    await expect(page.getByRole("button", { name: "Agotado" }).first()).toBeDisabled();
  });

  test("crea tu set: niveles, descuento en la cesta y envío gratis desde 35 €", async ({ page }) => {
    const errores = vigilarErrores(page);
    await page.goto(`/${PAIS}/crea-tu-set`);
    const set = page.getByRole("complementary", { name: "Tu set" });
    const cesta = page.getByRole("dialog");
    await expect(set.locator("[data-set-pista]")).toHaveText("Con 3 productos, un 10 %.");
    await expect(page.getByRole("button", { name: "Protector Térmico, agotado" })).toBeDisabled();

    // Un producto: sin descuento, y la cesta dice cuánto falta para el envío gratis.
    await page.getByRole("button", { name: "Añadir Champú Purificante al set" }).click();
    await expect(set.locator("[data-set-pista]")).toHaveText("Con 2 productos más, un 10 %.");
    await set.getByRole("button", { name: /Añadir a la cesta/ }).click();
    await expect(cesta.locator("[data-progreso-envio]")).toContainText("22,50 €");
    await expect(cesta.locator("[data-pista-set]")).toContainText("Con 2 productos más");
    await cesta.getByRole("button", { name: "Cerrar la cesta" }).click();

    // Dos más: 10 % (12,50 + 12,50 + 15,90 = 40,90 → 36,81) y envío gratis.
    await page.getByRole("button", { name: "Añadir Champú Purificante al set" }).click();
    await page.getByRole("button", { name: "Añadir Cera Mate al set" }).click();
    await set.getByRole("button", { name: /Añadir a la cesta/ }).click();
    await expect(cesta.getByText("Descuento (set)")).toBeVisible();
    await expect(cesta.getByText("−4,09 €")).toBeVisible();
    await expect(cesta.getByText("36,81 €")).toBeVisible();
    await expect(cesta.locator("[data-progreso-envio]")).toContainText("envío gratis");

    // En el pago: el descuento sigue y el envío estándar es gratis.
    await cesta.getByRole("link", { name: "Tramitar pedido" }).click();
    await rellenarEnvio(page);
    await page.getByRole("button", { name: /Continuar/ }).first().click();
    await expect(page.getByText("Descuento (set)").first()).toBeVisible();
    await expect(page.locator("#resumen-pedido").getByText("36,81 €").last()).toBeVisible();
    expect(errores).toEqual([]);
  });

  test("crea tu set: una combinación hecha rellena el set y con cinco sube al 15 %", async ({ page }) => {
    await page.goto(`/${PAIS}/crea-tu-set`);
    const set = page.getByRole("complementary", { name: "Tu set" });
    await page.getByRole("button", { name: "Montar el set Pelo seco" }).click();
    await expect(set.locator("[data-set-cuenta]")).toHaveText("3 productos");
    await expect(set.locator("[data-set-total]")).toHaveText("48,33 €");
    await page.getByRole("button", { name: "Añadir Cera Mate al set" }).click();
    await page.getByRole("button", { name: "Añadir uno: Cera Mate", exact: true }).click();
    // 53,70 + 31,80 = 85,50 → 15 % menos.
    await expect(set.locator("[data-set-pista]")).toHaveText("Tienes el descuento máximo: 15 %.");
    await expect(set.locator("[data-set-total]")).toHaveText(/72,68/);
  });

  test("regalo por importe: entra solo a partir de 50 €, no se puede tocar y sale en el pedido", async ({ page }) => {
    const errores = vigilarErrores(page);
    const cesta = page.getByRole("dialog");
    await page.goto(`/${PAIS}/producto/champu-hidratante`);
    await page.getByRole("group", { name: /Formato/ }).getByRole("button", { name: "1000 ml" }).click();
    await page.getByRole("button", { name: "Añadir a la cesta" }).click();
    await expect(cesta.locator("[data-pista-regalo]")).toContainText("10,10 €");
    // Dos botes (79,80 €): llega el regalo, a 0 € y sin botones de cantidad.
    await cesta.getByRole("button", { name: "Añadir uno" }).click();
    const linea = cesta.getByRole("listitem").filter({ hasText: "Muestra Champú Hidratante" });
    await expect(linea).toContainText("Regalo");
    await expect(linea.getByRole("button")).toHaveCount(0);
    await expect(cesta.locator("[data-pista-regalo]")).toHaveCount(0);
    // El regalo no cuenta para el set: con 2 productos falta 1.
    await expect(cesta.locator("[data-pista-set]")).toContainText("Con 1 producto más");
    // Si baja del importe, se va.
    await cesta.getByRole("button", { name: "Quitar uno" }).click();
    await expect(linea).toHaveCount(0);
    await cesta.getByRole("button", { name: "Añadir uno" }).click();
    await expect(linea).toHaveCount(1);
    await cesta.getByRole("link", { name: "Tramitar pedido" }).click();
    await expect(page.getByRole("complementary").getByText("Muestra Champú Hidratante")).toBeVisible();
    await expect(page.getByRole("complementary").getByText("79,80 €").last()).toBeVisible();
    // La muestra no se vende: ni en el catálogo ni con ficha propia.
    await page.goto(`/${PAIS}/productos`);
    await expect(page.locator("#rejilla")).not.toContainText("Muestra");
    expect((await page.request.get(`/${PAIS}/producto/muestra-champu-hidratante`)).status()).toBe(404);
    expect(errores).toEqual([]);
  });

  test("preguntas frecuentes del producto en su ficha", async ({ page }) => {
    await page.goto(`/${PAIS}/producto/champu-hidratante`);
    const bloque = page.locator("[data-preguntas-producto]");
    await bloque.getByText("¿Sirve para pelo teñido?").click();
    await expect(bloque.getByText(/acompáñalo de la Mascarilla Color/)).toBeVisible();
    expect(await page.locator("script[type='application/ld+json']").first().textContent()).toContain("FAQPage");
    // Un producto sin preguntas no enseña el bloque.
    await page.goto(`/${PAIS}/producto/aceite-argan`);
    await expect(page.locator("[data-preguntas-producto]")).toHaveCount(0);
  });

  test("zona profesional: pedir acceso, aprobar en el panel y comprar con sus precios", async ({ page, request }) => {
    test.setTimeout(150_000);
    const errores = vigilarErrores(page);
    const email = `salon+${Date.now()}@ejemplo.com`;
    const cesta = page.getByRole("dialog");

    // Una cesta hecha antes de tener la cuenta, a precio normal y con descuento de set.
    await page.goto(`/${PAIS}/producto/cera-mate`);
    await page.getByRole("button", { name: "Añadir a la cesta" }).click();
    await expect(cesta.getByText("Subtotal")).toBeVisible();

    await page.goto(`/${PAIS}/profesionales`);
    await page.getByLabel("Nombre del negocio").fill("Salón de Prueba");
    await page.getByLabel("NIF").fill("12345");
    await page.getByLabel("Teléfono").fill("600123123");
    await page.getByLabel("Ciudad").fill("Alicante");
    await page.getByLabel("Nombre", { exact: true }).fill("Eva");
    await page.getByLabel("Apellidos").fill("Ruiz");
    await page.getByLabel("Correo electrónico").fill(email);
    await page.getByLabel("Contraseña").fill("prueba-1234");
    await page.getByRole("main").getByRole("checkbox").first().check();
    await page.getByRole("button", { name: "Enviar solicitud" }).click();
    await expect(page.getByRole("alert")).toHaveText("Ese NIF no parece correcto.");
    await page.getByLabel("NIF").fill("B-12345678");
    await page.getByRole("button", { name: "Enviar solicitud" }).click();
    await expect(page.getByText("Solicitud recibida")).toBeVisible();

    // Sin aprobar, precios normales.
    await page.goto(`/${PAIS}/productos`);
    await expect(page.locator("[data-aviso-profesional]")).toHaveCount(0);

    // Se aprueba en el panel.
    const panel = await page.context().browser()!.newPage();
    await panel.goto(`${BACKEND}/app/login`);
    await panel.locator("input[name=email]").fill(process.env.ADMIN_EMAIL || "admin@ejemplo.com");
    await panel.locator("input[name=password]").fill(process.env.ADMIN_PASSWORD || "cambiar-esto");
    await panel.locator("button[type=submit]").click();
    await panel.waitForURL(/\/app(?!\/login)/);
    await panel.goto(`${BACKEND}/app/profesionales`);
    const fila = panel.locator(`[data-solicitud="${email}"]`);
    await expect(fila).toContainText("B12345678");
    await panel.locator("[data-pro-tienda^='Ondas']").getByRole("button", { name: "Ver precios" }).click();
    await expect(panel.getByLabel("Precio profesional de Cera Mate 100 ml")).toHaveValue("9,54");
    if (process.env.CAPTURAS) await panel.screenshot({ path: `${process.env.CAPTURAS}/pro-panel.png`, fullPage: true });
    await fila.getByRole("button", { name: "Aprobar" }).click();
    await expect(fila.getByText("Aprobada")).toBeVisible();
    await panel.close();

    // Sus precios en el catálogo y en la ficha, con el normal tachado.
    await page.reload();
    await expect(page.locator("[data-aviso-profesional]")).toContainText("Salón de Prueba");
    const champu = page.locator("#rejilla > li").filter({ hasText: "Champú Hidratante" });
    await expect(champu).toContainText("Desde 8,94 €");
    await expect(champu.locator("s")).toHaveText("14,90 €");
    if (process.env.CAPTURAS) await page.screenshot({ path: `${process.env.CAPTURAS}/pro-catalogo.png` });

    // La cesta de antes ya está a su precio (15,90 → 9,54).
    await page.getByRole("button", { name: /^Cesta/ }).click();
    await expect(cesta.getByText("9,54 €").first()).toBeVisible();
    await cesta.getByRole("button", { name: "Cerrar la cesta" }).click();
    await page.goto(`/${PAIS}/producto/champu-hidratante`);
    await page.getByRole("group", { name: /Formato/ }).getByRole("button", { name: "1000 ml" }).click();
    await expect(page.getByRole("button", { name: /Añadir a la cesta/ }).first()).toContainText("23,94 €");
    if (process.env.CAPTURAS) await page.screenshot({ path: `${process.env.CAPTURAS}/pro-ficha.png` });
    await page.getByRole("button", { name: /Añadir a la cesta/ }).first().click();
    // Tres unidades y más de 50 €: ni descuento de set ni regalo.
    await cesta.getByRole("listitem").filter({ hasText: "Champú Hidratante" }).getByRole("button", { name: "Añadir uno" }).click();
    await expect(cesta.getByText("57,42 €")).toBeVisible();
    await expect(cesta.getByText("Descuento")).toHaveCount(0);
    await expect(cesta.getByText("Muestra Champú Hidratante")).toHaveCount(0);

    // En el pago, la factura ya lleva los datos del negocio.
    await cesta.getByRole("link", { name: "Tramitar pedido" }).click();
    await expect(page.locator("input[name=facturaNif]")).toHaveValue("B12345678");

    // Al cerrar la sesión vuelven los precios normales y se vacía la cesta.
    await page.goto(`/${PAIS}/cuenta`);
    await page.getByRole("button", { name: "Cerrar sesión" }).click();
    await page.goto(`/${PAIS}/productos`);
    await expect(champu).toContainText("Desde 14,90 €");
    await expect(page.locator("[data-aviso-profesional]")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Cesta, 0 artículos" })).toBeVisible();
    expect(errores).toEqual([]);

    // Se retira el acceso para dejarlo como estaba.
    const headers = { Authorization: `Bearer ${await tokenAdmin(request)}` };
    const { solicitudes } = await (await request.get(`${BACKEND}/admin/profesionales`, { headers })).json();
    const s = solicitudes.find((x: any) => x.email === email);
    expect((await (await request.post(`${BACKEND}/admin/profesionales/${s.id}`, { headers, data: { aprobar: false } })).json()).solicitud.estado).toBe("rechazada");
  });
});
