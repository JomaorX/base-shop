import { test, expect } from "@playwright/test";
import { BACKEND, PAIS, anadirPrimerProducto, firma, pagar, rellenarEnvio, tokenAdmin } from "./ayuda";

/** Lo que pasa después de la compra: envío, rectificativa, opinión y emails. */
test.describe.serial("Después de la compra", () => {
  let pedido = "";
  let token = "";

  test("se hace un pedido", async ({ page, request }) => {
    token = await tokenAdmin(request);
    await anadirPrimerProducto(page);
    await page.getByRole("link", { name: "Tramitar pedido" }).click();
    await rellenarEnvio(page);
    pedido = (await pagar(page))!;
    expect(pedido).toMatch(/^order_/);
  });

  test("el pedido tiene factura en el panel", async ({ request }) => {
    const h = { Authorization: `Bearer ${token}` };
    await expect
      .poll(async () => (await (await request.get(`${BACKEND}/admin/pedidos/${pedido}/factura`, { headers: h })).json()).facturas.length)
      .toBe(1);
  });

  test("albarán y envío con seguimiento", async ({ request }) => {
    const h = { Authorization: `Bearer ${token}` };
    const albaran = await request.get(`${BACKEND}/admin/pedidos/${pedido}/albaran`, { headers: h });
    expect(albaran.headers()["content-type"]).toContain("application/pdf");
    const r = await request.post(`${BACKEND}/admin/pedidos/${pedido}/enviar`, { headers: h, data: { transportista: "dhl", seguimiento: "PRUEBA123456" } });
    expect(r.ok()).toBeTruthy();
    expect((await r.json()).envio.tracking_url).toContain("PRUEBA123456");
    const otra = await request.post(`${BACKEND}/admin/pedidos/${pedido}/enviar`, { headers: h, data: { transportista: "dhl", seguimiento: "PRUEBA123456" } });
    expect(otra.status()).toBe(400);
  });

  test("rectificativa parcial y luego total, sin pasarse", async ({ request }) => {
    const h = { Authorization: `Bearer ${token}` };
    const { facturas } = await (await request.get(`${BACKEND}/admin/pedidos/${pedido}/factura`, { headers: h })).json();
    const f = facturas[0];
    expect((await request.post(`${BACKEND}/admin/facturas/${f.id}/rectificar`, { headers: h, data: { importe: 10, motivo: "Prueba" } })).ok()).toBeTruthy();
    expect((await request.post(`${BACKEND}/admin/facturas/${f.id}/rectificar`, { headers: h, data: { importe: 100000 } })).status()).toBe(400);
    expect((await request.post(`${BACKEND}/admin/facturas/${f.id}/rectificar`, { headers: h, data: {} })).ok()).toBeTruthy();
    expect((await request.post(`${BACKEND}/admin/facturas/${f.id}/rectificar`, { headers: h, data: {} })).status()).toBe(400);
    const todas = (await (await request.get(`${BACKEND}/admin/pedidos/${pedido}/factura`, { headers: h })).json()).facturas;
    const suma = todas.reduce((s: number, x: any) => s + x.importes.total, 0);
    expect(Math.abs(suma)).toBeLessThan(0.01);
  });

  test("el comprador opina desde el enlace del email", async ({ page }) => {
    const t = firma(`resena:${pedido}`);
    await page.goto(`/${PAIS}/opinar?o=${pedido}&t=${t}`);
    await page.getByRole("button", { name: /5 de 5/ }).first().click();
    await page.getByPlaceholder("En pocas palabras").first().fill("Prueba automática");
    await page.locator("textarea").first().fill("Opinión de prueba escrita por las pruebas automáticas de la tienda.");
    await page.getByRole("button", { name: "Publicar opinión" }).first().click();
    await expect(page.getByText("¡Gracias!").first()).toBeVisible();
    await page.goto(`/${PAIS}/opinar?o=${pedido}&t=falso`);
    await expect(page.getByText(/no es válido/)).toBeVisible();
  });

  test("las vistas previas de los emails funcionan", async ({ request }) => {
    const h = { Authorization: `Bearer ${token}` };
    for (const tipo of ["pedido", "enviado", "resena"]) {
      const r = await request.get(`${BACKEND}/admin/emails/${tipo}`, { headers: h });
      expect(r.ok(), `email ${tipo}`).toBeTruthy();
      expect(await r.text()).toContain("<html");
    }
  });

  test("libro de facturas para la gestoría", async ({ request }) => {
    const h = { Authorization: `Bearer ${token}` };
    const r = await request.get(`${BACKEND}/admin/facturas?formato=csv`, { headers: h });
    expect(r.headers()["content-type"]).toContain("text/csv");
    expect(await r.text()).toContain("Número;Tipo");
  });
});
