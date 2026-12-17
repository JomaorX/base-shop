import { authenticate, defineMiddlewares } from "@medusajs/framework/http"

export default defineMiddlewares({
  routes: [
    // Pedidos del cliente: necesitan sesión de cliente.
    { matcher: "/store/mis-pedidos*", middlewares: [authenticate("customer", ["session", "bearer"])] },
    // Importar productos: el CSV puede pesar más que el límite normal.
    { matcher: "/admin/importar", method: ["POST"], bodyParser: { sizeLimit: "10mb" } },
  ],
})
