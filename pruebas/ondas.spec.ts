import { test, expect } from "@playwright/test";
import { PAIS, rellenarEnvio, vigilarErrores } from "./ayuda";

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
    await expect(page.getByText("36,81 €").first()).toBeVisible();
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
    await expect(page.getByRole("complementary").getByText("79,80 €").first()).toBeVisible();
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
});
