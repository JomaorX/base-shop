import { expect } from "@playwright/test";
import { PAIS, anadirPrimerProducto, pagar, test } from "./ayuda";

test.describe.serial("Cuenta de cliente", () => {
  const email = `cuenta+${Date.now()}@ejemplo.com`;
  const clave = "una-clave-segura";

  test("crear cuenta, cerrar sesión y volver a entrar", async ({ page }) => {
    await page.goto(`/${PAIS}/cuenta`);
    await page.getByRole("button", { name: "Crear una cuenta" }).click();
    await page.getByLabel("Nombre", { exact: true }).fill("Lucía");
    await page.getByLabel("Apellidos").fill("Prueba");
    await page.getByLabel("Email", { exact: true }).fill(email);
    await page.getByLabel("Contraseña").fill("corta");
    await page.getByRole("button", { name: "Crear cuenta" }).click();
    await expect(page.getByRole("alert")).toContainText("8 caracteres");
    await page.getByLabel("Contraseña").fill(clave);
    await page.getByRole("button", { name: "Crear cuenta" }).click();
    await expect(page.getByRole("heading", { name: "Hola, Lucía" })).toBeVisible();
    await page.getByRole("button", { name: "Cerrar sesión" }).click();
    await page.getByLabel("Email", { exact: true }).fill(email);
    await page.getByLabel("Contraseña").fill("no-es-esta");
    await page.getByRole("button", { name: "Entrar" }).click();
    await expect(page.getByRole("alert")).toContainText("no son correctos");
    await page.getByLabel("Contraseña").fill(clave);
    await page.getByRole("button", { name: "Entrar" }).click();
    await expect(page.getByRole("heading", { name: "Hola, Lucía" })).toBeVisible();
  });

  test("guardar una dirección y que el pago salga ya rellenado", async ({ page }) => {
    await page.goto(`/${PAIS}/cuenta`);
    await page.getByLabel("Email", { exact: true }).fill(email);
    await page.getByLabel("Contraseña").fill(clave);
    await page.getByRole("button", { name: "Entrar" }).click();
    await page.getByRole("tab", { name: "Direcciones" }).click();
    await page.getByRole("button", { name: "Añadir dirección" }).click();
    await page.getByLabel("Dirección").fill("Calle Real 5");
    await page.getByLabel("Código postal").fill("41001");
    await page.getByLabel("Ciudad").fill("Sevilla");
    await page.getByLabel("Teléfono").fill("611222333");
    await page.getByRole("button", { name: "Guardar dirección" }).click();
    await expect(page.getByText("Calle Real 5")).toBeVisible();

    await anadirPrimerProducto(page);
    await page.getByRole("link", { name: "Tramitar pedido" }).click();
    await expect(page.locator("input[name='shipping.address']")).toHaveValue("Calle Real 5");
    await expect(page.locator("input[name='email']")).toHaveValue(email);
    await pagar(page);
    const numero = await page.evaluate(() => sessionStorage.getItem("pedido_numero"));

    await page.goto(`/${PAIS}/cuenta`);
    await page.getByRole("button", { name: new RegExp(`Pedido nº ${numero}`) }).click();
    await expect(page.getByRole("heading", { name: `Pedido nº ${numero}` })).toBeVisible();
    await expect(page.getByRole("link", { name: /Factura S/ })).toBeVisible();
  });

  test("pedir una contraseña nueva responde sin dar pistas", async ({ page }) => {
    await page.goto(`/${PAIS}/cuenta`);
    await page.getByRole("button", { name: "He olvidado la contraseña" }).click();
    await page.getByLabel("Email", { exact: true }).fill("no-existe@ejemplo.com");
    await page.getByRole("button", { name: "Enviar enlace" }).click();
    await expect(page.getByRole("status")).toContainText("Si hay una cuenta con ese email");
  });
});
