/**
 * Arranca la base de datos, el backend (panel en :9000) y la web (:8000) a la vez.
 * Uso: npm run dev   ·   Ctrl+C para parar todo.
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { backend, baseDeDatos, ejecutar, raiz, storefront } from "./comun.mjs";

process.env.MEDUSA_DISABLE_TELEMETRY = "true";

// Si el código trae dependencias nuevas (package-lock.json más reciente que lo instalado), las instala.
// "npm ci" instala exactamente lo del package-lock.json sin reescribirlo (npm install en Windows
// le quita las entradas de Linux y Mac, y eso rompería las pruebas de GitHub).
for (const dir of [raiz, backend, storefront]) {
  const lock = path.join(dir, "package-lock.json");
  const instalado = path.join(dir, "node_modules", ".package-lock.json");
  if (fs.existsSync(lock) && (!fs.existsSync(instalado) || fs.statSync(lock).mtimeMs > fs.statSync(instalado).mtimeMs)) {
    console.log(`Instalando dependencias nuevas en ${dir === raiz ? "la raíz" : path.basename(dir)}…`);
    await ejecutar("npm ci --no-audit --no-fund", dir);
  }
}

await baseDeDatos();
// Una copia de seguridad al día, antes de tocar nada (las migraciones cambian la base de datos).
// Se guardan en la carpeta "copias". Si falla, avisa y sigue.
{
  const dir = path.join(raiz, "copias");
  const hoy = new Date().toLocaleDateString("sv-SE");
  const hecha = fs.existsSync(dir) && fs.readdirSync(dir).some((n) => n.startsWith(`tienda-${hoy}`));
  if (!hecha) await ejecutar("node copias/copias.mjs hacer --podar", backend).catch((e) => console.warn(`\n⚠ No se pudo hacer la copia de hoy: ${e.message}\n`));
}

// Aplica las migraciones pendientes (por ejemplo, tras actualizar el código). Si no hay, tarda un momento.
await ejecutar("npx medusa db:migrate", backend);

// Si has puesto la clave de Stripe en backend/.env, lo activa como forma de pago (junto al pago de prueba).
{
  const env = fs.existsSync(path.join(backend, ".env")) ? fs.readFileSync(path.join(backend, ".env"), "utf8") : "";
  if (/^\s*STRIPE_API_KEY\s*=\s*\S+/m.test(env))
    await ejecutar("npx medusa exec ./src/scripts/activar-stripe.ts", backend).catch((e) => console.warn(`\n⚠ No se pudo activar Stripe: ${e.message}\n`));
}

const procesos = [];
const lanzar = (nombre, color, cwd, cmd = "npm run dev", env = {}) => {
  const p = spawn(cmd, { cwd, shell: true, env: { ...process.env, ...env } });
  const pre = `\x1b[${color}m[${nombre}]\x1b[0m `;
  const escribir = (d) =>
    String(d)
      .split(/\r?\n/)
      .filter(Boolean)
      .forEach((l) => console.log(pre + l));
  p.stdout.on("data", escribir);
  p.stderr.on("data", escribir);
  p.on("exit", (c) => console.log(`${pre}terminado (${c})`));
  procesos.push(p);
};

lanzar("backend", "36", backend);
// La web pide los productos al backend al arrancar: le damos unos segundos.
setTimeout(() => lanzar("tienda ", "33", storefront), 8000);

// Otras tiendas: npm run dev -- hilo  → la web de Hilo en http://localhost:8001
const otras = process.argv.slice(2).filter((a) => !a.startsWith("-"));
const claves = (() => {
  try {
    return JSON.parse(fs.readFileSync(path.join(backend, ".claves-tiendas.json"), "utf8"));
  } catch {
    return {};
  }
})();
const enlaces = ["Tienda: http://localhost:8000/es"];
otras.forEach((slug, i) => {
  const clave = claves[slug]?.clave_publica;
  if (!clave) return console.warn(`\n⚠ No conozco la tienda "${slug}" (no está en backend/.claves-tiendas.json).`);
  const puerto = 8001 + i;
  enlaces.push(`${slug}: http://localhost:${puerto}/es`);
  setTimeout(
    () =>
      lanzar(slug.padEnd(7).slice(0, 7), "35", storefront, `npx astro dev --port ${puerto}`, {
        PUBLIC_TIENDA: slug,
        PUBLIC_MEDUSA_PUBLISHABLE_KEY: clave,
        PUBLIC_SITE_URL: `http://localhost:${puerto}`,
      }),
    9000 + i * 1000,
  );
});

console.log(`\n${enlaces.join("  ·  ")}  ·  Panel: http://localhost:9000/app\n`);

const parar = () => {
  // Si Astro se arrancó en segundo plano (pasa al lanzarlo desde algunas herramientas), lo paramos también.
  spawn("npx astro dev stop", { cwd: storefront, shell: true, stdio: "ignore" });
  for (const p of procesos) {
    // En Windows hay que cerrar el árbol entero (npm → node), si no quedan procesos sueltos.
    if (process.platform === "win32") spawn(`taskkill /pid ${p.pid} /T /F`, { shell: true });
    else p.kill();
  }
  setTimeout(() => process.exit(0), 1500);
};
process.on("SIGINT", parar);
process.on("SIGTERM", parar);
