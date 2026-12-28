import { defineConfig, devices } from "@playwright/test";

/**
 * Pruebas automáticas de la tienda: compran, facturan, envían y opinan como
 * lo haría una persona. Necesitan la tienda arrancada (npm run dev).
 *   npm run probar            → todas, sin ver el navegador
 *   npm run probar -- --ui    → con una ventana para verlas paso a paso
 * Las de la tienda Hilo necesitan su web: npm run dev -- hilo (si no está, se saltan).
 */
export default defineConfig({
  testDir: "./pruebas",
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"], ["html", { open: "never", outputFolder: "pruebas/informe" }]],
  use: {
    baseURL: process.env.TIENDA_URL || "http://localhost:8000",
    locale: "es-ES",
    // El ensayo de producción usa su propio certificado HTTPS (npm run ensayo).
    ignoreHTTPSErrors: true,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    // En este ordenador de pruebas hay Chrome instalado; si no, usa el Chromium de Playwright.
    ...(process.env.PW_CHROME ? { channel: "chrome" } : {}),
  },
  projects: [
    { name: "escritorio", use: { ...devices["Desktop Chrome"], viewport: { width: 1366, height: 900 } }, testIgnore: /hilo|ondas|contrapelo|escaparate|movil/ },
    { name: "movil", use: { ...devices["Pixel 7"] }, testMatch: /navegacion|movil/ },
    // El escaparate (demo sin backend), si hay una compilación sirviéndose en ESCAPARATE_URL.
    {
      name: "escaparate",
      testMatch: /escaparate/,
      use: { ...devices["Desktop Chrome"], viewport: { width: 1366, height: 900 }, baseURL: process.env.ESCAPARATE_URL || "http://localhost:8003" },
    },
    // Tercera tienda de ejemplo (peluquería): npm run dev -- hilo ondas la sirve en el puerto 8002.
    {
      name: "ondas",
      testMatch: /ondas/,
      use: { ...devices["Desktop Chrome"], viewport: { width: 1366, height: 900 }, baseURL: process.env.ONDAS_URL || "http://localhost:8002" },
    },
    // Cuarta tienda de ejemplo (barbería, aspecto «sombra»): su web, en el puerto 8004.
    {
      name: "contrapelo",
      testMatch: /contrapelo/,
      use: { ...devices["Desktop Chrome"], viewport: { width: 1366, height: 900 }, baseURL: process.env.CONTRAPELO_URL || "http://localhost:8004" },
    },
    // Segunda tienda de ejemplo (camisetas): npm run dev -- hilo la sirve en el puerto 8001.
    {
      name: "hilo",
      testMatch: /hilo/,
      use: { ...devices["Desktop Chrome"], viewport: { width: 1366, height: 900 }, baseURL: process.env.HILO_URL || "http://localhost:8001" },
    },
  ],
});
