// Publica la web en Cloudflare en "modo escaparate": se puede navegar y ver el catálogo,
// pero no comprar (no hay backend detrás). Es gratis y sirve para enseñarla a quien quieras.
//
//   npm run escaparate                       (la primera vez te pedirá entrar en Cloudflare)
//   npm run escaparate -- --url https://demo-yunque.TU-SUBDOMINIO.workers.dev
//   npm run escaparate -- hilo               (otra tienda: sale en demo-hilo.…workers.dev)
//
// Necesita la tienda arrancada (npm run dev) en otra terminal: al compilar, la web lee los
// productos y las fotos del backend y los deja dentro de la propia web.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { ejecutar, storefront } from "./comun.mjs";

const i = process.argv.indexOf("--url");
const url = i > -1 ? process.argv[i + 1] : process.env.ESCAPARATE_URL || "";

// Tienda a publicar: la primera palabra que no sea una opción (por defecto, la del .env).
const tienda = process.argv.slice(2).find((a, n, l) => !a.startsWith("--") && l[n - 1] !== "--url");
let clave = "";
if (tienda) {
  const claves = JSON.parse(fs.readFileSync(path.join(storefront, "..", "backend", ".claves-tiendas.json"), "utf8"));
  clave = claves[tienda]?.clave_publica;
  if (!clave) {
    console.error(`\n✗ No conozco la tienda "${tienda}". Las que hay: ${Object.keys(claves).join(", ")}\n`);
    process.exit(1);
  }
}

const backend = "http://localhost:9000";
const vivo = await fetch(`${backend}/health`).then((r) => r.ok, () => false);
if (!vivo) {
  console.error(`\n✗ El backend no responde en ${backend}. Arranca la tienda (npm run dev) en otra terminal y repite.\n`);
  process.exit(1);
}

// Stripe en la demo: solo la clave pública de PRUEBA (pk_test_), para enseñar el formulario de pago
// (tarjeta, Apple Pay, Google Pay) sin poder cobrar nada. Una clave real (pk_live_) nunca se usa aquí.
const envWeb = (() => {
  try {
    return fs.readFileSync(path.join(storefront, ".env"), "utf8");
  } catch {
    return "";
  }
})();
const stripePrueba = (envWeb.match(/^PUBLIC_STRIPE_KEY=(pk_test_\S+)/m) ?? [])[1] ?? "";
if (!stripePrueba) console.log("ℹ Sin clave pk_test_ de Stripe en storefront/.env: la demo tendrá un «pago de demostración» sin formulario de Stripe.");

// .env.local manda sobre .env solo mientras compilamos el escaparate; luego se restaura.
const local = path.join(storefront, ".env.local");
const copia = fs.existsSync(local) ? fs.readFileSync(local, "utf8") : null;
fs.writeFileSync(
  local,
  [`PUBLIC_ESCAPARATE=true`, tienda && `PUBLIC_TIENDA=${tienda}`, clave && `PUBLIC_MEDUSA_PUBLISHABLE_KEY=${clave}`, url && `PUBLIC_SITE_URL=${url}`, `PUBLIC_STRIPE_KEY=${stripePrueba}`, `PUBLIC_META_PIXEL_ID=`, `PUBLIC_TIKTOK_PIXEL_ID=`].filter(Boolean).join("\n") + "\n",
);
const env = { PUBLIC_ESCAPARATE: "true", ...(tienda ? { PUBLIC_TIENDA: tienda, PUBLIC_MEDUSA_PUBLISHABLE_KEY: clave } : {}) };
try {
  // La primera vez abre el navegador para entrar en tu cuenta de Cloudflare.
  // «cf auth whoami» no falla si no has entrado, y el aviso sale por stderr: miramos las dos salidas.
  const quien = spawnSync("npx cf auth whoami", { cwd: storefront, shell: true, encoding: "utf8" });
  const dentro = quien.status === 0 && !/not authenticated|no authentication|log in/i.test(`${quien.stdout}\n${quien.stderr}`);
  if (!dentro) await ejecutar("npx cf auth login", storefront);
  await ejecutar("npx astro build", storefront, env);
  await ejecutar("npx cf deploy --prebuilt", storefront, env).catch(async () => {
    console.log("\nNo se pudo subir. Probamos a entrar en Cloudflare y repetimos…");
    await ejecutar("npx cf auth login", storefront);
    await ejecutar("npx cf deploy --prebuilt", storefront, env);
  });
  console.log(
    `\n✓ Escaparate publicado. La dirección sale justo arriba (…workers.dev).` +
      (url ? "" : `\n  Para que las vistas previas al compartir (WhatsApp, redes) salgan bien, repite con:\n  npm run escaparate -- --url <esa dirección>`) +
      "\n",
  );
} finally {
  if (copia === null) fs.rmSync(local, { force: true });
  else fs.writeFileSync(local, copia);
}
