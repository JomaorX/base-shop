/**
 * Arranca la base de datos, el backend (panel en :9000) y la web (:8000) a la vez.
 * Uso: npm run dev   ·   Ctrl+C para parar todo.
 */
import { spawn } from "node:child_process";
import { backend, baseDeDatos, ejecutar, storefront } from "./comun.mjs";

process.env.MEDUSA_DISABLE_TELEMETRY = "true";
await baseDeDatos();
// Aplica las migraciones pendientes (por ejemplo, tras actualizar el código). Si no hay, tarda un momento.
await ejecutar("npx medusa db:migrate", backend);

const procesos = [];
const lanzar = (nombre, color, cwd) => {
  const p = spawn("npm run dev", { cwd, shell: true, env: process.env });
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

console.log("\nTienda: http://localhost:8000/es  ·  Panel: http://localhost:9000/app\n");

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
