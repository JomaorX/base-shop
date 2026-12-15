import { authenticate, defineMiddlewares } from "@medusajs/framework/http"

export default defineMiddlewares({
  routes: [
    // Pedidos del cliente: necesitan sesión de cliente.
    { matcher: "/store/mis-pedidos*", middlewares: [authenticate("customer", ["session", "bearer"])] },
  ],
})
