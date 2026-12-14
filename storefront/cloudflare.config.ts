import { bindings, defineConfig } from "cf/config";
import * as entrypoint from "@astrojs/cloudflare/entrypoints/server" with { type: "cf-worker" };

/**
 * Despliegue en Cloudflare Workers. Cada tienda es un Worker distinto con su
 * nombre y sus variables (PUBLIC_TIENDA y PUBLIC_MEDUSA_PUBLISHABLE_KEY).
 */
export default defineConfig({
  worker: {
    name: `tienda-${process.env.PUBLIC_TIENDA || "yunque"}`,
    compatibilityDate: "2026-12-08",
    compatibilityFlags: ["global_fetch_strictly_public", "nodejs_compat"],
    entrypoint,
    // Las URL que no existen muestran nuestra página 404.
    assets: { notFoundHandling: "404-page" },
    env: {
      ASSETS: bindings.assets(),
    },
    observability: { enabled: true },
  },
});
