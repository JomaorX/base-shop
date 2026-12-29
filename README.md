# base-shop · tienda base (Medusa + Astro)

Una base para montar tiendas online propias: **un solo backend** con su panel de administración para todas tus tiendas, y **una web por tienda**, cada una con su marca. La primera tienda de ejemplo es **Yunque**, de relojes automáticos.

```
tienda/
├── backend/      Medusa v2: productos, stock, pedidos, pagos, panel de administración
├── storefront/   Astro: la web pública de cada tienda (se despliega en Cloudflare)
└── tools/        Scripts que generan las imágenes de ejemplo de los relojes
```

> Las imágenes de los relojes son ilustraciones generadas por código, no fotos. Los textos, precios y datos legales son de ejemplo. Cámbialos antes de vender.

## Qué hace ya

- Diseño claro y clásico, inspirado en las mejores tiendas de relojes (Baltic, Furlan Marri, Farer, Nomos): titulares con serifa, mucho aire, fotos sobre fondos suaves y un color por gama.
- **Gamas**: cada colección de Medusa es una gama (Clásico, Buceo, Campo, Vestir) con su texto y su color de fondo. El menú las enseña con foto y precio "desde", y el catálogo se filtra por gama (`/es/relojes?gama=buceo`).
- **Una tarjeta por esfera**: el catálogo enseña cada color como un reloj, con puntos de color, la trasera al pasar el ratón y avisos de "Nuevo", "Quedan 4" o "Agotado".
- Portada con barra de ventajas en movimiento, portada grande, gamas, carrusel de esferas, frase de marca, producto destacado, detalles técnicos, historia, alta en novedades y preguntas frecuentes.
- Fichas con galería y zoom, círculos de color para elegir esfera (la foto cambia con la esfera y la URL la recuerda), datos rápidos (Ø 39 mm · Automático · Zafiro · 100 m), fecha estimada de entrega, ficha técnica, barra fija de compra al bajar y stock en directo.
- **Grabado personalizado**: el texto viaja con el pedido y lo ves en el panel.
- Cesta lateral, y pago en 3 pasos: envío, entrega y pago.
- Solo se envía a la **Península**: los códigos postales de Baleares, Canarias, Ceuta y Melilla se bloquean con un aviso.
- Precios con **IVA incluido** (21%), envío asegurado gratis y envío urgente de 24 h por 9 €.
- Pago con **Stripe**: tarjeta, Apple Pay, Google Pay y **Bizum** (según lo que actives en Stripe).
- **Emails con el diseño de la marca** (con Resend): confirmación del pedido con fotos y factura, aviso de envío con seguimiento, aviso a ti de cada pedido nuevo y un **único recordatorio a quien deja la cesta a medias** (el enlace le devuelve su cesta tal cual). En el panel, **Configuración → Emails**, ves cómo quedan con datos reales aunque aún no envíen.
- **Códigos de descuento**: se crean en el panel (**Promociones**) y el cliente los mete en el pago. También funcionan en enlaces, por ejemplo `tutienda.es/es?codigo=BIENVENIDA10` para Instagram. Trae de ejemplo `BIENVENIDA10` (10 %).
- Panel de Medusa para pedidos, envíos, devoluciones, stock, clientes y descuentos. Se puede poner en español desde tu perfil.
- **Lista de espera**: si una variante se agota, la ficha ofrece "avísame cuando vuelva", y la portada tiene un bloque para apuntarse a la próxima serie, con el consentimiento de la RGPD. En el panel, en **Lista de espera** (y en la ficha de cada producto), ves quién se ha apuntado y a qué. Desde ahí puedes copiar los emails o mandarles el aviso con un botón.
- **Envíos desde el panel**: en cada pedido, **Albarán** (PDF para preparar el paquete, con la personalización resaltada) y **Marcar como enviado** eligiendo transportista y número de seguimiento. El cliente recibe el email con el botón "Seguir el envío". La lista de transportistas y sus enlaces está en `backend/src/lib/transportistas.ts`. Cuando contrates uno, comprueba su enlace ahí.
- **Etiquetas de envío con Sendcloud** (opcional): en cada pedido, **Envío → Ver transportistas** enseña los transportistas con su precio y plazo para ese paquete; eliges uno, **Crear etiqueta**, la descargas en PDF y **Marcar como enviado** ya sale relleno con el seguimiento. Se puede **anular** si te equivocas (no se cobra si no la han recogido). Sin cuenta de Sendcloud, el envío se marca a mano como siempre. Ver "Etiquetas de envío con Sendcloud".
- **Reseñas de compradores**: 7 días después del envío, el cliente recibe un email con estrellas para opinar de lo que compró (solo puede opinar quien ha comprado). Las opiniones salen en la ficha con su media y reparto, con estrellas en las tarjetas y en Google (datos estructurados). En el panel, **Reseñas**, puedes responderlas u ocultar las que incumplan normas. Por ley no se pueden quitar las negativas sin más.
- **Facturas**: cada pedido genera su factura al momento. Es simplificada (serie `S`) o completa (serie `F`) si el cliente marca en el pago "Necesito factura con NIF". El cliente la descarga en PDF desde el email de confirmación y desde la página de pedido confirmado. Las facturas no se pueden modificar ni borrar (lo impide la propia base de datos) y llevan una huella encadenada. Para corregir, se emiten **rectificativas** (serie `R`): desde la ficha del pedido en el panel (total o parcial) y automáticamente si cancelas un pedido. En el panel, en **Facturas**, ves el resumen del trimestre y descargas el listado en Excel para tu gestoría.
- **Seguir mi pedido, sin cuenta**: en `/es/mi-pedido`, con el número de pedido y el email, el cliente ve en qué paso está, el botón de seguimiento, sus facturas y sus solicitudes. El email de confirmación y la página de "Gracias" llevan directos ahí.
- **Devoluciones y cancelaciones desde la web**: desde esa misma página el cliente elige qué devuelve y por qué (dentro del plazo; lo grabado solo si viene defectuoso o equivocado) o cancela si aún no ha salido. Tú lo ves en el panel, en **Devoluciones** y en la ficha del pedido: **Aprobar** (le llega el email con las instrucciones), **Rechazar** (con un mensaje) y, cuando llega el paquete, **Ha llegado**, que repone el stock, emite la rectificativa y devuelve el dinero por Stripe. Cada paso le llega al cliente por email.
- **Cuenta de cliente (opcional)**: se puede comprar sin cuenta. Quien la crea ve todos sus pedidos, guarda direcciones (el pago se rellena solo) y cambia sus datos o su contraseña ("¿la has olvidado?" manda un enlace por email; en local el enlace sale en la consola del backend).
- **Números del negocio**: en el panel, **Números**: ventas netas, pedidos, ticket medio, conversión, porcentaje de devoluciones y clientes nuevos, comparados con el periodo anterior. Hay un gráfico por día, semana o mes (también como tabla), lo más vendido con lo que se devuelve de cada cosa, cestas compradas, abandonadas y recuperadas por el email, motivos de devolución y uso de cada código de descuento. El dinero sale de las facturas, así que cuadra con lo que ve la gestoría. Si tienes varias tiendas, se filtra por tienda.
- **Cestas abandonadas** (panel → **Cestas abandonadas**): quién dejó su email en el pago sin comprar, qué llevaba y cuánto, si ya le llegó el recordatorio, cuántas se recuperaron y cuánto dinero supuso. Puedes mandar el recordatorio a mano sin esperar. Se manda `AVISO_CESTA_HORAS` horas después (2 por defecto), una sola vez, y nunca a quien ya compró después.
- **Stock bajo** (panel → **Stock bajo**): lo agotado y lo que tiene `STOCK_MINIMO` unidades o menos (3 por defecto; para un producto concreto, pon el metadato `stock_minimo`). Encima de Productos y de Pedidos sale un aviso si hay algo, y cada mañana te llega un email (a `EMAIL_AVISOS`) solo si se ha agotado algo nuevo desde el último aviso (`AVISO_STOCK=false` lo apaga).
- **Ficha de cosmético** (tiendas con `cosmetico: true`, como Ondas): en cada producto del panel, **Ficha de cosmético** con modo de uso, ingredientes (INCI), precauciones, duración una vez abierto, persona responsable y origen; avisa si falta algo imprescindible. En la web, lo largo sale como apartados de la ficha y lo corto en la ficha técnica. También se rellena desde el Excel al importar (columnas `marca`, `modo_uso`, `ingredientes`, `precauciones`, `pao`, `responsable`, `origen`). Los campos están en `backend/src/lib/cosmetico.ts`.
- **Importar productos desde Excel o Google Sheets** (panel → **Importar productos**): descarga la plantilla, rellena una fila por variante y súbela como CSV. Antes de tocar nada te enseña qué productos va a crear y qué cambia, con los errores explicados por línea. Los nuevos entran en borrador (salvo `estado=publicado`), con su gama, opciones, precios, stock y fotos (direcciones web). Para **cambiar precios o stock de golpe**: «Descargar catálogo actual», edítalo y vuelve a subirlo; se actualiza cada variante por su SKU. Lee bien los archivos de Excel en Windows (tildes incluidas).
- **Crea tu set** (`/crea-tu-set`): el cliente combina productos y, según cuántos lleve, tiene un descuento que se aplica solo en la cesta. Los niveles de cada tienda se cambian en el panel → **Promociones → Crea tu set**; la página, sus textos y las combinaciones hechas, en `sets` de `storefront/src/tiendas/<tienda>.ts` (sin `sets`, no hay página). No se suma a los códigos: se queda el mejor de los dos.
- **Zona profesional** (`/profesionales`): un negocio pide acceso con su NIF, se aprueba en el panel → **Clientes → Profesionales** y, al entrar con su cuenta, ve y paga sus precios. Por debajo es un grupo de clientes y una lista de precios de Medusa por tienda (`backend/src/lib/profesionales.ts`). Se activa con `profesionales` en `backend/src/tiendas/<tienda>.ts` (o en el panel) y los textos van en `profesionales` de `storefront/src/tiendas/<tienda>.ts`; sin ellos no hay página. No se junta con sets, regalo ni el código de la newsletter.
- **Recogida en tienda**: el cliente elige en el pago entre envío a casa o recogerlo gratis en un local. Los locales se ponen en el panel → **Pedidos → Recogida en tienda** (o, al crear la tienda, con `recogida` en `backend/src/tiendas/<tienda>.ts`); sin locales, el pago solo ofrece envío. En el pedido, el recuadro de envío pasa a tener **Listo para recoger** (avisa al cliente por email) y **Marcar como entregado**. Por debajo, cada local es un envío gratis de Medusa que solo ve su tienda (`backend/src/lib/recogida.ts`). El escaparate usa los de `recogida` en `storefront/src/tiendas/<tienda>.ts`.
- **Desistir del contrato** (`/desistir`): la función que exige el artículo 106 bis de la ley de consumidores desde el 25 de enero de 2027. Enlace fijo al pie, en «Mi pedido» y en el email de confirmación; pide nombre, pedido y email, y al pulsar «Confirmar desistimiento» manda el justificante con fecha y hora. No añadas pasos ni cambies esos rótulos. Si el pedido no ha salido, es una cancelación; si ha salido, una devolución ya aprobada. Al devolver el pedido entero se devuelve también el envío.
- **Textos legales** (`storefront/src/legal/textos.ts`): salen de `legal`, `envios` y `devoluciones` de cada tienda. `devoluciones.gratis: false` hace que el envío de vuelta lo pague el cliente. Son orientativos: que los revise un profesional.
- **Regalo por importe**: a partir de X € entra solo en la cesta un producto a 0 €. Se elige en el panel → **Promociones → Regalo por importe**. Lo pone y lo quita el servidor (`backend/src/lib/regalo.ts`), que lo repasa al cerrar el pedido; nunca cambia el total. Un producto con `metadata.solo_regalo` no sale en la web.
- **Extras de la ficha** (en cualquier tienda): en cada producto del panel, medidores de 1 a 5 (`metadata.medidores`: fijación, brillo…), «Cómo se usa» en pasos (`metadata.pasos_uso`) y «Va bien con» (`metadata.combina`), que ofrece llevarlos juntos con el descuento de «Crea tu set».
- **Preguntas frecuentes por producto**: se escriben en el panel, en la página del producto (`metadata.preguntas`), y salen en su ficha con los datos para Google.
- **Envío propio por tienda y barra de envío gratis**: `envio: { precio, gratisDesde }` en `backend/src/tiendas/<tienda>.ts`. La cesta enseña cuánto falta para el envío gratis. Sin `envio`, la tienda usa el envío general.
- **Newsletter con código de bienvenida**: formulario en la portada y en el pie de todas las páginas (menos en el pago). Doble confirmación por email y, al confirmar, un código único de `NEWSLETTER_DESCUENTO` % (10 por defecto; 0 = sin código), de un solo uso, solo para esa tienda y que se aplica solo con el botón del email. Cada email lleva su enlace de baja. Panel → **Clientes → Newsletter**: activos, sin confirmar, bajas, códigos usados, exportar a CSV y borrar datos. Los códigos se agrupan en la campaña «Newsletter · tienda» de **Promociones**.
- **Panel ordenado y con atajos**: el menú va por grupos (Devoluciones y Facturas dentro de Pedidos; Stock bajo, Importar, Reseñas y Lista de espera dentro de Productos; Cestas abandonadas y Newsletter dentro de Clientes). Arriba a la derecha, en todas las páginas: **Tienda** (con varias tiendas, eliges una y productos, pedidos, stock, cestas, newsletter, devoluciones, facturas, reseñas, lista de espera y números muestran solo lo suyo), **Buscar** (Ctrl+K o ⌘K: páginas, pedidos por número o email, productos y clientes), **Favoritos** (guardados en tu usuario) y **Guía**. La barra está en `backend/panel/barra.js` (JavaScript sin dependencias) y se mete en el panel desde `medusa-config.ts`.
- **Guía de uso dentro del panel** (panel → **Guía**): cómo preparar pedidos, devoluciones, productos, importar desde Excel, stock, cestas, reseñas, números y copias, con un enlace a cada página. El texto está en `backend/src/admin/lib/guia.ts`: si cambias algo del panel, cámbialo ahí también.
- **Copias de seguridad**: de toda la base de datos, cada día. Van cifradas y se guarda otra en R2, fuera del servidor. Cada copia se comprueba restaurándola aparte (ver abajo).
- **Series numeradas**: si un producto tiene `serie: { total: 50 }` en sus metadatos, cada unidad vendida recibe su número (`007/050`). Se guarda en el pedido y sale en el email de confirmación.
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

Si cambias el catálogo de ejemplo (`backend/src/tiendas/yunque.ts`) y quieres empezar de cero, ejecuta `npm run reiniciar`: borra la base de datos local y la vuelve a crear. **Se pierden los pedidos y cambios hechos en local.**

Sin Stripe configurado, el pago usa un método de prueba que no cobra. Sirve para probar el recorrido entero. Para probar Stripe en modo test, añade `STRIPE_API_KEY` en `backend/.env` y `PUBLIC_STRIPE_KEY` en `storefront/.env`, y ejecuta `npm run reiniciar`.

## Pruebas automáticas

Hay unas 60 pruebas que usan la tienda como una persona. Hacen compras normales (también en móvil y con verificación 3D Secure), con código de descuento y con NIF. Comprueban el bloqueo a Canarias, las facturas y rectificativas, devoluciones, el envío con seguimiento, las opiniones, los emails, la navegación en móvil, el SEO, las copias de seguridad, el panel (cestas abandonadas, stock bajo, importar productos, buscador, favoritos y selector de tienda), la accesibilidad, el escaparate y los pagos con Stripe en modo prueba (si hay claves). Las de Contrapelo (el aspecto «sombra») se pasan si su web está en el puerto 8004 (o donde diga `CONTRAPELO_URL`). Las de la segunda tienda (Hilo: color y talla, y que cada web vea solo sus productos) se pasan si está arrancada con `npm run dev -- hilo`; si no, se saltan. Pásalas antes de publicar cualquier cambio.

Con la tienda arrancada (`npm run dev` o `arrancar.bat`), en otra terminal:

```bash
npm run probar:instalar   # solo la primera vez: descarga el navegador de pruebas
npm run probar            # pasa todas las pruebas (unos 40 segundos)
npm run probar -- --ui    # con una ventana para verlas paso a paso
npm run probar:informe    # informe detallado de la última vez
```

Las pruebas crean pedidos, facturas y opiniones de prueba en tu base de datos local. Para dejarla limpia, `npm run reiniciar`.

Al subir el código a GitHub, `.github/workflows/pruebas.yml` hace lo mismo en cada cambio, pero **en modo producción**: backend compilado, Redis y base de datos nueva. Así se comprueba que la versión que publicarías funciona de principio a fin.

## Cambiar la marca o crear otra tienda

**Para la marca**, todo está en `storefront/src/tiendas/yunque.ts`:

- nombre, colores y nombre de las fuentes (los archivos de las fuentes se cargan en `storefront/src/styles/fuentes.css`, servidos desde tu dominio);
- textos de la portada, la frase de marca, el producto destacado, "En detalle", la historia, el proceso y las preguntas frecuentes (pon `*palabra*` en un título para que salga en cursiva);
- datos legales del titular;
- días de preparación y transporte (para la fecha estimada de entrega) y zonas de envío excluidas.

**Las gamas** se definen en `backend/src/tiendas/yunque.ts` (`gamas`: nombre, texto y color de fondo). En el panel son las **Colecciones**: el texto y el color están en sus metadatos (`descripcion`, `fondo`). Cada variante lleva su color de muestra (`color`) para los círculos.

**Las imágenes de la portada** (`storefront/src/assets/`) salen de `tools/componer_portada.py`, y las de producto de `tools/render_catalogo.py`. Cuando tengas fotos reales, cámbialas: las de producto mejor en PNG o WebP **con fondo transparente** y el reloj centrado, para que luzcan sobre el color de su gama.

**Hay cuatro tiendas de ejemplo** sobre la misma base, para comprobar que vale para cualquier producto:

| | Yunque | Hilo | Ondas | Contrapelo |
|---|---|---|---|---|
| Producto | relojes automáticos | camisetas de algodón orgánico | peluquería (varias marcas) | barbería (cinco productos) |
| Variantes | una opción (esfera) | dos opciones (color × talla) | formato por volumen (250 ml / 1 L) | un solo formato |
| Tarjetas del catálogo | una por esfera | una por color | una por producto, «Desde …» | una por producto, con botón «+» |
| Catálogo | `/es/relojes` | `/es/camisetas` | `/es/productos` | `/es/productos` |
| Aspecto | clásico | clásico | clásico | sombra |
| En tu ordenador | http://localhost:8000 | `npm run dev -- hilo` → :8001 | `npm run dev -- hilo ondas` → :8002 | `npm run dev -- contrapelo` → :8001 |
| Configuración | `*/src/tiendas/yunque.ts` | `*/src/tiendas/hilo.ts` | `*/src/tiendas/ondas.ts` | `*/src/tiendas/contrapelo.ts` |

**Dos aspectos para elegir** (`aspecto` en `storefront/src/tiendas/<tienda>.ts`):
- `"clasico"` (el de siempre, si no pones nada): editorial, esquinas casi rectas y fotos de producto con fondo transparente.
- `"sombra"` (lo estrena Contrapelo): tono medio, curvas grandes, cabecera y cesta flotantes y **fotos de ambiente** que llenan su marco (las de producto, con su fondo, algo más altas que anchas). Las formas están en `storefront/src/styles/sombra.css` y la portada y las tarjetas en `storefront/src/modules/sombra/`. Para aclarar u oscurecer la página, cambia `tema.fondo` y `tema.superficie`: `#A8948A` y `#CFC0B5` es el tono actual; `#C6B6AB` y `#DDD0C6`, uno más claro. Si los cambias, pasa las pruebas de accesibilidad: miran que todo se lea bien.

  Además de lo normal, su portada admite: `portada.puntos` (puntos sobre la foto que enseñan un producto; la posición va en % de la foto), `rutina` (preguntas cortas que montan un set y lo meten en la cesta con su descuento) y `locales` (tus tiendas o salones, con foto si la hay).

**Ondas** es la plantilla para una tienda de peluquería o cosmética (marcas, productos e ingredientes inventados):
- **Marca** de cada producto (metadato `marca`): sale en la tarjeta y en la ficha, y el catálogo tiene un desplegable para filtrar por marca, que se combina con el de gama.
- **Precio por litro o kilo** (obligatorio en la UE para lo que se vende por volumen o peso): sale solo si el formato es «250 ml», «1 L», «500 g»… Los formatos se ordenan de menor a mayor.
- **Apartados extra de la ficha** (metadato `secciones`): modo de uso, ingredientes…
- **Una tarjeta por producto** con su precio «Desde» (`catalogo.tarjetas: "producto"`), en vez de una por variante.
- Devoluciones pensadas para cosmética: por higiene, solo sin abrir y con precinto.

Lo que cambia de una a otra está en su configuración de la web (`catalogo`: ruta y nombres; `imagenes`; `ficha`: chips, cuidados, devolución y **guía de tallas**; `garantia`; `tema`, con fuentes y grosor de los titulares). Con dos opciones, la principal (`opcionPrincipal`, por ejemplo «Color») hace las tarjetas del catálogo y la otra (la talla) se elige en la ficha. Hilo se crea sola al arrancar (`backend/src/migration-scripts/tienda-hilo.ts`); sus imágenes salen de `tools/render_camisetas.py`.

**Para crear otra tienda** (otro producto u otra marca):

1. **Productos:** copia `backend/src/tiendas/yunque.ts` como `backend/src/tiendas/<nueva>.ts`, cambia los productos y pon sus fotos en `backend/demo/`. Luego ejecuta:
   ```bash
   npx medusa exec ./src/scripts/crear-tienda.ts <nueva>
   ```
   Esto crea su canal de venta, su clave pública, los productos y el stock. También puedes crear productos a mano desde el panel y asignarlos al canal.
2. **Web:** copia `storefront/src/tiendas/yunque.ts` como `<nueva>.ts` y regístrala en `storefront/src/tiendas/index.ts`.
3. **Probarla en tu ordenador:** `npm run dev -- <nueva>` la sirve en http://localhost:8001 (puedes poner varias: `npm run dev -- hilo <nueva>` → 8001, 8002…).
4. **Despliegue:** despliega la web con `PUBLIC_TIENDA=<nueva>` y su clave pública. Será un Worker aparte en Cloudflare, con su dominio.

Todas las tiendas comparten un mismo panel, almacén y sistema de pedidos.

## Facturas

Antes de vender, pon tus datos fiscales en `backend/.env` (y en el servidor cuando la publiques):

```
FACTURA_TITULAR=Nombre y apellidos
FACTURA_NIF=12345678Z
FACTURA_DIRECCION=Calle, número, CP Ciudad (Provincia)
```

Mientras falten, el panel muestra un aviso y las facturas salen con datos provisionales.

- **Numeración:** `S2027-00001` (simplificadas), `F2027-00001` (completas), `R2027-00001` (rectificativas). Cada serie empieza de nuevo cada año y nunca deja huecos.
- **Para la gestoría:** panel → **Facturas** → elige las fechas → **Descargar para la gestoría**. Es el libro de facturas emitidas en un archivo que abre Excel.
- **Verifactu:** el Real Decreto-ley 43/2026 lo ha aplazado al 6 de octubre de 2028. Cuando toque, se conecta un programa homologado (Quaderno, Holded, B2Brouter…) en `backend/src/lib/facturar.ts`, que es por donde pasan todas las facturas.

## Devoluciones

En `backend/.env` (y en el servidor):

```
DEVOLUCIONES_DIRECCION=Calle, número, CP Ciudad   # adonde te mandan los paquetes
DIAS_DEVOLUCION=30                                # plazo desde la entrega (mínimo legal: 14); una tienda puede tener el suyo con devolucionDias
EMAIL_AVISOS=tu@email.es                          # te avisa de cada solicitud nueva
```

El plazo cuenta desde la entrega. Si el transportista no marca la entrega, se calcula como envío + 5 días. Si el pago no estaba cobrado en Stripe, el reembolso queda como "pendiente" y el panel te lo indica.

## Copias de seguridad

Guardan **toda la base de datos**: pedidos, clientes, productos, reseñas y facturas. Las facturas hay que conservarlas años (4 por Hacienda, 6 por el Código de Comercio). Las fotos no van aquí: están en R2.

**En tu ordenador.** Al abrir `arrancar.bat` se hace una copia al día en la carpeta `copias` del proyecto. Usa la base de datos de Docker, no hace falta instalar nada. Además:

```
npm run copia              # una copia ahora
npm run copia:lista        # las que hay
npm run copia:probar       # ensayo: copia, la restaura en una base aparte y comprueba que todo cuadra
npm run copia:restaurar -- tienda-2026-12-15_213000.dump               # la restaura APARTE, en "tienda_restaurada"
npm run copia:restaurar -- tienda-2026-12-15_213000.dump --reemplazar  # la pone en lugar de la actual
```

`--reemplazar` pide confirmación (`--si`) y antes guarda una copia de lo que hay. Para la tienda primero.

**En el servidor** (en `backend/.env`):

```
COPIAS_DIARIAS=true                 # una copia cada noche a las 3:17 (en docker-compose ya viene activado)
COPIAS_CLAVE=una-frase-larga        # las cifra. Apúntala FUERA del servidor: sin ella no se pueden abrir
COPIAS_S3_BUCKET=tienda-copias      # otra copia en R2, fuera del servidor (usa S3_ENDPOINT y las claves S3_*)
EMAIL_AVISOS=tu@email.es            # te avisa si una noche falla
```

Crea en R2 un bucket **privado** solo para las copias, distinto del de las fotos. Se guardan las 14 más recientes y una por mes durante un año. En el panel, **Configuración → Copias de seguridad**, ves si todo está bien. Desde ahí puedes hacer una copia, descargarla o comprobar que se restaura. Cada copia lleva una ficha con las filas de cada tabla y la última factura. Al restaurarla se compara todo y se revisa la numeración y la huella encadenada de las facturas.

Si contratas la base de datos gestionada (Neon, Supabase…), ellos también hacen copias. Esta es la tuya, por si acaso.

## Pagos con Stripe (y Bizum)

1. Crea la cuenta en stripe.com y copia las claves.
   - **Backend:** `STRIPE_API_KEY` (sk_...).
   - **Web:** `PUBLIC_STRIPE_KEY` (pk_...).
2. En el panel de Medusa, ve a **Ajustes → Regiones → España** y elige Stripe como proveedor de pago. Si configuraste Stripe antes del primer `db:migrate`, ya está puesto.
3. En Stripe, ve a **Desarrolladores → Webhooks** y añade `https://TU-BACKEND/hooks/payment/stripe_stripe` con los eventos `payment_intent.*`. Pon el secreto en `STRIPE_WEBHOOK_SECRET`.
4. En Stripe, ve a **Configuración → Métodos de pago** y activa Apple Pay, Google Pay y Bizum. Bizum necesita aprobación y tus datos fiscales.

Los métodos que redirigen al banco, como Bizum, vuelven a `/es/checkout/completar`, que termina el pedido.

### Probar Stripe en modo prueba (sin cobrar nada)

1. En stripe.com crea la cuenta. No hace falta activarla para el modo prueba. En **Desarrolladores → Claves de API**, con el interruptor **Modo de prueba** puesto, copia las dos claves. Tienen que empezar por `pk_test_` y `sk_test_`, **nunca** `pk_live_` ni `sk_live_`.
2. Pon `STRIPE_API_KEY=sk_test_…` en `backend/.env` y `PUBLIC_STRIPE_KEY=pk_test_…` en `storefront/.env`.
3. Cierra y vuelve a abrir `arrancar.bat`. Al ver la clave, activa Stripe en la región España, junto al pago de prueba. A mano sería `npx medusa exec ./src/scripts/activar-stripe.ts` desde `backend`.
4. Compra en la web eligiendo **Tarjeta, Apple Pay, Google Pay o Bizum** con la tarjeta `4242 4242 4242 4242`, caducidad futura y cualquier CVC. Más tarjetas de prueba (rechazada, 3D Secure…) en https://docs.stripe.com/testing
5. `npm run probar` ejecuta también `pruebas/stripe.spec.ts`. Comprueba tarjeta rechazada, pago, 3D Secure, devolución con reembolso a la tarjeta y cancelación con reembolso. Sin claves `_test_` esas pruebas se saltan.

En GitHub, las mismas pruebas se ejecutan si añades los secretos `STRIPE_SECRET_KEY_TEST` y `STRIPE_PUBLISHABLE_KEY_TEST` en **Settings → Secrets and variables → Actions**.

Para los métodos que confirman más tarde (Bizum) hacen falta los webhooks. En local se reciben con la [Stripe CLI](https://docs.stripe.com/stripe-cli): `stripe listen --forward-to localhost:9000/hooks/payment/stripe_stripe`. El secreto `whsec_…` que muestra va en `STRIPE_WEBHOOK_SECRET`.

## Imágenes en Cloudflare R2

1. Crea un bucket en R2 con acceso público, o ponle un dominio propio como `img.tudominio.es`.
2. Crea un token de API de R2.
3. Rellena las variables `S3_*` del backend. Medusa usa R2 como si fuera S3.
4. En la web, pon ese dominio en `S3_DOMAIN` para que Astro optimice las fotos.

## Poner en producción

**Backend (Medusa) en un VPS con Docker.** Todo lo necesario está en la carpeta `produccion/`: backend con el panel, PostgreSQL, Redis, copias de seguridad cada noche y **Caddy**, que pone el HTTPS solo (certificados de Let's Encrypt, renovados automáticamente). Necesita un servidor con unos 2 GB de RAM (Hetzner, OVH…).

### Ensayarlo antes en tu ordenador

```
npm run ensayo
```

Con Docker Desktop abierto, monta exactamente lo mismo que irá al servidor y compila la web contra él. La primera vez tarda unos minutos (construye la imagen). Al final comprueba que el backend responde por HTTPS, que el panel y la web cargan y que una copia de seguridad se puede restaurar, y te da las direcciones:

- Web: https://localhost:8443/es
- Panel: https://localhost:9443/app (el usuario y la contraseña salen en la terminal)

El navegador avisará de que el certificado no es de confianza: es el del ensayo (en el servidor lo pone Let's Encrypt). Entra primero en el panel, acepta el aviso, y luego en la web. Es otra base de datos distinta de la de desarrollo: puedes comprar, devolver y probar sin miedo.

- `npm run ensayo -- parar`: lo para (los datos se quedan).
- `npm run ensayo -- borrar`: lo para y borra sus datos.

GitHub hace este mismo ensayo en cada cambio y compra por HTTPS contra él.

### En el servidor

1. Apunta el DNS: un registro `A` de `api.tudominio.es` a la IP del servidor.
2. En el servidor (con Docker instalado), copia el repositorio y prepara la configuración:
   ```bash
   cd produccion
   cp .env.ejemplo .env      # rellénalo: dominios, secretos, Stripe, Resend, datos fiscales
   docker compose up -d --build
   ```
3. Crea tu usuario del panel (una vez):
   ```bash
   docker compose exec medusa npx medusa user -e tu@email.es -p 'una-contraseña-larga'
   ```
4. Entra en `https://api.tudominio.es/app`. Las copias de cada noche quedan en `produccion/copias` (y en R2 si lo configuras).

Para actualizar tras cambiar el código: `git pull && docker compose up -d --build`. La base de datos, las fotos y las copias se conservan.

**Web (Cloudflare).**

```bash
cd storefront
npx cf auth login
npm run deploy        # astro build && cf deploy
```

Las variables (`PUBLIC_*`) se leen al construir, desde `.env` o desde tu sistema de CI.

**Importante:** las fichas de producto se generan al construir la web, así que son muy rápidas. Si cambias un precio, un texto o una foto en el panel, **vuelve a desplegar la web**. El stock no necesita redespliegue: se comprueba en directo al abrir la ficha y al pagar.

## Escaparate: enseñar la web sin backend (gratis)

Para mandar la tienda a alguien antes de tener servidor:

```
npm run dev          # en una terminal (hace falta para leer productos y fotos)
npm run escaparate   # en otra: compila la web en modo escaparate y la sube a Cloudflare
```

La primera vez te pide entrar en Cloudflare. Si tu cuenta aún no tiene subdominio `workers.dev`, eliges uno. La dirección sale al final, por ejemplo `https://demo-yunque.TU-SUBDOMINIO.workers.dev`. Repite con `npm run escaparate -- --url <esa dirección>` para que las vistas previas al compartir por WhatsApp o redes salgan con su foto.

En modo escaparate:
- se ven portada, catálogo, fichas, gamas y textos legales;
- arriba sale el aviso "Tienda de demostración";
- **la cesta y el pago funcionan para verlos enteros**: se añade a la cesta, se rellenan los datos, se elige el envío y se llega al pago. Al pulsar «Pagar» sale «Así terminaría la compra»: **no se cobra nada ni se crea ningún pedido** (la cesta vive en el navegador y la web no llama a ningún servidor);
- si en `storefront/.env` hay una clave pública de **prueba** de Stripe (`pk_test_…`), el pago enseña el formulario real de Stripe (tarjeta, y **Apple Pay y Google Pay** en los dispositivos que los tengan). Una clave real (`pk_live_`) nunca se usa en el escaparate. Para que salgan Apple Pay y Google Pay, añade la dirección del escaparate en Stripe, **en modo prueba**: Configuración → Pagos → **Dominios de métodos de pago** → Añadir dominio (por ejemplo `demo-yunque.TU-SUBDOMINIO.workers.dev`). Apple Pay solo sale en Safari (iPhone o Mac con una tarjeta en la cartera) y Google Pay en Chrome con una tarjeta guardada;
- no se publican la cuenta ni el seguimiento de pedidos;
- Google no lo indexa.

Para publicar otra tienda: `npm run escaparate -- hilo` (sale en `demo-hilo.…workers.dev`). Cada una es un Worker aparte (`demo-…`), así que no se pisan entre ellas ni con la tienda real. Para actualizarlo, vuelve a ejecutar `npm run escaparate`.

## Lista para la puesta en marcha

Lo que hay que hacer, en orden, antes de cobrar el primer pedido real.

**Antes de nada**
- [ ] Alta de autónomo (antes de la primera venta) y hablar con la gestoría.
- [ ] Marca y dominio. Crear el repo de la marca desde esta plantilla (ver "Cambiar la marca o crear otra tienda").
- [ ] Datos fiscales en `FACTURA_TITULAR`, `FACTURA_NIF` y `FACTURA_DIRECCION`. Verifactu no hace falta hasta el 6 de octubre de 2028.
- [ ] Datos legales en `storefront/src/tiendas/<marca>.ts` y textos de `storefront/src/legal/textos.ts` revisados por la gestoría.
- [ ] Fotos reales de producto en lugar de las ilustraciones.

**Servidor y web**
- [ ] Backend en un servidor siempre encendido con HTTPS (VPS con Docker o Medusa Cloud) y el panel con contraseña segura.
- [ ] Web en Cloudflare con su dominio (ver "Despliegue").
- [ ] Imágenes en R2 (ver "Imágenes en Cloudflare R2").
- [ ] Emails con Resend: `RESEND_API_KEY`, remitente del dominio verificado y `EMAIL_AVISOS`.
- [ ] Copias de seguridad: `COPIAS_DIARIAS=true`, `COPIAS_CLAVE` guardada fuera del servidor y un bucket privado de R2 (`COPIAS_S3_BUCKET`). Probar "Comprobar que se restaura" en el panel.
- [ ] Devoluciones: `DEVOLUCIONES_DIRECCION` y `DIAS_DEVOLUCION`; en la web, `devoluciones` y `legal` (con teléfono).
- [ ] Textos legales revisados por la gestoría o un abogado.

**Stripe**
- [ ] Activar la cuenta con NIF, cuenta bancaria e identidad. Mejor una cuenta nueva para la marca y dejar la de pruebas como está.
- [ ] Solicitar **Bizum** (necesita aprobación).
- [ ] Métodos de pago: dejar solo los que quieras (tarjeta, Apple Pay, Google Pay, Bizum y quizá Klarna). Decidir si se activa Link.
- [ ] Claves `sk_live_` y `pk_live_` en el servidor y en la web. Nunca en el repositorio.
- [ ] **Webhook** en Stripe → Desarrolladores → Webhooks: `https://TU-BACKEND/hooks/payment/stripe_stripe` con los eventos `payment_intent.*`, y su secreto en `STRIPE_WEBHOOK_SECRET`. Sin él, si un cliente aprueba un Bizum o un 3D Secure y cierra la web antes de volver, se le cobra pero el pedido no se crea.
- [ ] Registrar el dominio en **Dominios del método de pago** para que salgan Apple Pay y Google Pay. Probarlos desde un iPhone y un Android.
- [ ] Dejar solo Stripe en la región (`npx medusa exec ./src/scripts/activar-stripe.ts -- solo`) para que no aparezca el pago de prueba.

**Prueba real final**
- [ ] Comprar con tu propia tarjeta un pedido pequeño y comprobar que llegan el email y la factura.
- [ ] Devolverlo desde la web y el panel y comprobar que el reembolso llega a la tarjeta y que sale la rectificativa. Stripe normalmente no devuelve su comisión.
- [ ] Probar Bizum real y una cancelación.
- [ ] Ejecutar las pruebas en GitHub (Actions) y que estén en verde.

**Envíos**
- [ ] Cuenta de Sendcloud (el plan gratuito vale: se paga cada etiqueta), claves en el servidor y dirección de remitente. Probar con `SENDCLOUD_PRUEBA=true` y quitarlo al empezar a vender.

## Ver los emails sin enviarlos

En tu ordenador, pon `EMAILS_CARPETA=./emails-enviados` en `backend/.env`: cada email que manda la tienda (confirmación de pedido, newsletter, cestas…) se guarda además como archivo `.json` en esa carpeta, con su asunto y su HTML. Las pruebas usan lo mismo para leer los enlaces de los emails. En el servidor no hace falta.

## Etiquetas de envío con Sendcloud

Sendcloud es una plataforma de envíos con tarifas ya negociadas con Correos, Correos Express, SEUR, GLS, CTT y otros: no hace falta contrato con cada transportista. El plan gratuito sirve; solo pagas cada etiqueta, con saldo o tarjeta en tu cuenta de Sendcloud.

1. Crea la cuenta en sendcloud.com y añade un método de pago.
2. **Ajustes → Integraciones → Sendcloud API → Conectar**: te da la clave pública y la secreta.
3. En `backend/.env` (en el servidor, en `produccion/.env`): `SENDCLOUD_CLAVE_PUBLICA`, `SENDCLOUD_CLAVE_SECRETA` y la dirección desde la que envías (`ENVIO_REMITENTE_NOMBRE`, `_DIRECCION`, `_CP`, `_CIUDAD` y, si quieres, `_TELEFONO`).
4. Con `SENDCLOUD_PRUEBA=true` solo sale la «carta sin franqueo» de Sendcloud, que no se cobra: sirve para probar todo el recorrido. Quítalo cuando empieces a vender.

En cada pedido, caja **Envío**: pon el peso (lo calcula si los productos tienen peso en gramos; si no, usa `PESO_PAQUETE_KG`), **Ver transportistas**, elige y **Crear etiqueta**. Luego **Descargar etiqueta** (PDF A6, para impresora de etiquetas o para recortar de un folio) y **Marcar como enviado**: el cliente recibe el email con el enlace de seguimiento. **Anular** la quita y Sendcloud no la cobra si el transportista no la ha recogido.

Las pruebas usan un Sendcloud falso (`pruebas/sendcloud-falso.ts`), así que no se crea ninguna etiqueta real.

## Créditos

- Backend basado en el starter oficial de Medusa (MIT).
- Web basada en [astro-medusa-starter](https://github.com/Bystrol/astro-medusa-starter) de Digity (MIT, ver `storefront/LICENSE`), traducida, rediseñada y ampliada.
