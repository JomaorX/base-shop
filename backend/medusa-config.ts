import { loadEnv, defineConfig, Modules } from "@medusajs/framework/utils"

loadEnv(process.env.NODE_ENV || "development", process.cwd())

const REDIS_URL = process.env.REDIS_URL
const IS_PROD = process.env.NODE_ENV === "production"

/**
 * Módulos opcionales según el entorno:
 * - Stripe: solo si hay STRIPE_API_KEY.
 * - Archivos: R2/S3 si hay S3_BUCKET; si no, se guardan en disco (solo desarrollo).
 * - Redis: en producción para eventos, flujos de trabajo, caché y bloqueos.
 */
const modules: Record<string, any>[] = [
  // Lista de espera: avisos de reposición y novedades.
  { resolve: "./src/modules/lista-espera" },
  { resolve: "./src/modules/newsletter" },
  { resolve: "./src/modules/profesionales" },
  { resolve: "./src/modules/facturacion" },
  { resolve: "./src/modules/resenas" },
  { resolve: "./src/modules/devoluciones" },
]

if (process.env.STRIPE_API_KEY) {
  modules.push({
    resolve: "@medusajs/medusa/payment",
    options: {
      providers: [
        {
          resolve: "@medusajs/medusa/payment-stripe",
          id: "stripe",
          options: {
            apiKey: process.env.STRIPE_API_KEY,
            webhookSecret: process.env.STRIPE_WEBHOOK_SECRET,
            capture: true,
            // Deja que Stripe muestre los métodos activos en el panel:
            // tarjeta, Apple Pay, Google Pay, Bizum, PayPal...
            automaticPaymentMethods: true,
          },
        },
      ],
    },
  })
}

if (process.env.S3_BUCKET) {
  modules.push({
    resolve: "@medusajs/medusa/file",
    options: {
      providers: [
        {
          resolve: "@medusajs/medusa/file-s3",
          id: "s3",
          options: {
            // Con Cloudflare R2: endpoint https://<account_id>.r2.cloudflarestorage.com y region "auto"
            file_url: process.env.S3_FILE_URL,
            access_key_id: process.env.S3_ACCESS_KEY_ID,
            secret_access_key: process.env.S3_SECRET_ACCESS_KEY,
            region: process.env.S3_REGION || "auto",
            bucket: process.env.S3_BUCKET,
            endpoint: process.env.S3_ENDPOINT,
            prefix: process.env.S3_PREFIX || "",
          },
        },
      ],
    },
  })
}

if (!process.env.S3_BUCKET) {
  // Sin R2: las fotos se guardan en el disco del servidor (carpeta static) y se sirven desde
  // la dirección pública del backend, no desde localhost (si no, en producción saldrían rotas).
  modules.push({
    resolve: "@medusajs/medusa/file",
    options: {
      providers: [
        {
          resolve: "@medusajs/medusa/file-local",
          id: "local",
          options: { backend_url: `${(process.env.MEDUSA_BACKEND_URL || "http://localhost:9000").replace(/\/$/, "")}/static` },
        },
      ],
    },
  })
}

if (REDIS_URL && IS_PROD) {
  modules.push(
    { resolve: "@medusajs/medusa/event-bus-redis", options: { redisUrl: REDIS_URL } },
    { resolve: "@medusajs/medusa/workflow-engine-redis", options: { redis: { redisUrl: REDIS_URL } } },
    {
      resolve: "@medusajs/medusa/locking",
      options: {
        providers: [
          {
            resolve: "@medusajs/medusa/locking-redis",
            id: "locking-redis",
            is_default: true,
            options: { redisUrl: REDIS_URL },
          },
        ],
      },
    }
  )
}

/**
 * En tu ordenador cada tienda va en su puerto (Yunque en 8000, Hilo en 8001…): se añaden
 * solas para no tener que tocar STORE_CORS. En producción solo vale lo que diga el .env.
 */
const conWebsLocales = (lista?: string) =>
  IS_PROD ? lista! : [...new Set([...(lista ?? "").split(",").filter(Boolean), "http://localhost:8000", "http://localhost:8001", "http://localhost:8002", "http://localhost:8004"])].join(",")

module.exports = defineConfig({
  projectConfig: {
    databaseUrl: process.env.DATABASE_URL,
    redisUrl: IS_PROD ? REDIS_URL : undefined,
    workerMode: (process.env.MEDUSA_WORKER_MODE as "shared" | "worker" | "server") || "shared",
    // En producción la cookie de sesión del panel solo viaja por HTTPS. Las pruebas de GitHub
    // arrancan el backend en modo producción pero en http://localhost: allí (y solo allí) se relaja.
    cookieOptions: process.env.COOKIE_SOLO_HTTPS === "false" ? { secure: false, sameSite: "lax" } : undefined,
    http: {
      storeCors: conWebsLocales(process.env.STORE_CORS),
      adminCors: process.env.ADMIN_CORS!,
      authCors: conWebsLocales(process.env.AUTH_CORS),
      jwtSecret: process.env.JWT_SECRET || "supersecret",
      cookieSecret: process.env.COOKIE_SECRET || "supersecret",
    },
  },
  admin: {
    disable: process.env.DISABLE_MEDUSA_ADMIN === "true",
    backendUrl: process.env.MEDUSA_BACKEND_URL,
    // Barra propia arriba a la derecha (buscador Ctrl+K, favoritos y guía): panel/barra.js.
    // Solo se lee al compilar el panel; en el servidor ya va dentro del panel compilado.
    // (Medusa mezcla esto con su configuración: aquí va solo lo que se añade.)
    vite: () => ({
      plugins: [
        {
          name: "barra-panel",
          transformIndexHtml: () => {
            try {
              const codigo = require("fs").readFileSync(require("path").join(process.cwd(), "panel", "barra.js"), "utf8")
              return [{ tag: "script", children: codigo, injectTo: "body" as const }]
            } catch {
              return []
            }
          },
        },
      ],
    }),
  },
  modules,
})
