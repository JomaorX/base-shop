import type { ExecArgs } from "@medusajs/framework/types"
import cestasAbandonadas from "../jobs/cestas-abandonadas"

/** Ejecuta ahora el aviso de cestas abandonadas (normalmente va solo cada hora): npx medusa exec ./src/scripts/avisar-cestas.ts */
export default async function avisarCestas({ container }: ExecArgs) {
  await cestasAbandonadas(container)
}
