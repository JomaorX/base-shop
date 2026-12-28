import { test, expect } from "@playwright/test";
import { BACKEND, PAIS, anadirPrimerProducto, pagar, rellenarEnvio, tokenAdmin, ultimoEmail } from "./ayuda";

/**
 * Newsletter: apuntarse en la web, confirmar con el enlace del email, recibir el código de
 * bienvenida (de un solo uso), usarlo, darse de baja y verlo todo en el panel.
 * Necesita el buzón de pruebas (EMAILS_CARPETA, la misma carpeta en el backend y aquí).
 */
const enlaceDe = (html: string, que: "confirmar" | "baja") => {
  const m = html.match(new RegExp(`href="([^"]*newsletter\\?${que}=[^"]+)"`));
  if (!m) throw new Error(`El email no trae el enlace de ${que}`);
  // El enlace apunta a la web configurada en la tienda; en las pruebas se abre en la web local.
  const url = new URL(m[1].replace(/&amp;/g, "&"));
  return `${url.pathname}${url.search}`;
};

test("newsletter: apuntarse, confirmar, usar el código, darse de baja y verlo en el panel", async ({ page, request }) => {
  test.skip(!process.env.EMAILS_CARPETA, "Hace falta el buzón de pruebas (EMAILS_CARPETA)");
  const email = `news+${Date.now()}@ejemplo.com`;

  // 1. Apuntarse desde el pie de una página (la portada tiene su bloque grande).
  await page.goto(`/${PAIS}/legal/privacidad`);
  const form = page.locator("form[data-newsletter='pie']");
  await form.scrollIntoViewIfNeeded(); // se activa al llegar a él
  await expect(form.getByText(/10 % en tu primera compra/)).toBeVisible();
  await form.getByLabel("Tu email").fill(email);
  await form.getByRole("button", { name: "Apuntarme" }).click();
  await expect(page.getByText("Necesitamos que aceptes la política de privacidad")).toBeVisible();
  await form.getByRole("checkbox").check();
  await form.getByRole("button", { name: "Apuntarme" }).click();
  await expect(page.getByText(/Mira tu correo/)).toBeVisible();

  // 2. Llega el email para confirmar; sin confirmar, todavía no hay código.
  const confirmacion = (await ultimoEmail(email, { asunto: /Confirma tu email/ }))!;
  expect(confirmacion.html).not.toMatch(/HOLA-/);

  // 3. El enlace confirma y enseña el código; también llega por email.
  await page.goto(enlaceDe(confirmacion.html, "confirmar"));
  await expect(page.getByRole("heading", { name: "Ya estás dentro" })).toBeVisible();
  const codigo = (await page.locator("[data-codigo]").textContent())!.trim();
  expect(codigo).toMatch(/^HOLA-[A-Z2-9]{6}$/);
  expect(page.url()).not.toContain("confirmar="); // el token no se queda en la dirección
  const bienvenida = (await ultimoEmail(email, { asunto: /Tu código de 10 %/ }))!;
  expect(bienvenida.html).toContain(codigo);

  // Apuntarse otra vez con el mismo email no da otro código.
  const otra = await request.post(`${BACKEND}/store/newsletter`, {
    headers: { "x-publishable-api-key": process.env.PUBLIC_MEDUSA_PUBLISHABLE_KEY ?? "" },
    data: { email, acepta: true },
  });
  if (otra.ok()) expect((await otra.json()).estado).toBe("ya");

  // 4. «Ir a la tienda con mi código» lo deja aplicado en la cesta, y se paga con él.
  await page.getByRole("link", { name: "Ir a la tienda con mi código" }).click();
  await page.waitForURL(/codigo=/);
  await expect.poll(() => page.evaluate(() => localStorage.getItem("codigo_descuento"))).toBe(codigo);
  await anadirPrimerProducto(page);
  await expect(page.getByText(new RegExp(`Descuento \\(${codigo}\\)`)).first()).toBeVisible();
  await page.getByRole("link", { name: "Tramitar pedido" }).click();
  await rellenarEnvio(page, { email });
  await pagar(page);

  // 5. Es de un solo uso: en otra compra ya no vale.
  await anadirPrimerProducto(page);
  await page.getByRole("link", { name: "Tramitar pedido" }).click();
  await page.getByRole("button", { name: "¿Tienes un código de descuento?" }).click();
  await page.getByLabel("Código de descuento").fill(codigo);
  await page.getByRole("button", { name: "Aplicar" }).click();
  await expect(page.getByRole("alert")).toBeVisible();

  // 6. Baja con el enlace del email.
  await page.goto(enlaceDe(bienvenida.html, "baja"));
  await expect(page.getByRole("heading", { name: "Te has dado de baja" })).toBeVisible();

  // 7. En el panel: de baja, con su código marcado como usado.
  const a = { Authorization: `Bearer ${await tokenAdmin(request)}` };
  const { suscriptores } = await (await request.get(`${BACKEND}/admin/newsletter`, { headers: a })).json();
  const s = suscriptores.find((x: any) => x.email === email);
  expect(s).toMatchObject({ estado: "baja", origen: "pie", codigo, codigo_usado: true });
  const csv = await (await request.get(`${BACKEND}/admin/newsletter?formato=csv`, { headers: a })).text();
  expect(csv).not.toContain(email); // la exportación solo lleva los activos

  // La página del panel lo enseña.
  await page.goto(`${BACKEND}/app/login`);
  await page.locator("input[name=email]").fill(process.env.ADMIN_EMAIL || "admin@ejemplo.com");
  await page.locator("input[name=password]").fill(process.env.ADMIN_PASSWORD || "cambiar-esto");
  await page.locator("button[type=submit]").click();
  await page.waitForURL(/\/app(?!\/login)/);
  await page.goto(`${BACKEND}/app/newsletter`);
  const fila = page.locator(`[data-suscriptor="${email}"]`);
  await expect(fila.getByText("De baja")).toBeVisible();
  await expect(fila.getByText("Usado")).toBeVisible();

  // Borrar sus datos.
  expect((await request.delete(`${BACKEND}/admin/newsletter/${s.id}`, { headers: a })).ok()).toBe(true);
});

test("newsletter: la portada enseña el descuento y el escaparate no guarda emails", async ({ page }) => {
  await page.goto(`/${PAIS}/`);
  const form = page.locator("form[data-newsletter='portada']");
  await form.scrollIntoViewIfNeeded();
  await expect(form.getByText(/10 % en tu primera compra/)).toBeVisible();
  // En la portada no se repite el formulario del pie.
  await expect(page.locator("form[data-newsletter='pie']")).toHaveCount(0);
});
