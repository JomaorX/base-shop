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
- **Lista de espera**: si una variante se agota, la ficha ofrece "avísame cuando vuelva", y la portada tiene un bloque para apuntarse a la próxima serie, con el consentimiento de la RGPD. En el panel, en **Lista de espera** (y en la ficha de cada producto), ves quién se ha apuntado y a qué. Desde ahí puedes copiar los emails o mandarles el aviso con un botón.
- **Series numeradas**: si un producto tiene `serie: { total: 50 }` en sus metadatos (la Forja 01 lo trae), cada unidad vendida recibe su número (`007/050`). Se guarda en el pedido y sale en el email de confirmación.
- **SEO básico**: `sitemap.xml`, `robots.txt`, página 404 propia, datos estructurados de producto e imagen para compartir en redes. Pon tu dominio en `PUBLIC_SITE_URL`.
- **Medición de anuncios**: si pones `PUBLIC_META_PIXEL_ID` o `PUBLIC_TIKTOK_PIXEL_ID`, aparece un banner de cookies (rechazar es tan fácil como aceptar). Si el visitante acepta, se registran la visita a la ficha, el añadir a la cesta, el inicio de compra, la compra con su importe y las altas en la lista de espera. Son los datos que luego metes en la calculadora de ventas.

## Arrancar en tu ordenador

Necesitas **Node 22 o 24** y **Docker Desktop** abierto. Docker se usa solo para la base de datos.

```bash
npm run preparar   # solo la primera vez: base de datos, dependencias, datos de ejemplo
npm run dev        # cada vez que quieras trabajar; Ctrl+C para parar
```

- Tienda: http://localhost:8000/es
- Panel: http://localhost:9000/app (`admin@ejemplo.com` / `cambiar-esto`)
- Base de datos en DBeaver: `localhost`, puerto `5433`, base `tienda`, usuario `postgres`, contraseña `postgres`

Sin Stripe configurado, el pago usa un método de prueba que no cobra. Sirve para probar el recorrido entero. Para probar Stripe en modo test, añade `STRIPE_API_KEY` en `backend/.env` y `PUBLIC_STRIPE_KEY` en `storefront/.env`, borra la base de datos (`docker compose -f docker-compose.dev.yml down -v`) y vuelve a ejecutar `npm run preparar`.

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
- **Etiquetas de envío.** Se puede conectar Packlink o Sendcloud. Ahora marcas el envío a mano en el panel con su número de seguimiento.

## Créditos

- Backend basado en el starter oficial de Medusa (MIT).
- Web basada en [astro-medusa-starter](https://github.com/Bystrol/astro-medusa-starter) de Digity (MIT, ver `storefront/LICENSE`), traducida, rediseñada y ampliada.
