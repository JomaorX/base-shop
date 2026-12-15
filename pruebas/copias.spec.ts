import { test, expect } from "@playwright/test";
import { BACKEND, tokenAdmin } from "./ayuda";

test.describe.serial("Copias de seguridad desde el panel", () => {
  let h: Record<string, string> = {};
  test.beforeAll(async ({ request }) => {
    h = { Authorization: `Bearer ${await tokenAdmin(request)}` };
  });

  test("hace una copia, aparece en la lista y se puede descargar", async ({ request }) => {
    const antes = await (await request.get(`${BACKEND}/admin/copias`, { headers: h })).json();
    const r = await request.post(`${BACKEND}/admin/copias/hacer`, { headers: h, timeout: 120_000 });
    expect(r.ok(), await r.text()).toBeTruthy();
    const despues = await (await request.get(`${BACKEND}/admin/copias`, { headers: h })).json();
    const nueva = despues.locales.find((c: { nombre: string }) => !antes.locales.some((a: { nombre: string }) => a.nombre === c.nombre));
    expect(nueva, "La copia nueva no sale en la lista").toBeTruthy();
    expect(nueva.facturas).toBeGreaterThanOrEqual(0);

    const archivo = await request.get(`${BACKEND}/admin/copias/${nueva.nombre}`, { headers: h });
    expect(archivo.ok()).toBeTruthy();
    expect((await archivo.body()).length).toBe(nueva.bytes);
  });

  test("el ensayo restaura la copia en una base aparte y todo cuadra", async ({ request }) => {
    const r = await request.post(`${BACKEND}/admin/copias/probar`, { headers: h, timeout: 180_000 });
    const d = await r.json();
    expect(r.ok(), d.salida).toBeTruthy();
    expect(d.salida).toContain("Prueba superada");
  });

  test("no deja descargar nada que no sea una copia", async ({ request }) => {
    expect((await request.get(`${BACKEND}/admin/copias/..%2F.env`, { headers: h })).status()).toBe(400);
    expect((await request.get(`${BACKEND}/admin/copias/tienda-2020-01-01_0000.dump`, { headers: h })).status()).toBe(404);
    expect((await request.get(`${BACKEND}/admin/copias`)).status()).toBe(401);
  });
});
