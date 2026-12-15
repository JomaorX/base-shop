import type { ExecArgs } from "@medusajs/framework/types"
import pedirResenas from "../jobs/pedir-resenas"

/** Ejecuta ahora la petición de opiniones (normalmente va sola cada día): npx medusa exec ./src/scripts/pedir-resenas.ts */
export default async function ({ container }: ExecArgs) {
  await pedirResenas(container)
}
