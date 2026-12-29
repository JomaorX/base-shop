import fs from "node:fs";
import { expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { BACKEND, PAIS, confirmarPago, firma, pagar, rellenarEnvio, tokenAdmin, ultimoEmail, vigilarErrores, test } from "./ayuda";

/**
 * Cuarta tienda (Contrapelo, barbería): el aspecto «sombra». Puntos sobre la foto, añadir desde la
 * tarjeta, las preguntas que montan la rutina, medidores, pasos de uso y «Va bien con».
 * Se ejecuta en el proyecto «contrapelo» (web en :8004).
 */
test.describe("Tienda Contrapelo (aspecto sombra)", () => {
  test.beforeEach(async ({ request, baseURL }) => {
    const viva = await request.get(`${baseURL}/${PAIS}/`, { timeout: 3_000 }).then((r) => r.ok()).catch(() => false);
    test.skip(!viva, "La web de Contrapelo no está arrancada en el puerto 8004");
  });

  test("portada: punto de la foto, tarjeta y filtro", async ({ page }) => {
    const errores = vigilarErrores(page);
    await page.goto(`/${PAIS}/`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Buen pulso, buen pelo");
    await page.getByRole("button", { name: "Ver Aceite de Barba" }).click();
    const globo = page.locator("[data-globo]");
    await expect(globo).toContainText("15 €, 30 ml");
    await globo.getByRole("button", { name: "Añadir Aceite de Barba a la cesta" }).click();
    const cesta = page.getByRole("dialog", { name: "Cesta" });
    await expect(cesta.getByText("Aceite de Barba")).toBeVisible();
    await expect(cesta.locator("[data-progreso-envio]")).toContainText("20,00 €");
    await cesta.getByRole("button", { name: "Cerrar la cesta" }).click();

    // En la tarjeta, el botón pasa a ser un contador unido a la cesta.
    const tarjeta = page.locator("#carril > li").filter({ hasText: "Champú Diario" });
    await tarjeta.getByRole("button", { name: "Añadir Champú Diario a la cesta" }).click();
    await cesta.getByRole("button", { name: "Cerrar la cesta" }).click();
    await tarjeta.getByRole("button", { name: "Añadir otro: Champú Diario" }).click();
    await expect(tarjeta.getByRole("group", { name: "Cantidad de Champú Diario" })).toContainText("2");
    await tarjeta.getByRole("button", { name: "Quitar uno: Champú Diario" }).click();
    await tarjeta.getByRole("button", { name: "Quitar uno: Champú Diario" }).click();
    await expect(tarjeta.getByRole("button", { name: "Añadir Champú Diario a la cesta" })).toBeVisible();

    await page.getByRole("button", { name: /^Barba/ }).click();
    await expect(page.locator("#carril > li:not([hidden])")).toHaveCount(2);
    expect(errores).toEqual([]);
  });

  test("rutina: cambia con las respuestas, entra en la cesta con su descuento y se paga", async ({ page }) => {
    const errores = vigilarErrores(page);
    await page.goto(`/${PAIS}/#rutina`);
    const rutina = page.locator("[data-rutina]");
    await expect(rutina.getByText("3. Peina: Cera Mate Fuerte")).toBeVisible();
    await expect(rutina.locator("[data-rutina-total]")).toHaveText("38,70 €");
    await rutina.getByRole("button", { name: "Volumen" }).click();
    await expect(rutina.getByText("3. Peina: Polvos de Textura")).toBeVisible();
    await rutina.getByRole("button", { name: "No", exact: true }).click();
    await expect(rutina.getByText("2. Cuida: Bálsamo de Barba")).toBeVisible();
    // 14 + 13 + 12 = 39 → 35,10.
    await expect(rutina.locator("[data-rutina-total]")).toHaveText("35,10 €");
    await rutina.getByRole("button", { name: "Añadir los tres" }).click();
    const cesta = page.getByRole("dialog", { name: "Cesta" });
    await expect(cesta.getByText("35,10 €")).toBeVisible();
    await expect(cesta.locator("[data-progreso-envio]")).toContainText("envío gratis");
    await cesta.getByRole("link", { name: "Tramitar pedido" }).click();
    await rellenarEnvio(page);
    await pagar(page);
    await expect(page.getByText(/Gracias/).first()).toBeVisible();
    expect(errores).toEqual([]);
  });

  const hastaElPago = async (page: import("@playwright/test").Page) => {
    await page.goto(`/${PAIS}/producto/cera-mate-fuerte`);
    await page.getByRole("button", { name: /Añadir a la cesta/ }).first().click();
    await page.getByRole("dialog", { name: "Cesta" }).getByRole("link", { name: "Tramitar pedido" }).click();
  };

  test("recogida en tienda: se elige el local, no paga envío y el panel avisa y entrega", async ({ page, request }) => {
    const errores = vigilarErrores(page);
    const email = `recoge+${Date.now()}@ejemplo.com`;
    await hastaElPago(page);
    await page.getByRole("radio", { name: /Recogerlo en tienda/ }).check();
    await expect(page.locator("input[name='shipping.address']")).toHaveCount(0);
    await page.getByRole("radio", { name: /Puerto/ }).check();
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"]).exclude("iframe").analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes[0]?.target}`)).toEqual([]);
    if (process.env.CAPTURAS) await page.screenshot({ path: `${process.env.CAPTURAS}/recogida-pago.png`, fullPage: true });
    await page.getByRole("button", { name: "Continuar", exact: true }).click();
    await expect(page.getByText("Escribe tu nombre")).toBeVisible();
    await page.locator("input[name='shipping.firstName']").fill("Ana");
    await page.locator("input[name='shipping.lastName']").fill("Prueba López");
    await page.locator("input[name='email']").fill(email);
    await page.locator("input[name='phone']").fill("600123123");
    // Con factura sí hace falta una dirección: la del negocio.
    await page.getByText("Necesito factura con NIF").click();
    await page.locator("input[name='facturaNombre']").fill("Ana Prueba");
    await page.locator("input[name='facturaNif']").fill("12345678Z");
    await page.getByRole("button", { name: "Continuar", exact: true }).click();
    await expect(page.getByText("Escribe la dirección")).toBeVisible();
    await page.locator("input[name='billing.address']").fill("Calle Mayor 1");
    await page.locator("input[name='billing.postalCode']").fill("28013");
    await page.locator("input[name='billing.city']").fill("Madrid");
    await page.getByRole("button", { name: "Continuar", exact: true }).click();

    // Va directo al pago: no hay que elegir envío, y el total es el del producto.
    await expect(page.getByText("Recoger en Puerto · Gratis")).toBeVisible();
    await expect(page.locator("aside").getByText("Recogida en tienda")).toBeVisible();
    await expect(page.locator("aside").getByText("14,00 €").last()).toBeVisible();
    const id = await confirmarPago(page);
    await expect(page.getByText(/en cuanto puedas recogerlo en Puerto/)).toBeVisible();

    const headers = { Authorization: `Bearer ${await tokenAdmin(request)}` };
    const { order } = await (await request.get(`${BACKEND}/admin/orders/${id}?fields=id,total,shipping_total,billing_address.*`, { headers })).json();
    expect(order.shipping_total).toBe(0);
    expect(order.billing_address.address_1).toBe("Calle Mayor 1");
    const confirmado = await ultimoEmail(email, { asunto: /confirmado/ });
    if (confirmado) expect(confirmado.html).toContain("Avenida del Ejemplo 18");

    // El plazo de devolución del servidor es el mismo que promete la web.
    const clave = ["backend/.medusa/server/.claves-tiendas.json", "backend/.claves-tiendas.json"].filter((f) => fs.existsSync(f)).map((f) => JSON.parse(fs.readFileSync(f, "utf8"))).find((c) => c.contrapelo)!.contrapelo.clave_publica;
    const detalle = await (await request.get(`${BACKEND}/store/pedido/${id}?t=${firma(`pedido:${id}`)}`, { headers: { "x-publishable-api-key": clave } })).json();
    expect(await (await request.get(`/${PAIS}/legal/envios-y-devoluciones/`)).text()).toContain("El envío de vuelta lo pagas tú, salvo que");
    const { devolucion } = detalle.pedido ?? detalle;
    const legal = await (await request.get(`/${PAIS}/legal/envios-y-devoluciones/`)).text();
    expect(legal).toContain(`Tienes ${devolucion.dias} días desde que lo recibes`);

    // En el panel no sale el transportista, y tampoco se puede enviar por la API.
    const enviar = await request.post(`${BACKEND}/admin/pedidos/${id}/enviar`, { headers, data: { transportista: "correos", seguimiento: "ABC123" } });
    expect(enviar.status()).toBe(400);
    await page.goto(`${BACKEND}/app/login`);
    await page.locator("input[name=email]").fill(process.env.ADMIN_EMAIL || "admin@ejemplo.com");
    await page.locator("input[name=password]").fill(process.env.ADMIN_PASSWORD || "cambiar-esto");
    await page.locator("button[type=submit]").click();
    await page.waitForURL(/\/app(?!\/login)/);
    await page.goto(`${BACKEND}/app/orders/${id}`);
    const caja = page.locator("[data-recogida-pedido]");
    await expect(caja.getByText("Avenida del Ejemplo 18, 46024 Valencia")).toBeVisible();
    // Es lo primero de la página, para no tener que buscarlo.
    await expect(caja.getByRole("button", { name: "Listo para recoger" })).toBeInViewport();
    await expect(page.getByText("Número de seguimiento")).toHaveCount(0);
    if (process.env.CAPTURAS) await page.screenshot({ path: `${process.env.CAPTURAS}/recogida-panel.png` });
    await caja.getByRole("button", { name: "Listo para recoger" }).click();
    await expect(caja.getByText(/Avisado el/)).toBeVisible();
    const listo = await ultimoEmail(email, { asunto: /Ya puedes recoger/ });
    if (listo) expect(listo.html).toContain("De lunes a viernes, de 10 a 20 h");
    await caja.getByRole("button", { name: "Marcar como entregado" }).click();
    await expect(caja.getByText("Entregado", { exact: true })).toBeVisible();
    expect(errores).toEqual([]);
  });

  test("recogida: si cambia de idea, vuelve al envío a casa con su precio", async ({ page }) => {
    await hastaElPago(page);
    await page.getByRole("radio", { name: /Recogerlo en tienda/ }).check();
    await page.locator("input[name='shipping.firstName']").fill("Ana");
    await page.locator("input[name='shipping.lastName']").fill("Prueba");
    await page.locator("input[name='email']").fill(`cambia+${Date.now()}@ejemplo.com`);
    await page.locator("input[name='phone']").fill("600123123");
    await page.getByRole("button", { name: "Continuar", exact: true }).click();
    await expect(page.getByText("Recoger en Centro · Gratis")).toBeVisible();
    // Al recargar sigue recordando el local.
    await page.reload();
    await page.getByRole("button", { name: "Cambiar" }).last().click();
    await expect(page.getByRole("radio", { name: /Centro/ })).toBeChecked();
    await page.getByRole("radio", { name: /Envío a casa/ }).check();
    // La dirección del local no se queda como si fuera la suya.
    await expect(page.locator("input[name='shipping.address']")).toHaveValue("");
    await rellenarEnvio(page, { cp: "07001" });
    await page.getByRole("button", { name: "Continuar", exact: true }).click();
    await expect(page.getByText("Por ahora solo enviamos a la Península.").first()).toBeVisible();
    await rellenarEnvio(page);
    await page.getByRole("button", { name: "Continuar", exact: true }).click();
    // En el paso de entrega solo hay envíos, con el suyo ya puesto.
    await expect(page.getByRole("radio", { name: /Envío estándar/ })).toBeChecked();
    await expect(page.getByRole("radio", { name: /Recoger en/ })).toHaveCount(0);
    await expect(page.locator("#resumen-pedido").getByText("18,95 €")).toBeVisible();
  });

  test("desistir del contrato: enviado (con su envío) y sin salir todavía", async ({ page, request }) => {
    const errores = vigilarErrores(page);
    const headers = { Authorization: `Bearer ${await tokenAdmin(request)}` };
    const comprar = async (email: string) => {
      await hastaElPago(page);
      await rellenarEnvio(page, { email });
      const id = await pagar(page);
      return { id, numero: (await page.evaluate(() => sessionStorage.getItem("pedido_numero")))! };
    };

    // Enviado: desde el pie de la web, con los tres datos y sin cuenta ni motivo.
    const email = `desiste+${Date.now()}@ejemplo.com`;
    const uno = await comprar(email);
    expect((await request.post(`${BACKEND}/admin/pedidos/${uno.id}/enviar`, { headers, data: { transportista: "ups", seguimiento: "1Z999PRUEBA" } })).ok()).toBeTruthy();
    await page.goto(`/${PAIS}/`);
    await page.getByRole("contentinfo").getByRole("link", { name: "Desistir del contrato aquí" }).click();
    await page.getByLabel("Nombre y apellidos").fill("Ana Prueba");
    await page.getByLabel(/Número de pedido/).fill(uno.numero);
    await page.getByLabel("Email del pedido").fill(email);
    await page.getByRole("button", { name: "Continuar" }).click();
    await expect(page.getByLabel("Unidades de Cera Mate Fuerte")).toHaveValue("1");
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"]).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes[0]?.target}`)).toEqual([]);
    if (process.env.CAPTURAS) await page.screenshot({ path: `${process.env.CAPTURAS}/desistir.png` });
    await page.getByRole("button", { name: "Confirmar desistimiento", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Desistimiento registrado" })).toBeVisible();
    await expect(page.getByText(/Te devolvemos 18,95\s€/)).toBeVisible();
    const acuse = await ultimoEmail(email, { asunto: /Desistimiento registrado/ });
    if (acuse) {
      expect(acuse.html).toContain("Ana Prueba, desisto del contrato");
      expect(acuse.html).toMatch(/Presentada el .*\d{1,2}:\d{2}:\d{2}/);
    }
    const de = async (id: string | null) => (await (await request.get(`${BACKEND}/admin/devoluciones?order_id=${id}`, { headers })).json()).solicitudes;
    const [s] = await de(uno.id);
    expect(s).toMatchObject({ estado: "aprobada", motivo: "desistimiento", importe: 18.95 });
    const r = await request.post(`${BACKEND}/admin/devoluciones/${s.id}/recibir`, { headers, data: { reembolsar: true } });
    expect((await r.json()).solicitud).toMatchObject({ estado: "recibida", rectificativa: expect.stringMatching(/^R/) });

    // Sin salir: desde el enlace del pedido; no hay que enviar nada y la tienda lo cancela.
    const dos = await comprar(email);
    await page.goto(`/${PAIS}/mi-pedido?id=${dos.id}&t=${firma(`pedido:${dos.id}`)}`);
    await page.locator("[data-desistir]").click();
    await page.getByRole("button", { name: "Confirmar desistimiento", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Desistimiento registrado" })).toBeVisible();
    await expect(page.getByText(/no tienes que enviar nada/)).toBeVisible();
    const [c] = await de(dos.id);
    expect(c).toMatchObject({ tipo: "cancelacion", estado: "solicitada" });
    await page.reload();
    await expect(page.getByText(/Ya has desistido de este pedido/)).toBeVisible();
    expect((await request.post(`${BACKEND}/admin/devoluciones/${c.id}/aprobar`, { headers, data: {} })).ok()).toBeTruthy();
    expect(errores).toEqual([]);
  });

  test("ficha: medidores, cantidad, pasos y va bien con", async ({ page }) => {
    const errores = vigilarErrores(page);
    await page.goto(`/${PAIS}/productos`);
    await expect(page.locator("#rejilla > li[data-item-gama]")).toHaveCount(5);
    await expect(page.getByRole("link", { name: /No sabes cuál te va/ })).toBeVisible();
    await page.locator("#rejilla").getByRole("link", { name: "Cera Mate Fuerte" }).click();
    await expect(page.locator("[data-medidores]").getByRole("img", { name: "4 de 5" })).toBeVisible();
    await expect(page.locator("[data-pasos-uso] li")).toHaveCount(3);
    const boton = page.getByRole("button", { name: /Añadir a la cesta/ }).first();
    await page.getByRole("group", { name: "Cantidad" }).getByRole("button", { name: "Añadir otro" }).click();
    await expect(boton).toContainText("28 €");
    await boton.click();
    const cesta = page.getByRole("dialog", { name: "Cesta" });
    await expect(cesta.getByText("28,00 €").first()).toBeVisible();
    await cesta.getByRole("button", { name: "Cerrar la cesta" }).click();
    const bien = page.locator("[data-va-bien-con]");
    await expect(bien).toContainText("38,70 €");
    await bien.getByRole("button", { name: "Añadir los tres" }).click();
    // 3 ceras + champú + aceite = 71 → 63,90, y la muestra de regalo.
    await expect(cesta.getByText("63,90 €")).toBeVisible();
    await expect(cesta.getByText("Muestra de Champú Diario")).toBeVisible();
    expect(errores).toEqual([]);
  });

  test("móvil: el resumen del pago va plegado y se abre", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await hastaElPago(page);
    const boton = page.getByRole("button", { name: /Tu pedido.*14,00 €/ });
    await expect(page.getByText("Cera Mate Fuerte").last()).toBeHidden();
    await expect(page.getByRole("radio", { name: /Envío a casa/ })).toBeInViewport();
    await boton.click();
    await expect(page.locator("#resumen-pedido").getByText("Cera Mate Fuerte")).toBeVisible();
  });

  test("móvil: nada se sale de la pantalla y el menú funciona", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    for (const ruta of ["/", "/productos", "/producto/aceite-de-barba", "/crea-tu-set", "/profesionales"]) {
      await page.goto(`/${PAIS}${ruta}`);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), ruta).toBeLessThanOrEqual(0);
    }
    await page.goto(`/${PAIS}/productos`);
    await page.getByRole("button", { name: "Abrir menú" }).click();
    await page.getByRole("navigation", { name: "Menú móvil" }).getByRole("link", { name: "Tu rutina" }).click();
    await expect(page.locator("[data-rutina]")).toBeInViewport();
  });

  for (const ruta of ["/", "/productos", "/producto/cera-mate-fuerte", "/crea-tu-set", "/profesionales", "/checkout", "/legal/condiciones", "/mi-pedido", "/desistir", "/legal/envios-y-devoluciones", "/legal/privacidad", "/cuenta"]) {
    test(`accesibilidad: ${ruta}`, async ({ page }) => {
      await page.goto(`/${PAIS}${ruta}`);
      await page.waitForLoadState("networkidle");
      await page.addStyleTag({ content: ".aparece{opacity:1!important;transform:none!important;transition:none!important}" });
      const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"]).exclude("iframe").analyze();
      const resumen = violations.map((v) => `${v.id} (${v.impact}): ${v.help}\n    ${v.nodes.slice(0, 6).map((n) => `${n.target.join(" ")} ${n.any?.[0]?.message ?? ""}`).join("\n    ")}`);
      expect(resumen, resumen.join("\n")).toEqual([]);
    });
  }
});
