import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { PAIS } from "./ayuda";

/**
 * Accesibilidad básica (las mismas reglas que usa Lighthouse): contraste, textos alternativos,
 * etiquetas de formularios, orden de los títulos… Si algo falla, el mensaje dice qué y dónde.
 */
const paginas = ["", "/relojes", "/producto/clasico-39", "/checkout", "/legal/condiciones", "/mi-pedido"];

for (const ruta of paginas) {
  test(`accesibilidad: /${PAIS}${ruta || "/"}`, async ({ page }) => {
    await page.goto(`/${PAIS}${ruta}`);
    await page.waitForLoadState("networkidle");
    const { violations } = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"])
      // Los marcos de Stripe son suyos y no los podemos cambiar.
      .exclude("iframe")
      .analyze();
    const resumen = violations.map((v) => `${v.id} (${v.impact}): ${v.help}\n    ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join("\n    ")}`);
    expect(resumen, resumen.join("\n")).toEqual([]);
  });
}
