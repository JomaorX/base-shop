import { authenticate, defineMiddlewares, type MedusaNextFunction, type MedusaRequest, type MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { esRegalo, sincronizarRegalo } from "../lib/regalo"

/** Justo antes de cerrar el pedido se repasa el regalo (no cambia el total, así que no afecta al pago). */
async function repasarRegalo(req: MedusaRequest, _res: MedusaResponse, next: MedusaNextFunction) {
  try {
    await sincronizarRegalo(req.scope, req.params.id)
  } catch (e: any) {
    // Un fallo con el regalo no puede impedir una compra.
    req.scope.resolve(ContainerRegistrationKeys.LOGGER).warn(`Regalo de la cesta ${req.params.id}: ${e.message}`)
  }
  next()
}

/** La línea del regalo la pone y la quita solo el servidor: nadie puede pedir dos, ni marcar otra como regalo. */
async function protegerRegalo(req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction) {
  const metadata = (req.body as any)?.metadata
  if (metadata && "regalo" in metadata) delete metadata.regalo
  if (req.params.line_id) {
    const [linea] = await req.scope.resolve(Modules.CART).listLineItems({ id: req.params.line_id } as any, { select: ["id", "metadata"] })
    if (esRegalo(linea)) {
      res.status(400).json({ type: "not_allowed", message: "El regalo no se puede cambiar." })
      return
    }
  }
  next()
}

export default defineMiddlewares({
  routes: [
    // Pedidos del cliente: necesitan sesión de cliente.
    { matcher: "/store/mis-pedidos*", middlewares: [authenticate("customer", ["session", "bearer"])] },
    { matcher: "/store/profesional*", middlewares: [authenticate("customer", ["session", "bearer"])] },
    { matcher: "/store/carts/:id/complete", method: ["POST"], middlewares: [repasarRegalo] },
    { matcher: "/store/carts/:id/line-items", method: ["POST"], middlewares: [protegerRegalo] },
    { matcher: "/store/carts/:id/line-items/:line_id", method: ["POST"], middlewares: [protegerRegalo] },
    // Importar productos: el CSV puede pesar más que el límite normal.
    { matcher: "/admin/importar", method: ["POST"], bodyParser: { sizeLimit: "10mb" } },
  ],
})
