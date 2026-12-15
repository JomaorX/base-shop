import { test, expect } from "@playwright/test";
import { BACKEND, anadirPrimerProducto, pagar, rellenarEnvio, tokenAdmin } from "./ayuda";

const hoy = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Madrid" });

test.describe.serial("Números del panel", () => {
  test("una compra se suma a ventas, pedidos, productos y a la serie del día", async ({ page, request }) => {
    const h = { Authorization: `Bearer ${await tokenAdmin(request)}` };
    const metricas = async () => {
      const r = await request.get(`${BACKEND}/admin/metricas?desde=${hoy()}&hasta=${hoy()}`, { headers: h });
      expect(r.ok()).toBeTruthy();
      return r.json();
    };
    const antes = await metricas();

    await anadirPrimerProducto(page);
    await page.getByRole("link", { name: "Tramitar pedido" }).click();
    await rellenarEnvio(page, { email: `numeros+${Date.now()}@ejemplo.com` });
    const id = (await pagar(page))!;
    const { facturas } = await (await request.get(`${BACKEND}/admin/pedidos/${id}/factura`, { headers: h })).json();
    const total = facturas[0].importes.total;

    const despues = await metricas();
    expect(despues.kpis.pedidos).toBeGreaterThanOrEqual(antes.kpis.pedidos + 1);
    expect(despues.kpis.ventas).toBeGreaterThanOrEqual(antes.kpis.ventas + total - 0.001);
    expect(despues.kpis.netas).toBeCloseTo(despues.kpis.ventas - despues.kpis.devuelto, 2);
    expect(despues.kpis.conversion).toBeGreaterThan(0);
    expect(despues.kpis.conversion).toBeLessThanOrEqual(1);
    expect(despues.kpis.ticket_medio).toBeGreaterThan(0);
    // Un solo día: la serie tiene un tramo y cuadra con la cabecera.
    expect(despues.periodo.agrupar).toBe("dia");
    expect(despues.serie).toHaveLength(1);
    expect(despues.serie[0].ventas).toBeCloseTo(despues.kpis.ventas, 2);
    expect(despues.productos.length).toBeGreaterThan(0);
  });

  test("fechas al revés: error claro", async ({ request }) => {
    const h = { Authorization: `Bearer ${await tokenAdmin(request)}` };
    const r = await request.get(`${BACKEND}/admin/metricas?desde=2026-12-10&hasta=2026-12-01`, { headers: h });
    expect(r.status()).toBe(400);
  });

  test("sin sesión de admin no se ve nada", async ({ request }) => {
    const r = await request.get(`${BACKEND}/admin/metricas`);
    expect(r.status()).toBe(401);
  });

  test("la página Números del panel se abre y enseña las cifras", async ({ page }) => {
    await page.goto(`${BACKEND}/app/login`);
    await page.locator("input[name=email]").fill(process.env.ADMIN_EMAIL || "admin@ejemplo.com");
    await page.locator("input[name=password]").fill(process.env.ADMIN_PASSWORD || "cambiar-esto");
    await page.locator("button[type=submit]").click();
    await page.waitForURL(/\/app(?!\/login)/);
    await page.goto(`${BACKEND}/app/numeros`);
    await expect(page.getByRole("heading", { name: "Números" })).toBeVisible();
    await expect(page.getByText("Ventas netas")).toBeVisible();
    await expect(page.getByRole("img", { name: /Ventas: gráfico de barras/ })).toBeVisible();
    await page.getByRole("button", { name: "Ver como tabla" }).click();
    await expect(page.getByRole("columnheader", { name: "Devuelto" })).toBeVisible();
  });
});
