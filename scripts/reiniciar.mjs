/**
 * Borra la base de datos de desarrollo y la vuelve a crear con los datos de
 * ejemplo actuales (por ejemplo, tras cambiar el catálogo). ¡Se pierden los
 * pedidos y cambios hechos en local!
 * Uso: npm run reiniciar
 */
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline/promises";
import { backend, ejecutar, raiz } from "./comun.mjs";

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const r = await rl.question("Se borrarán los datos de la tienda en local (pedidos, productos, cambios). ¿Seguir? (s/n) ");
rl.close();
if (!/^s/i.test(r.trim())) process.exit(0);

if (!process.env.SIN_DOCKER) await ejecutar("docker compose -f docker-compose.dev.yml down -v", raiz);
for (const f of [".claves-tiendas.json"]) fs.rmSync(path.join(backend, f), { force: true });
fs.rmSync(path.join(backend, "static"), { recursive: true, force: true });
await ejecutar("node scripts/preparar.mjs", raiz);
