import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { PAIS, pagar, rellenarEnvio, vigilarErrores } from "./ayuda";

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

  for (const ruta of ["/", "/productos", "/producto/cera-mate-fuerte", "/crea-tu-set", "/profesionales", "/checkout", "/legal/condiciones", "/mi-pedido", "/cuenta"]) {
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
