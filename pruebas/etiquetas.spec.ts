import { test, expect, type Page } from "@playwright/test";
import { BACKEND, anadirPrimerProducto, pagar, rellenarEnvio, tokenAdmin } from "./ayuda";
import { arrancarSendcloudFalso } from "./sendcloud-falso";

/**
 * Etiquetas de envío con Sendcloud, contra un Sendcloud falso (pruebas/sendcloud-falso.ts).
 * El backend tiene que arrancar con SENDCLOUD_URL=http://localhost:9911/api/v3 y unas claves;
 * si no, la prueba se salta.
 */
async function comprar(page: Page, email: string) {
  await anadirPrimerProducto(page);
  await page.getByRole("link", { name: "Tramitar pedido" }).click();
  await rellenarEnvio(page, { email, cp: "03690", ciudad: "San Vicente del Raspeig" });
  return (await pagar(page))!;
}

test("etiqueta de envío: elegir transportista, crear, anular, descargar y enviar", async ({ page, request }) => {
  test.skip(!process.env.SENDCLOUD_URL?.includes("9911"), "El backend no está conectado al Sendcloud falso");
  const a = { Authorization: `Bearer ${await tokenAdmin(request)}` };
  const pedido = await comprar(page, `etiqueta+${Date.now()}@ejemplo.com`);
  const estado = await (await request.get(`${BACKEND}/admin/pedidos/${pedido}/etiqueta`, { headers: a })).json();
  test.skip(!estado.activo, "El backend no tiene las claves de Sendcloud");
  expect(estado.etiqueta).toBeNull();

  const sendcloud = await arrancarSendcloudFalso();
  try {
    await page.goto(`${BACKEND}/app/login`);
    await page.locator("input[name=email]").fill(process.env.ADMIN_EMAIL || "admin@ejemplo.com");
    await page.locator("input[name=password]").fill(process.env.ADMIN_PASSWORD || "cambiar-esto");
    await page.locator("button[type=submit]").click();
    await page.waitForURL(/\/app(?!\/login)/);
    await page.goto(`${BACKEND}/app/orders/${pedido}`);
    const caja = page.locator("[data-etiqueta-envio]");

    // Transportistas con su precio, el más barato primero.
    await caja.getByLabel("Peso (kg)").fill("1,5");
    await caja.getByRole("button", { name: "Ver transportistas" }).click();
    const opciones = caja.getByRole("radiogroup", { name: "Transportista" }).getByRole("radio");
    await expect(opciones).toHaveCount(3);
    await expect(caja.getByRole("radiogroup").locator("label").first()).toContainText("Correos Paq Estándar");
    await expect(caja.getByRole("radiogroup").locator("label").first()).toContainText("4,20 €");
    const consulta = sendcloud.llamadas.find((l) => l.ruta === "/shipping-options")!;
    expect(consulta.cuerpo.to_address).toEqual({ country_code: "ES", postal_code: "03690" });
    expect(consulta.cuerpo.parcels[0].weight).toEqual({ value: "1.500", unit: "kg" });

    // Crear con SEUR y anularla.
    await caja.getByText("SEUR 24").click();
    await caja.getByRole("button", { name: /Crear etiqueta 5,95/ }).click();
    await expect(caja.getByText(/SEUR · PQ\d+ES · 5,95/)).toBeVisible();
    const creada = sendcloud.llamadas.find((l) => l.ruta === "/shipments/announce")!;
    expect(creada.cuerpo.to_address).toMatchObject({ postal_code: "03690", city: "San Vicente del Raspeig", country_code: "ES" });
    expect(creada.cuerpo.ship_with.properties).toEqual({ shipping_option_code: "seur:24", contract_id: 12 });
    expect(creada.cuerpo.from_address.postal_code).toBeTruthy();
    page.once("dialog", (d) => d.accept());
    await caja.getByRole("button", { name: "Anular" }).click();
    await expect(caja.getByRole("button", { name: "Ver transportistas" })).toBeVisible();
    expect(sendcloud.llamadas.some((l) => /^\/shipments\/envio-\d+\/cancel$/.test(l.ruta))).toBe(true);

    // Otra vez, con un transportista que no está en nuestra lista: se envía con su nombre y su enlace.
    await caja.getByRole("button", { name: "Ver transportistas" }).click();
    await caja.getByText("Nuevo Express").click();
    await caja.getByRole("button", { name: /Crear etiqueta 7,10/ }).click();
    await expect(caja.getByText(/Nuevo Express · PQ\d+ES/)).toBeVisible();
    const { etiqueta } = await (await request.get(`${BACKEND}/admin/pedidos/${pedido}/etiqueta`, { headers: a })).json();

    // El PDF se descarga a través del backend.
    const pdf = await request.get(`${BACKEND}/admin/pedidos/${pedido}/etiqueta/pdf`, { headers: a });
    expect(pdf.headers()["content-type"]).toContain("application/pdf");
    expect((await pdf.body()).toString()).toContain(`etiqueta falsa ${etiqueta.bulto_id}`);

    // «Marcar como enviado» ya viene relleno con el seguimiento.
    await expect(page.getByPlaceholder("Lo tienes en la etiqueta")).toHaveValue(etiqueta.seguimiento);
    await page.getByRole("button", { name: "Marcar como enviado" }).click();
    await expect(page.getByText("Pedido enviado")).toBeVisible();
    const { envios } = await (await request.get(`${BACKEND}/admin/pedidos/${pedido}/enviar`, { headers: a })).json();
    expect(envios[0].metadata.transportista).toBe("Nuevo Express");
    expect(envios[0].labels[0]).toMatchObject({
      tracking_number: etiqueta.seguimiento,
      tracking_url: etiqueta.url_seguimiento,
      label_url: `/admin/pedidos/${pedido}/etiqueta/pdf`,
    });
  } finally {
    await sendcloud.cerrar();
  }
});
