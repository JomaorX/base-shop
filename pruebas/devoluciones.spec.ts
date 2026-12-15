import { test, expect, type Page } from "@playwright/test";
import { BACKEND, PAIS, anadirPrimerProducto, pagar, rellenarEnvio, tokenAdmin } from "./ayuda";

async function comprar(page: Page, email: string) {
  await anadirPrimerProducto(page);
  await page.getByRole("link", { name: "Tramitar pedido" }).click();
  await rellenarEnvio(page, { email });
  const id = (await pagar(page))!;
  const numero = await page.evaluate(() => sessionStorage.getItem("pedido_numero"));
  return { id, numero: numero! };
}

test.describe.serial("Seguimiento y devoluciones", () => {
  const email = `devolucion+${Date.now()}@ejemplo.com`;
  let pedido = { id: "", numero: "" };
  let token = "";

  test("el cliente encuentra su pedido con email y número", async ({ page, request }) => {
    token = await tokenAdmin(request);
    pedido = await comprar(page, email);
    await page.getByRole("link", { name: "Ver mi pedido" }).click();
    await expect(page.getByRole("heading", { name: `Pedido nº ${pedido.numero}` })).toBeVisible();
    await expect(page.locator("[aria-current=step]")).toHaveText("Preparando");
    await expect(page.getByRole("button", { name: "Cancelar el pedido" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Devolver artículos" })).toHaveCount(0);
  });

  test("con otro email no se ve nada", async ({ page }) => {
    await page.goto(`/${PAIS}/mi-pedido`);
    await page.getByLabel("Email del pedido").fill("otra.persona@ejemplo.com");
    await page.getByLabel("Número de pedido").fill(pedido.numero);
    await page.getByRole("button", { name: "Ver mi pedido" }).click();
    await expect(page.getByRole("alert")).toContainText("No encontramos");
  });

  test("tras el envío ve el seguimiento y pide una devolución", async ({ page, request }) => {
    const h = { Authorization: `Bearer ${token}` };
    expect((await request.post(`${BACKEND}/admin/pedidos/${pedido.id}/enviar`, { headers: h, data: { transportista: "ups", seguimiento: "1Z999PRUEBA" } })).ok()).toBeTruthy();
    await page.goto(`/${PAIS}/mi-pedido?numero=${pedido.numero}&email=${encodeURIComponent(email)}`);
    await expect(page.locator("[aria-current=step]")).toHaveText("Enviado");
    await expect(page.getByRole("link", { name: "Seguir el envío" })).toHaveAttribute("href", /1Z999PRUEBA/);
    await page.getByRole("button", { name: "Devolver artículos" }).click();
    await page.getByRole("button", { name: "Solicitar la devolución" }).click();
    await expect(page.getByRole("alert")).toContainText("motivo");
    await page.getByLabel("No me convence").check();
    await page.getByRole("button", { name: "Solicitar la devolución" }).click();
    await expect(page.getByRole("status")).toContainText("Hemos recibido tu solicitud");
    await expect(page.getByText(/La estamos revisando/)).toBeVisible();
  });

  test("la tienda la aprueba y la recibe: stock, rectificativa y estado", async ({ page, request }) => {
    const h = { Authorization: `Bearer ${token}` };
    const { solicitudes } = await (await request.get(`${BACKEND}/admin/devoluciones?order_id=${pedido.id}`, { headers: h })).json();
    expect(solicitudes).toHaveLength(1);
    const s = solicitudes[0];
    expect((await request.post(`${BACKEND}/admin/devoluciones/${s.id}/recibir`, { headers: h, data: {} })).status()).toBe(400);
    expect((await request.post(`${BACKEND}/admin/devoluciones/${s.id}/aprobar`, { headers: h, data: { mensaje: "Envíalo cuando quieras" } })).ok()).toBeTruthy();
    const r = await request.post(`${BACKEND}/admin/devoluciones/${s.id}/recibir`, { headers: h, data: { reembolsar: true } });
    expect(r.ok()).toBeTruthy();
    const fin = (await r.json()).solicitud;
    expect(fin.estado).toBe("recibida");
    expect(fin.rectificativa).toMatch(/R\d{4}-/);
    await page.goto(`/${PAIS}/mi-pedido?numero=${pedido.numero}&email=${encodeURIComponent(email)}`);
    await expect(page.getByText(/Recibida y reembolsada|te devolvemos el dinero/)).toBeVisible();
    await expect(page.getByRole("button", { name: "Devolver artículos" })).toHaveCount(0);
  });

  test("cancelar un pedido que aún no ha salido", async ({ page, request }) => {
    const otro = await comprar(page, email);
    await page.goto(`/${PAIS}/mi-pedido?numero=${otro.numero}&email=${encodeURIComponent(email)}`);
    await page.getByRole("button", { name: "Cancelar el pedido" }).click();
    await page.getByRole("button", { name: "Pedir la cancelación" }).click();
    await expect(page.getByRole("status")).toContainText("cancelación");
    const h = { Authorization: `Bearer ${token}` };
    const { solicitudes } = await (await request.get(`${BACKEND}/admin/devoluciones?order_id=${otro.id}`, { headers: h })).json();
    expect((await request.post(`${BACKEND}/admin/devoluciones/${solicitudes[0].id}/aprobar`, { headers: h, data: {} })).ok()).toBeTruthy();
    await page.reload();
    await expect(page.getByText("Este pedido está cancelado")).toBeVisible();
    await expect
      .poll(async () => {
        const { facturas } = await (await request.get(`${BACKEND}/admin/pedidos/${otro.id}/factura`, { headers: h })).json();
        return Math.abs(facturas.reduce((t: number, f: any) => t + f.importes.total, 0));
      })
      .toBeLessThan(0.01);
  });
});
