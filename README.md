# Tienda base (Medusa + Astro)

Una base para montar tiendas online propias: **un solo backend** con su panel de administración para todas tus tiendas, y **una web por tienda**, cada una con su marca. La primera tienda de ejemplo es **Yunque**, de relojes automáticos.

```
tienda/
├── backend/      Medusa v2: productos, stock, pedidos, pagos, panel de administración
├── storefront/   Astro: la web pública de cada tienda (se despliega en Cloudflare)
└── tools/        Script que genera las imágenes de ejemplo de los relojes
```

> Las imágenes de los relojes son ilustraciones generadas por código, no fotos. Los textos, precios y datos legales son de ejemplo. Cámbialos antes de vender.

## Qué hace ya

- Portada, catálogo, ficha de producto y páginas legales en español.
- Fichas con galería y zoom, elección de variante (la foto cambia con la variante), tabla de especificaciones, stock en directo y aviso de "quedan pocas".
- **Grabado personalizado**: el texto viaja con el pedido y lo ves en el panel.
- Cesta lateral, y pago en 3 pasos: envío, entrega y pago.
- Solo se envía a la **Península**: los códigos postales de Baleares, Canarias, Ceuta y Melilla se bloquean con un aviso.
- Precios con **IVA incluido** (21%), envío asegurado gratis y envío urgente de 24 h por 9 €.
- Pago con **Stripe**: tarjeta, Apple Pay, Google Pay y **Bizum** (según lo que actives en Stripe).
- Emails al cliente cuando hace el pedido y cuando lo envías, y aviso a ti de cada pedido nuevo (con Resend).
- Panel de Medusa para pedidos, envíos, devoluciones, stock, clientes y descuentos. Se puede poner en español desde tu perfil.

## Arrancar en tu ordenador

Necesitas **Node 22** y **PostgreSQL**. Redis solo hace falta en producción.

```bash
# 1. Backend
cd backend
npm install
cp .env.template .env          # revisa DATABASE_URL
createdb tienda                 # o créala desde tu gestor de Postgres
npx medusa db:migrate           # crea las tablas, España, IVA, envíos y la tienda Yunque
npx medusa user -e tu@email.com -p una-contraseña
npm run dev                     # http://localhost:9000/app → panel
```

La clave pública de la tienda se guarda en `backend/.claves-tiendas.json`.

```bash
# 2. Web de la tienda
cd storefront
npm install
cp .env.example .env            # pega la clave pública en PUBLIC_MEDUSA_PUBLISHABLE_KEY
npm run dev                     # http://localhost:8000/es
```

Sin Stripe configurado, el pago usa un método de prueba que no cobra. Sirve para probar el recorrido entero.

## Cambiar la marca o crear otra tienda

**Para la marca**, todo está en `storefront/src/tiendas/yunque.ts`:

- nombre, colores y fuentes;
- textos de la portada, el proceso y las preguntas frecuentes;
- datos legales del titular;
- zonas de envío excluidas.

**Para crear otra tienda** (otro producto u otra marca):

1. **Productos:** copia `backend/src/tiendas/yunque.ts` como `backend/src/tiendas/<nueva>.ts`, cambia los productos y pon sus fotos en `backend/demo/`. Luego ejecuta:
   ```bash
   npx medusa exec ./src/scripts/crear-tienda.ts <nueva>
   ```
   Esto crea su canal de venta, su clave pública, los productos y el stock. También puedes crear productos a mano desde el panel y asignarlos al canal.
2. **Web:** copia `storefront/src/tiendas/yunque.ts` como `<nueva>.ts` y regístrala en `storefront/src/tiendas/index.ts`.
3. **Despliegue:** despliega la web con `PUBLIC_TIENDA=<nueva>` y su clave pública. Será un Worker aparte en Cloudflare, con su dominio.

Todas las tiendas comparten un mismo panel, almacén y sistema de pedidos.

## Pagos con Stripe (y Bizum)

1. Crea la cuenta en stripe.com y copia las claves.
   - **Backend:** `STRIPE_API_KEY` (sk_...).
   - **Web:** `PUBLIC_STRIPE_KEY` (pk_...).
2. En el panel de Medusa, ve a **Ajustes → Regiones → España** y elige Stripe como proveedor de pago. Si configuraste Stripe antes del primer `db:migrate`, ya está puesto.
3. En Stripe, ve a **Desarrolladores → Webhooks** y añade `https://TU-BACKEND/hooks/payment/stripe_stripe` con los eventos `payment_intent.*`. Pon el secreto en `STRIPE_WEBHOOK_SECRET`.
4. En Stripe, ve a **Configuración → Métodos de pago** y activa Apple Pay, Google Pay y Bizum. Bizum necesita aprobación y tus datos fiscales.

Los métodos que redirigen al banco, como Bizum, vuelven a `/es/checkout/completar`, que termina el pedido.

## Imágenes en Cloudflare R2

1. Crea un bucket en R2 con acceso público, o ponle un dominio propio como `img.tudominio.es`.
2. Crea un token de API de R2.
3. Rellena las variables `S3_*` del backend. Medusa usa R2 como si fuera S3.
4. En la web, pon ese dominio en `S3_DOMAIN` para que Astro optimice las fotos.

## Poner en producción

**Backend (Medusa).** Necesita un servidor encendido con unos 2 GB de RAM, PostgreSQL y Redis. Tienes dos opciones:

- **Un VPS barato** (Hetzner, OVH…) con Docker:
  ```bash
  cd backend && cp .env.template .env   # rellénalo
  docker compose up -d
  ```
  Ponle un dominio con HTTPS delante. Por ejemplo, Caddy o un túnel de Cloudflare a `api.tudominio.es`. El `Dockerfile` y el `docker-compose.yml` no se han podido probar todavía en un VPS: si algo falla en el primer arranque, revísalo ahí.
- **Medusa Cloud** (desde unos 29 $/mes): no hay que mantener servidor.

**Web (Cloudflare).**

```bash
cd storefront
npx cf auth login
npm run deploy        # astro build && cf deploy
```

Las variables (`PUBLIC_*`) se leen al construir, desde `.env` o desde tu sistema de CI.

**Importante:** las fichas de producto se generan al construir la web, así que son muy rápidas. Si cambias un precio, un texto o una foto en el panel, **vuelve a desplegar la web**. El stock no necesita redespliegue: se comprueba en directo al abrir la ficha y al pagar.

## Lo que falta antes de vender

- **Facturas.** No están hechas a propósito. Hay que conectar un programa de facturación certificado para Verifactu (Holded, Quipu, Billin…). El punto de enganche es `backend/src/subscribers/pedido-realizado.ts`, que ya se ejecuta con cada pedido.
- **Fotos reales** de los prototipos, en lugar de las ilustraciones.
- **Datos legales** en `storefront/src/tiendas/yunque.ts` y textos revisados por tu gestor (`storefront/src/legal/textos.ts`).
- **Banner de cookies**, si añades los píxeles de Meta o TikTok. Ahora la web no usa cookies que necesiten permiso.
- **Etiquetas de envío.** Se puede conectar Packlink o Sendcloud. Ahora marcas el envío a mano en el panel con su número de seguimiento.

## Créditos

- Backend basado en el starter oficial de Medusa (MIT).
- Web basada en [astro-medusa-starter](https://github.com/Bystrol/astro-medusa-starter) de Digity (MIT, ver `storefront/LICENSE`), traducida, rediseñada y ampliada.
