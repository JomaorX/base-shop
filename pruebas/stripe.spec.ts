import { test, expect, type Frame, type Page } from "@playwright/test";
import { BACKEND, PAIS, anadirPrimerProducto, envBackend, envWeb, rellenarEnvio, tokenAdmin } from "./ayuda";

/**
 * Pagos de verdad contra Stripe en MODO PRUEBA (no se cobra nada).
 * Solo se ejecutan si hay claves de prueba: STRIPE_API_KEY=sk_test_… en backend/.env
 * y PUBLIC_STRIPE_KEY=pk_test_… en storefront/.env (en GitHub, como secretos del repositorio).
 * Tarjetas de prueba de Stripe: https://docs.stripe.com/testing
 */
const secreta = envBackend("STRIPE_API_KEY") ?? "";
const publica = envWeb("PUBLIC_STRIPE_KEY") ?? "";
const hayStripe = secreta.startsWith("sk_test_") && publica.startsWith("pk_test_");

test.skip(!hayStripe, "Sin claves de prueba de Stripe (sk_test_ y pk_test_): no se prueban los pagos con tarjeta");
test.describe.configure({ mode: "serial", timeout: 120_000 });

const TARJETA_OK = "4242424242424242";
const TARJETA_RECHAZADA = "4000000000000002";
const TARJETA_3DS = "4000002760003184";

/** El formulario de pago de Stripe va dentro de un iframe suyo: buscamos el que tiene el campo de tarjeta. */
async function marco(page: Page, limite = 40_000): Promise<Frame> {
  const fin = Date.now() + limite;
  while (Date.now() < fin) {
    for (const f of page.frames()) {
      if (f === page.mainFrame()) continue;
      if (await f.locator('input[name="number"]').count().catch(() => 0)) return f;
    }
    await page.waitForTimeout(500);
  }
  // No ha aparecido: contamos qué hay para poder arreglarlo desde el registro de GitHub.
  const marcos = page.frames().map((f) => `${f.name() || "(sin nombre)"} ${f.url().slice(0, 90)}`);
  const pago = await page.locator("section", { hasText: "3. Pago" }).innerText().catch(() => "(sin sección de pago)");
  const campos = [];
  for (const f of page.frames()) campos.push(...(await f.locator("input").evaluateAll((xs) => xs.map((x) => (x as HTMLInputElement).name).filter(Boolean)).catch(() => [])));
  throw new Error(`No aparece el campo de tarjeta de Stripe.\nSección de pago: ${pago}\nMarcos:\n  ${marcos.join("\n  ")}\nCampos: ${campos.join(", ")}`);
}

async function hastaElPago(page: Page, email: string) {
  vigilar(page);
  await anadirPrimerProducto(page);
  await page.getByRole("link", { name: "Tramitar pedido" }).click();
  await rellenarEnvio(page, { email });
  await page.getByRole("button", { name: "Continuar", exact: true }).click();
  await page.getByRole("button", { name: "Continuar al pago" }).click();
  // Esperar a que carguen las formas de pago; si también está el pago de prueba, elegir Stripe.
  await expect(page.getByText(/Tarjeta, Apple Pay, Google Pay o Bizum/)).toBeVisible({ timeout: 20_000 });
  const stripe = page.getByRole("radio", { name: /Tarjeta, Apple Pay/ });
  if (await stripe.count()) await stripe.check();
  await marco(page);
}

async function tarjeta(page: Page, numero: string) {
  const f = await marco(page);
  await f.locator('input[name="number"]').fill(numero);
  await f.locator('input[name="expiry"]').fill("12 / 34");
  await f.locator('input[name="cvc"]').fill("123");
  const pais = f.locator('select[name="country"]');
  if (await pais.count()) await pais.selectOption("ES");
}

/** Apunta las llamadas al backend y los mensajes de la consola, para el diagnóstico. */
const registro = new WeakMap<Page, string[]>();
function vigilar(page: Page) {
  const r: string[] = [];
  registro.set(page, r);
  page.on("console", (m) => r.push(`consola ${m.type()}: ${m.text().slice(0, 200)}`));
  page.on("pageerror", (e) => r.push(`error JS: ${e.message.slice(0, 200)}`));
  page.on("response", (x) => {
    if (/localhost:9000|stripe\.com\/v1/.test(x.url())) r.push(`${x.request().method()} ${x.url().replace(/\?.*/, "").slice(0, 110)} → ${x.status()}`);
  });
  page.on("requestfailed", (q) => r.push(`FALLA ${q.method()} ${q.url().slice(0, 110)}: ${q.failure()?.errorText}`));
}

/** Espera la página de "pedido confirmado"; si no llega, cuenta qué pone la página de pago. */
async function esperarConfirmacion(page: Page) {
  try {
    // Comprobamos la dirección (no el evento de carga, que puede haber pasado ya).
    await expect(page).toHaveURL(new RegExp(`/${PAIS}/pedido/confirmado`), { timeout: 60_000 });
    await expect.poll(() => page.evaluate(() => sessionStorage.getItem("pedido_id")), { timeout: 15_000 }).toBeTruthy();
  } catch {
    const pago = await page.locator("section", { hasText: "3. Pago" }).innerText().catch(() => "(no se ve la sección de pago)");
    const marcos = page.frames().map((f) => `${f.name() || "(sin nombre)"} ${f.url().slice(0, 80)}`);
    const r = (registro.get(page) ?? []).slice(-40);
    throw new Error(`No se llegó a la confirmación. URL: ${page.url()}\nSección de pago: ${pago}\nMarcos:\n  ${marcos.join("\n  ")}\nÚltimo registro:\n  ${r.join("\n  ")}`);
  }
}

const pagarBoton = (page: Page) => page.getByRole("button", { name: /Pagar y confirmar/ });

async function pagosDe(request: Parameters<typeof tokenAdmin>[0], id: string) {
  const h = { Authorization: `Bearer ${await tokenAdmin(request)}` };
  const r = await request.get(
    `${BACKEND}/admin/orders/${id}?fields=status,payment_collections.payments.provider_id,payment_collections.payments.captured_at,payment_collections.payments.amount,payment_collections.payments.refunds.amount`,
    { headers: h }
  );
  expect(r.ok()).toBeTruthy();
  const { order } = await r.json();
  return { order, pagos: order.payment_collections.flatMap((c: any) => c.payments) as any[] };
}

/** Pulsa «Complete» en la pantalla de prueba de 3D Secure de Stripe, esté en el marco que esté. */
async function completar3DS(page: import("@playwright/test").Page) {
  const fin = Date.now() + 60_000;
  while (Date.now() < fin) {
    for (const f of page.frames()) {
      const boton = f.locator("#test-source-authorize-3ds, button:text-matches('^\\s*complete\\s*$', 'i'), button:text-matches('^\\s*completar\\s*$', 'i')");
      if (await boton.count().catch(() => 0)) {
        await boton.first().click({ timeout: 5_000 }).catch(() => {});
        // Si el marco desaparece, ya está.
        await page.waitForTimeout(1_000);
        if (!(await boton.count().catch(() => 0))) return;
      }
    }
    await page.waitForTimeout(500);
  }
  throw new Error(`No apareció el botón de 3D Secure. Marcos: ${page.frames().map((f) => f.url().slice(0, 80)).join(" | ")}`);
}

test.describe("Pagos con Stripe (modo prueba)", () => {
  const email = `stripe+${Date.now()}@ejemplo.com`;
  let pedido = { id: "", numero: "" };

  test("una tarjeta rechazada avisa y no crea pedido", async ({ page }) => {
    await hastaElPago(page, email);
    await tarjeta(page, TARJETA_RECHAZADA);
    await pagarBoton(page).click();
    await expect(page.getByText(/rechaz|declin/i).first()).toBeVisible({ timeout: 30_000 });
    await expect(page).toHaveURL(/\/checkout/);
  });

  test("pago con tarjeta: pedido creado, cobrado en Stripe y con factura", async ({ page, request }) => {
    await hastaElPago(page, email);
    await tarjeta(page, TARJETA_OK);
    await pagarBoton(page).click();
    await esperarConfirmacion(page);
    pedido = {
      id: (await page.evaluate(() => sessionStorage.getItem("pedido_id")))!,
      numero: (await page.evaluate(() => sessionStorage.getItem("pedido_numero")))!,
    };
    const { pagos } = await pagosDe(request, pedido.id);
    expect(pagos).toHaveLength(1);
    expect(pagos[0].provider_id).toBe("pp_stripe_stripe");
    expect(pagos[0].captured_at, "El pago debería quedar cobrado (capture: true)").toBeTruthy();
    const h = { Authorization: `Bearer ${await tokenAdmin(request)}` };
    const { facturas } = await (await request.get(`${BACKEND}/admin/pedidos/${pedido.id}/factura`, { headers: h })).json();
    expect(facturas.length).toBe(1);
    expect(facturas[0].importes.total).toBeCloseTo(Number(pagos[0].amount), 2);
  });

  test("tarjeta con verificación del banco (3D Secure)", async ({ page, request }) => {
    await hastaElPago(page, email);
    await tarjeta(page, TARJETA_3DS);
    await pagarBoton(page).click();
    // La pantalla de prueba del banco va en marcos de Stripe anidados (no siempre igual):
    // buscamos su botón «Complete» en todos los marcos de la página.
    await completar3DS(page);
    await esperarConfirmacion(page);
    const id = (await page.evaluate(() => sessionStorage.getItem("pedido_id")))!;
    const { pagos } = await pagosDe(request, id);
    expect(pagos[0].captured_at).toBeTruthy();
  });

  test("devolución recibida: el dinero vuelve a la tarjeta por Stripe", async ({ page, request }) => {
    test.skip(!pedido.id, "Depende de la compra anterior");
    const h = { Authorization: `Bearer ${await tokenAdmin(request)}` };
    expect((await request.post(`${BACKEND}/admin/pedidos/${pedido.id}/enviar`, { headers: h, data: { transportista: "correos", seguimiento: "PQ000STRIPE" } })).ok()).toBeTruthy();
    await page.goto(`/${PAIS}/mi-pedido?numero=${pedido.numero}&email=${encodeURIComponent(email)}`);
    await page.getByRole("button", { name: "Devolver artículos" }).click();
    await page.getByLabel("No me convence").check();
    await page.getByRole("button", { name: "Solicitar la devolución" }).click();
    await expect(page.getByRole("status")).toContainText("Hemos recibido tu solicitud");

    const { solicitudes } = await (await request.get(`${BACKEND}/admin/devoluciones?order_id=${pedido.id}`, { headers: h })).json();
    const s = solicitudes[0];
    expect((await request.post(`${BACKEND}/admin/devoluciones/${s.id}/aprobar`, { headers: h, data: {} })).ok()).toBeTruthy();
    const r = await request.post(`${BACKEND}/admin/devoluciones/${s.id}/recibir`, { headers: h, data: { reembolsar: true } });
    expect(r.ok(), await r.text()).toBeTruthy();
    const fin = (await r.json()).solicitud;
    expect(fin.reembolso, "El reembolso por Stripe debería hacerse solo").toBe("hecho");
    const { pagos } = await pagosDe(request, pedido.id);
    const devuelto = (pagos[0].refunds ?? []).reduce((t: number, x: any) => t + Number(x.amount), 0);
    expect(devuelto).toBeCloseTo(Number(fin.importe), 2);
    await page.reload();
    await expect(page.getByText(/Recibida y reembolsada/)).toBeVisible();
  });

  test("cancelar un pedido pagado con tarjeta devuelve el dinero", async ({ page, request }) => {
    await hastaElPago(page, email);
    await tarjeta(page, TARJETA_OK);
    await pagarBoton(page).click();
    await esperarConfirmacion(page);
    const id = (await page.evaluate(() => sessionStorage.getItem("pedido_id")))!;
    const numero = (await page.evaluate(() => sessionStorage.getItem("pedido_numero")))!;
    await page.goto(`/${PAIS}/mi-pedido?numero=${numero}&email=${encodeURIComponent(email)}`);
    await page.getByRole("button", { name: "Cancelar el pedido" }).click();
    await page.getByRole("button", { name: "Pedir la cancelación" }).click();
    await expect(page.getByRole("status")).toContainText("cancelación");
    const h = { Authorization: `Bearer ${await tokenAdmin(request)}` };
    const { solicitudes } = await (await request.get(`${BACKEND}/admin/devoluciones?order_id=${id}`, { headers: h })).json();
    const a = await request.post(`${BACKEND}/admin/devoluciones/${solicitudes[0].id}/aprobar`, { headers: h, data: {} });
    expect(a.ok(), await a.text()).toBeTruthy();
    const { order, pagos } = await pagosDe(request, id);
    expect(order.status).toBe("canceled");
    const devuelto = (pagos[0].refunds ?? []).reduce((t: number, x: any) => t + Number(x.amount), 0);
    expect(devuelto, "Al cancelar, Stripe debería devolver todo lo cobrado").toBeCloseTo(Number(pagos[0].amount), 2);
  });
});
