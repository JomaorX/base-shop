/**
 * Primera puesta en marcha en local: base de datos en Docker, dependencias,
 * tablas y datos de ejemplo, usuario del panel y configuración de la web.
 * Uso: npm run preparar   (solo hace falta una vez)
 */
import fs from "node:fs";
import path from "node:path";
import { backend, baseDeDatos, ejecutar, PG_PORT, storefront } from "./comun.mjs";

const ADMIN_EMAIL = "admin@ejemplo.com";
const ADMIN_PASS = "cambiar-esto";

const [mayor] = process.versions.node.split(".").map(Number);
if (mayor < 22 || mayor >= 25) {
  console.error(`Necesitas Node 22 o 24. Tienes ${process.versions.node}.`);
  process.exit(1);
}

try {
  console.log("1/5 · Base de datos (Docker)");
  await baseDeDatos();

  console.log("\n2/5 · Configuración del backend");
  const envBack = path.join(backend, ".env");
  if (!fs.existsSync(envBack)) {
    fs.writeFileSync(
      envBack,
      [
        `DATABASE_URL=postgres://postgres:postgres@localhost:${PG_PORT}/tienda`,
        "STORE_CORS=http://localhost:8000",
        "ADMIN_CORS=http://localhost:5173,http://localhost:9000",
        "AUTH_CORS=http://localhost:5173,http://localhost:9000,http://localhost:8000",
        "JWT_SECRET=desarrollo",
        "COOKIE_SECRET=desarrollo",
        "MEDUSA_BACKEND_URL=http://localhost:9000",
        "MEDUSA_DISABLE_TELEMETRY=true",
        "# Para probar pagos reales en modo test, añade aquí STRIPE_API_KEY=sk_test_...",
        "",
      ].join("\n"),
    );
    console.log("   backend/.env creado");
  } else console.log("   backend/.env ya existía, no lo toco");

  console.log("\n3/5 · Dependencias (tarda unos minutos la primera vez)");
  await ejecutar("npm ci --no-audit --no-fund", backend);
  await ejecutar("npm ci --no-audit --no-fund", storefront);

  console.log("\n4/5 · Tablas, España, IVA, envíos y la tienda de ejemplo");
  await ejecutar("npx medusa db:migrate", backend);
  await ejecutar(`npx medusa user -e ${ADMIN_EMAIL} -p ${ADMIN_PASS}`, backend).catch(() =>
    console.log("   (el usuario del panel ya existía)"),
  );

  console.log("\n5/5 · Configuración de la web");
  const claves = JSON.parse(fs.readFileSync(path.join(backend, ".claves-tiendas.json"), "utf8"));
  const clave = claves.yunque?.clave_publica;
  const envFront = path.join(storefront, ".env");
  let texto = fs.existsSync(envFront)
    ? fs.readFileSync(envFront, "utf8")
    : fs.readFileSync(path.join(storefront, ".env.example"), "utf8");
  texto = texto.replace(/^PUBLIC_MEDUSA_PUBLISHABLE_KEY=.*$/m, `PUBLIC_MEDUSA_PUBLISHABLE_KEY=${clave}`);
  fs.writeFileSync(envFront, texto);

  console.log(`
Listo. Ahora arranca todo con:

   npm run dev

   Tienda:  http://localhost:8000/es
   Panel:   http://localhost:9000/app   (${ADMIN_EMAIL} / ${ADMIN_PASS})
   DBeaver: localhost:${PG_PORT} · base "tienda" · postgres / postgres
`);
} catch (e) {
  console.error(`\n✗ ${e.message}`);
  if (/docker/i.test(e.message)) console.error("  ¿Está Docker Desktop abierto?");
  process.exit(1);
}
