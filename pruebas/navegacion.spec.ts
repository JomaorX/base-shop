import { test, expect } from "@playwright/test";
import { PAIS, vigilarErrores } from "./ayuda";

test.describe("Navegación", () => {
  test("la portada carga con productos y sin errores", async ({ page }) => {
    const errores = vigilarErrores(page);
    await page.goto(`/${PAIS}`);
    await expect(page.locator("h1")).toBeVisible();
    await expect(page.locator("#variantes [data-tarjeta]").first()).toBeVisible();
    expect(await page.locator("#variantes [data-tarjeta]").count()).toBeGreaterThan(0);
    expect(errores).toEqual([]);
  });

  test("el catálogo filtra por gama y lo recuerda en la URL", async ({ page, isMobile }) => {
    await page.goto(`/${PAIS}/relojes`);
    const todas = await page.locator("#rejilla > li:not([hidden])").count();
    const filtro = page.locator("[data-filtro]:not([data-filtro=''])").first();
    const gama = await filtro.getAttribute("data-filtro");
    await filtro.click();
    await expect(page).toHaveURL(new RegExp(`gama=${gama}`));
    const filtradas = await page.locator("#rejilla > li:not([hidden])").count();
    expect(filtradas).toBeGreaterThan(0);
    expect(filtradas).toBeLessThanOrEqual(todas);
    await page.reload();
    expect(await page.locator("#rejilla > li:not([hidden])").count()).toBe(filtradas);
    if (!isMobile) await expect(page.locator("[data-titulo-gama]")).not.toHaveText("Relojes");
  });

  test("la ficha elige la variante de la URL y cambia de foto", async ({ page }) => {
    const errores = vigilarErrores(page);
    await page.goto(`/${PAIS}/relojes`);
    const enlaces = page.locator("#rejilla [data-tarjeta]");
    const href = (await enlaces.nth(1).getAttribute("href"))!;
    const valor = decodeURIComponent(new URL(href, "http://x").searchParams.get("esfera") ?? "");
    await page.goto(href);
    await expect(page.locator("legend").first()).toContainText(valor);
    const opciones = page.locator("fieldset button[aria-pressed]");
    if ((await opciones.count()) > 1) {
      const estados = await opciones.evaluateAll((bs) => bs.map((b) => b.getAttribute("aria-pressed")));
      const otra = opciones.nth(estados.indexOf("false"));
      await otra.click();
      await expect(otra).toHaveAttribute("aria-pressed", "true");
      await expect(page).not.toHaveURL(new RegExp(`esfera=${encodeURIComponent(valor)}$`));
    }
    expect(errores).toEqual([]);
  });

  test("en móvil el menú se abre y lleva a una gama", async ({ page, isMobile }) => {
    test.skip(!isMobile, "solo móvil");
    await page.goto(`/${PAIS}`);
    await page.getByRole("button", { name: "Abrir menú" }).click();
    const menu = page.getByRole("navigation", { name: "Menú móvil" });
    await expect(menu).toBeVisible();
    await menu.locator("a[href*='gama=']").first().click();
    await expect(page).toHaveURL(/relojes.*gama=/);
  });

  test("no hay desbordamiento horizontal", async ({ page }) => {
    for (const ruta of [`/${PAIS}`, `/${PAIS}/relojes`]) {
      await page.goto(ruta);
      const ancho = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(ancho, `desborda en ${ruta}`).toBeLessThanOrEqual(1);
    }
  });

  test("SEO básico: sitemap, robots y 404", async ({ page, request }) => {
    expect((await request.get("/sitemap.xml")).ok()).toBeTruthy();
    expect((await request.get("/robots.txt")).ok()).toBeTruthy();
    await page.goto(`/${PAIS}/esto-no-existe`);
    await expect(page.locator("body")).toContainText(/no existe|no encontr|404/i);
  });
});
