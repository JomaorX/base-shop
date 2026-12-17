import { test, expect } from "@playwright/test";
import { PAIS, rellenarEnvio, vigilarErrores } from "./ayuda";

/**
 * Escaparate (la demo publicada sin backend): se puede añadir a la cesta y recorrer el pago
 * entero, pero al final no se cobra ni se crea ningún pedido, y la web no llama a ningún servidor.
 * Se ejecuta en el proyecto «escaparate» (una compilación con PUBLIC_ESCAPARATE=true en ESCAPARATE_URL).
 */
test.describe("Escaparate", () => {
  test.beforeEach(async ({ request, baseURL }) => {
    const viva = await request.get(`${baseURL}/${PAIS}/`, { timeout: 3_000 }).then((r) => r.ok()).catch(() => false);
    test.skip(!viva, "No hay escaparate compilado sirviéndose (ESCAPARATE_URL)");
  });

  test("cesta y pago de demostración, sin llamar al backend", async ({ page }) => {
    const errores = vigilarErrores(page);
    const llamadasBackend: string[] = [];
    page.on("request", (r) => {
      if (/:9000\//.test(r.url())) llamadasBackend.push(r.url());
    });

    await page.goto(`/${PAIS}`);
    await expect(page.getByText(/demostración/i).first()).toBeVisible();

    // Añadir a la cesta desde la ficha.
    // (El stock es el del momento de compilar: buscamos algo que no esté agotado.)
    await page.goto(`/${PAIS}/relojes`);
    const fichas = [...new Set(await page.locator("#rejilla a[href*='/producto/']").evaluateAll((as) => as.map((a) => (a as HTMLAnchorElement).getAttribute("href")!)))];
    let anadido = false;
    for (const f of fichas) {
      await page.goto(f);
      const boton = page.getByRole("button", { name: /Añadir a la cesta/ }).first();
      if (await boton.isEnabled({ timeout: 3_000 }).catch(() => false)) {
        await boton.click();
        anadido = true;
        break;
      }
    }
    expect(anadido, "ningún producto con stock en el escaparate").toBeTruthy();
    const cesta = page.getByRole("dialog");
    await expect(cesta.getByRole("link", { name: "Tramitar pedido" })).toBeVisible();
    // La cesta sigue ahí al recargar.
    await page.reload();
    await expect(page.getByRole("button", { name: /Cesta, 1 artículo/ })).toBeVisible();

    // Pago: datos, entrega y pago de demostración.
    await page.goto(`/${PAIS}/checkout`);
    await rellenarEnvio(page);
    await page.getByRole("button", { name: "Continuar", exact: true }).click();
    await expect(page.getByText("Envío estándar")).toBeVisible();
    await page.getByRole("button", { name: "Continuar al pago" }).click();
    await expect(page.getByText(/Pago de demostración/)).toBeVisible();
    await expect(page.getByText(/no se cobra nada/i).first()).toBeVisible();
    await page.getByRole("button", { name: "Pagar y confirmar el pedido" }).click();

    await expect(page.getByRole("heading", { name: "Así terminaría la compra" })).toBeVisible();
    await expect(page.getByRole("button", { name: /Cesta, 0 artículos/ })).toBeVisible();
    expect(llamadasBackend, "el escaparate no debe llamar al backend").toEqual([]);
    expect(errores).toEqual([]);
  });
});
