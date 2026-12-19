import { test, expect } from "@playwright/test";
import { PAIS, vigilarErrores } from "./ayuda";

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
});
