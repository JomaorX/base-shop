// Ensayo de producción en tu ordenador, con Docker: el mismo paquete que irá al servidor
// (backend + panel, base de datos, Redis, copias y HTTPS con Caddy) y la web compilada contra él.
//
//   npm run ensayo            arranca (o actualiza) el ensayo
//   npm run ensayo -- parar   lo para (los datos se quedan)
//   npm run ensayo -- borrar  lo para y borra sus datos
//
// No toca tu base de datos de desarrollo: es otro proyecto de Docker (base-shop-ensayo).
import { execSync, spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import https from "node:https";
import path from "node:path";
import { ejecutar, raiz, storefront } from "./comun.mjs";

const dir = path.join(raiz, "produccion");
const envFile = path.join(dir, ".env.ensayo");
const certFile = path.join(dir, "ensayo-certificado.crt");
const webDir = path.join(dir, "web-ensayo");
const API = "https://localhost:9443";
const WEB = "https://localhost:8443";
const compose = `docker compose -p base-shop-ensayo --env-file .env.ensayo -f docker-compose.yml -f docker-compose.ensayo.yml`;
const orden = process.argv[2];
const ci = process.argv.includes("--ci");

const sh = (cmd, opciones = {}) => execSync(cmd, { cwd: dir, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], ...opciones }).trim();
const secreto = (n = 32) => crypto.randomBytes(n).toString("base64url");

try {
  sh("docker info --format {{.ServerVersion}}");
} catch {
  console.error("\n✗ Docker no está en marcha. Abre Docker Desktop, espera a que diga «running» y repite.\n");
  process.exit(1);
}

if (orden === "parar" || orden === "borrar") {
  await ejecutar(`${compose} down${orden === "borrar" ? " -v" : ""}`, dir);
  if (orden === "borrar") fs.rmSync(envFile, { force: true });
  console.log(orden === "borrar" ? "\n✓ Ensayo parado y borrado.\n" : "\n✓ Ensayo parado. Vuelve con npm run ensayo.\n");
  process.exit(0);
}

// 1. Configuración del ensayo (la primera vez, con secretos aleatorios).
const leerEnv = (f) => {
  try {
    return Object.fromEntries(
      fs.readFileSync(f, "utf8").split(/\r?\n/).filter((l) => /^[A-Z_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)])
    );
  } catch {
    return {};
  }
};
if (!fs.existsSync(envFile)) {
  // Stripe solo en modo prueba (sk_test_/pk_test_), si los tienes en desarrollo.
  const dev = leerEnv(path.join(raiz, "backend", ".env"));
  const stripe = /^sk_test_/.test(dev.STRIPE_API_KEY ?? "") ? dev.STRIPE_API_KEY : "";
  const lineas = {
    ARCHIVO_ENV: ".env.ensayo",
    DOMINIO_API: "localhost:9443",
    DOMINIO_WEB: "localhost:8443",
    CADDY_OPCIONES: "local_certs",
    WEB_DIR: "./web-ensayo",
    TIENDA_WEB_URL: WEB,
    STORE_CORS: WEB,
    AUTH_CORS: `${API},${WEB}`,
    POSTGRES_PASSWORD: secreto(),
    JWT_SECRET: secreto(),
    COOKIE_SECRET: secreto(),
    FACTURA_SECRETO: secreto(),
    COPIAS_DIARIAS: "true",
    COPIAS_CLAVE: secreto(),
    ADMIN_EMAIL: "admin@ensayo.local",
    ADMIN_PASSWORD: secreto(12),
    STRIPE_API_KEY: stripe,
    MEDUSA_DISABLE_TELEMETRY: "true",
  };
  fs.writeFileSync(envFile, `# Ensayo de producción (generado por npm run ensayo). No lo subas a GitHub.\n${Object.entries(lineas).map(([k, v]) => `${k}=${v}`).join("\n")}\n`);
}
const env = leerEnv(envFile);
fs.mkdirSync(webDir, { recursive: true });

// 2. Arrancar (construye la imagen del backend la primera vez: tarda unos minutos).
console.log("\n› Arrancando el ensayo (la primera vez construye la imagen: unos minutos)…");
await ejecutar(`${compose} up -d --build --wait`, dir);

// 3. Certificado del ensayo (para compilar la web contra https://localhost:9443).
fs.writeFileSync(certFile, sh(`${compose} exec -T caddy cat /data/caddy/pki/authorities/local/root.crt`) + "\n");

// 4. Usuario del panel (si ya existe, no pasa nada).
spawnSync(`${compose} exec -T medusa npx medusa user -e "${env.ADMIN_EMAIL}" -p "${env.ADMIN_PASSWORD}"`, { cwd: dir, shell: true, stdio: "ignore" });

// 5. La web, compilada contra este backend y servida por Caddy en https://localhost:8443.
const claves = JSON.parse(sh(`${compose} exec -T medusa cat .claves-tiendas.json`));
const tienda = process.env.PUBLIC_TIENDA || "yunque";
const pk = leerEnv(path.join(storefront, ".env")).PUBLIC_STRIPE_KEY ?? "";
await ejecutar("npx astro build", storefront, {
  NODE_ENV: "",
  NODE_EXTRA_CA_CERTS: certFile,
  PUBLIC_TIENDA: tienda,
  PUBLIC_MEDUSA_BACKEND_URL: API,
  PUBLIC_MEDUSA_PUBLISHABLE_KEY: claves[tienda].clave_publica,
  PUBLIC_SITE_URL: WEB,
  PUBLIC_ESCAPARATE: "false",
  PUBLIC_STRIPE_KEY: env.STRIPE_API_KEY && /^pk_test_/.test(pk) ? pk : "",
  PUBLIC_META_PIXEL_ID: "",
  PUBLIC_TIKTOK_PIXEL_ID: "",
});
// Vaciamos la carpeta sin borrarla: Caddy la tiene montada y, si se borra, seguiría viendo la vieja.
for (const f of fs.readdirSync(webDir)) fs.rmSync(path.join(webDir, f), { recursive: true, force: true });
fs.cpSync(path.join(storefront, ".cloudflare", "output", "v1", "workers", "default", "assets"), webDir, { recursive: true });

// 6. Comprobaciones: la web, el backend por HTTPS y una copia de seguridad restaurada aparte.
// Con Node y el certificado del ensayo (el curl de Windows no lo acepta igual que el de Linux).
const ca = fs.readFileSync(certFile);
const ok = (u) =>
  new Promise((listo) => {
    const req = https.get(u, { ca, timeout: 15_000 }, (r) => {
      r.resume();
      listo(r.statusCode >= 200 && r.statusCode < 400);
    });
    req.on("error", () => listo(false));
    req.on("timeout", () => (req.destroy(), listo(false)));
  });
const comprobaciones = [
  ["Backend por HTTPS", await ok(`${API}/health`)],
  ["Panel", await ok(`${API}/app`)],
  ["Web", await ok(`${WEB}/es/`)],
];
console.log("\n› Copia de seguridad de prueba (hacer, restaurar aparte y comparar)…");
const copia = spawnSync(`${compose} exec -T medusa node copias/copias.mjs probar`, { cwd: dir, shell: true, encoding: "utf8" });
comprobaciones.push(["Copia de seguridad restaurable", copia.status === 0]);
if (copia.status !== 0) console.log(copia.stdout + copia.stderr);

console.log("\n── Ensayo de producción ──");
for (const [n, b] of comprobaciones) console.log(`${b ? "✓" : "✗"} ${n}`);
console.log(`
  Web:    ${WEB}/es
  Panel:  ${API}/app   (usuario ${env.ADMIN_EMAIL} · contraseña ${env.ADMIN_PASSWORD})

  El navegador avisará de que el certificado no es de confianza: es el del ensayo (en el servidor
  real lo pone Let's Encrypt). Entra primero en el panel y acepta el aviso, y luego en la web.
  Para no ver el aviso: instala produccion/ensayo-certificado.crt como certificado raíz de confianza.

  Parar: npm run ensayo -- parar · Borrar todo: npm run ensayo -- borrar
`);
if (ci) {
  // Para las pruebas automáticas contra el ensayo (GitHub).
  fs.writeFileSync(
    path.join(dir, ".ensayo-ci.env"),
    [
      `TIENDA_URL=${WEB}`,
      `BACKEND_URL=${API}`,
      `ADMIN_EMAIL=${env.ADMIN_EMAIL}`,
      `ADMIN_PASSWORD=${env.ADMIN_PASSWORD}`,
      `PUBLIC_MEDUSA_PUBLISHABLE_KEY=${claves[tienda].clave_publica}`,
      `FACTURA_SECRETO=${env.FACTURA_SECRETO}`,
      `NODE_EXTRA_CA_CERTS=${certFile}`,
    ].join("\n") + "\n"
  );
  if (comprobaciones.some(([, b]) => !b)) process.exit(1);
}
