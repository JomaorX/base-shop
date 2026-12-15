import { test, expect } from "@playwright/test";
import { BACKEND, PAIS, anadirPrimerProducto, pagar, rellenarEnvio, vigilarErrores } from "./ayuda";

test.describe("Compra", () => {
  test("compra completa con factura simplificada", async ({ page, request }) => {
    const errores = vigilarErrores(page);
    await anadirPrimerProducto(page);
    await page.getByRole("link", { name: "Tramitar pedido" }).click();
    await rellenarEnvio(page);
    const id = await pagar(page);
    expect(id).toMatch(/^order_/);
    const enlace = page.getByRole("link", { name: /Descargar factura S/ });
    await expect(enlace).toBeVisible({ timeout: 20_000 });
    const pdf = await request.get((await enlace.getAttribute("href"))!);
    expect(pdf.headers()["content-type"]).toContain("application/pdf");
    expect(errores).toEqual([]);
  });

  test("no envía a Canarias y avisa", async ({ page }) => {
    await anadirPrimerProducto(page);
    await page.getByRole("link", { name: "Tramitar pedido" }).click();
    await rellenarEnvio(page, { cp: "38001", ciudad: "Santa Cruz" });
    await page.getByRole("button", { name: "Continuar", exact: true }).click();
    await expect(page.getByText(/solo enviamos a la Península/)).toBeVisible();
  });

  test("código de descuento: rechaza uno falso y aplica uno bueno", async ({ page }) => {
    await anadirPrimerProducto(page);
    await page.getByRole("link", { name: "Tramitar pedido" }).click();
    await page.getByRole("button", { name: "¿Tienes un código de descuento?" }).click();
    const campo = page.getByLabel("Código de descuento");
    await campo.fill("NOEXISTE");
    await page.getByRole("button", { name: "Aplicar" }).click();
    await expect(page.getByRole("alert")).toContainText("no existe");
    await campo.fill("bienvenida10");
    await page.getByRole("button", { name: "Aplicar" }).click();
    await expect(page.locator("aside").getByText("Descuento (BIENVENIDA10)")).toBeVisible();
  });

  test("el código llega en un enlace y se aplica solo", async ({ page }) => {
    await page.goto(`/${PAIS}?codigo=BIENVENIDA10`);
    await anadirPrimerProducto(page);
    await expect(page.getByText(/Descuento \(BIENVENIDA10\)/).first()).toBeVisible();
  });

  test("factura completa con NIF (y valida el NIF)", async ({ page, request }) => {
    await anadirPrimerProducto(page);
    await page.getByRole("link", { name: "Tramitar pedido" }).click();
    await rellenarEnvio(page);
    await page.getByLabel(/Necesito factura con NIF/).check();
    await page.locator("input[name='facturaNombre']").fill("Empresa de Pruebas SL");
    await page.locator("input[name='facturaNif']").fill("123");
    await page.getByRole("button", { name: "Continuar", exact: true }).click();
    await expect(page.getByText("Ese NIF no parece correcto")).toBeVisible();
    await page.locator("input[name='facturaNif']").fill("B12345674");
    await pagar(page);
    const enlace = page.getByRole("link", { name: /Descargar factura F/ });
    await expect(enlace).toBeVisible({ timeout: 20_000 });
    expect((await request.get((await enlace.getAttribute("href"))!)).ok()).toBeTruthy();
  });

  test("un enlace de factura falsificado no funciona", async ({ request }) => {
    const r = await request.get(`${BACKEND}/facturas/fac_falsa/pdf?t=00000000000000000000000000000000`);
    expect(r.status()).toBe(404);
  });
});
