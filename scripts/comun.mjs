import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const backend = path.join(raiz, "backend");
export const storefront = path.join(raiz, "storefront");
export const PG_PORT = process.env.PG_PORT || "5433";

/** Ejecuta un comando mostrando su salida. Falla si el comando falla. */
export const ejecutar = (cmd, cwd = raiz, env = {}) =>
  new Promise((ok, mal) => {
    console.log(`\n› ${cmd}`);
    const p = spawn(cmd, { cwd, shell: true, stdio: "inherit", env: { MEDUSA_DISABLE_TELEMETRY: "true", ...process.env, ...env } });
    p.on("exit", (code) => (code === 0 ? ok() : mal(new Error(`Falló: ${cmd} (código ${code})`))));
  });

export const baseDeDatos = async () => {
  if (process.env.SIN_DOCKER) return;
  await ejecutar("docker compose -f docker-compose.dev.yml up -d --wait");
};
