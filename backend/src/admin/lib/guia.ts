/**
 * Guía de uso del panel, por apartados. Texto en un markdown sencillo: párrafos, **negrita**,
 * `código`, listas con «- » o «1. » y tablas con «|». Si cambias algo del panel, cámbialo aquí también.
 */
export type Apartado = { id: string; titulo: string; texto: string; enlace?: { texto: string; ruta: string } }

export const GUIA: Apartado[] = [
  {
    id: "panel",
    titulo: "El panel",
    texto: `Esta guía explica cómo llevar la tienda desde el panel, día a día, sin tocar código. Cada persona que ayude debe tener su propio usuario (Configuración → Usuarios → Invitar).

Si el panel sale en inglés (Orders, Products…), cámbialo a español: abajo a la izquierda, en tu usuario → Profile → Language → Español. Cada persona lo elige para su usuario.

El menú de la izquierda va por grupos: al entrar en uno se despliegan sus páginas debajo.

| Grupo | Páginas que tiene dentro |
| Pedidos | Devoluciones (y cancelaciones), Facturas y Recogida en tienda |
| Productos | Colecciones, Categorías, Stock bajo, Importar productos, Reseñas y Lista de espera |
| Inventario | Stock por almacén y reservas |
| Clientes | Grupos de clientes, Cestas abandonadas, Newsletter y Profesionales |
| Promociones | Códigos de descuento, campañas, Crea tu set y Regalo por importe |
| Números | Ventas, pedidos, ticket medio y lo más vendido |

Arriba a la derecha tienes estos atajos, en todas las páginas:

- **Tienda** (solo si tienes más de una): elige una y el panel muestra solo lo suyo: productos, pedidos, stock bajo, cestas, newsletter, devoluciones, facturas (también el Excel para la gestoría), reseñas, lista de espera y números. El botón se pone de color mientras filtras, para que no se te olvide. «Todas las tiendas» lo quita. Se guarda en tu usuario.
- **Buscar** (o **Ctrl + K**, **⌘ + K** en Mac): escribe el nombre de una página, un número de pedido, un email, un producto o un cliente y pulsa Intro para ir directo. Con las flechas eliges entre los resultados y con Esc cierras.
- **Favoritos**: en la página que más uses, pulsa Favoritos → «Añadir esta página a favoritos». Luego la abres desde ahí con un clic, y también sale la primera en el buscador. La × la quita. Se guardan en tu usuario, así que te siguen en cualquier ordenador.
- **Guía**: esta misma guía.

En Configuración están además **Emails** (cómo son los emails que reciben los clientes) y **Copias de seguridad**.`,
  },
  {
    id: "pedidos",
    titulo: "Pedidos: preparar y enviar",
    enlace: { texto: "Ir a Pedidos", ruta: "/orders" },
    texto: `Cuando alguien compra, el cobro ya está hecho, el cliente recibe el email de confirmación con su factura y a ti te llega un aviso. Tu trabajo es prepararlo y marcarlo como enviado.

1. Entra en **Pedidos** y abre el pedido. Ves los productos, la dirección de envío y si pidió factura con NIF.
2. Prepara el paquete. Si hay grabado o personalización, sale en la línea del producto.
3. Lleva el paquete al transportista y guarda el número de seguimiento.
4. En el pedido, en el recuadro **Envío**, arriba del todo: elige el transportista, pega el número de seguimiento (y el enlace, si lo tienes) y pulsa enviar.
5. El cliente recibe un email con el seguimiento y el pedido queda como enviado.

**Con Sendcloud conectado**, la etiqueta se hace desde el propio pedido: en **Envío**, comprueba el peso, pulsa **Ver transportistas**, elige uno (sale su precio y plazo) y **Crear etiqueta**. **Descargar etiqueta** te da el PDF para pegarlo en el paquete, y **Marcar como enviado** ya sale relleno con el seguimiento. Si te equivocas, **Anular** la quita: no se cobra si el transportista aún no la ha recogido.

**Si el cliente lo recoge en un local**, el recuadro se llama **Recogida en tienda** y dice en cuál. No hay transportista ni etiqueta: cuando el paquete esté en el local pulsa **Listo para recoger**, y el cliente recibe un email con la dirección y el horario. Cuando se lo lleve, pulsa **Marcar como entregado**.

Los locales se ponen en **Pedidos → Recogida en tienda**, cada tienda los suyos: nombre, dirección y horario. Si una tienda no tiene ninguno, en su pago solo sale el envío a casa.

La **factura** se crea sola al cobrar: serie F con NIF y serie S simplificada. La ves y la descargas en el propio pedido (recuadro Factura) o en **Facturas**.`,
  },
  {
    id: "devoluciones",
    titulo: "Devoluciones y cancelaciones",
    enlace: { texto: "Ir a Devoluciones", ruta: "/devoluciones" },
    texto: `El cliente las pide desde «Mi pedido» en la web. Aparecen en **Devoluciones** y también dentro de cada pedido, arriba.

**Cancelación** (el pedido aún no ha salido):

1. Abre la solicitud y pulsa **Cancelar pedido**.
2. Deja marcado «Devolver … € al cliente ahora» para que el dinero vuelva a su tarjeta o Bizum.
3. El cliente recibe un email. Se emite sola la factura rectificativa (serie R) y el stock vuelve.

**Desistimiento** (el cliente se arrepiente y usa «Desistir del contrato aquí»): es un derecho, no hay que aprobarlo. Si el pedido no ha salido, no lo envíes y pulsa **Cancelar pedido**. Si ya salió, espera el paquete y pulsa **Ha llegado la devolución**. Tienes 14 días desde que avisó para devolver el dinero; la tarjeta te dice la fecha. Si llega usado o desprecintado, pulsa **Rechazar** y explícalo.

**Devolución** (el cliente ya lo tiene):

1. Pulsa **Aprobar**: el cliente recibe por email las instrucciones y la dirección de envío. Si no procede, pulsa **Rechazar** y escribe el motivo; también se le avisa.
2. Cuando llegue el paquete, revisa que está bien y pulsa **Ha llegado la devolución**.
3. Con «Devolver … € al cliente ahora» marcado, se le reembolsa en el momento. Se emite la rectificativa y el producto vuelve al stock.

Si no marcas el reembolso, queda pendiente: hazlo después desde el pedido o desde Stripe. En cosmética o higiene, rechaza la devolución si viene abierto, salvo que llegase dañado o defectuoso.`,
  },
  {
    id: "productos",
    titulo: "Productos",
    enlace: { texto: "Ir a Productos", ruta: "/products" },
    texto: `Para uno o dos productos, usa **Productos**. Para muchos a la vez, mejor **Importar productos**.

1. **Productos → Crear**: título, subtítulo corto, descripción y el handle (la dirección web, en minúsculas y con guiones: \`champu-hidratante\`).
2. Añade las fotos. La primera es la portada.
3. Crea las opciones y sus variantes (Formato, Color, Talla…). Cada variante lleva SKU, precio con IVA incluido y stock.
4. Elige la **colección** (la gama) y el **canal de venta** de tu tienda. Sin canal de venta, no sale en la web.
5. Déjalo en **Borrador** mientras lo preparas y pásalo a **Publicado** cuando esté listo.

**Datos extra** (Producto → Metadatos): \`marca\` (sale encima del título), \`etiqueta\` («Nuevo», «Oferta» en la foto) y \`stock_minimo\` (a partir de cuántas unidades avisa de stock bajo).

**Ficha de cosmético** (en las tiendas de cosméticos, al final de cada producto): modo de uso, ingredientes (INCI, tal cual el envase), precauciones, duración una vez abierto, persona responsable y país de origen. Pulsa **Editar**, rellena y **Guardar**. Si falta algo imprescindible sale «Incompleta» y te dice qué. En la web sale en la ficha del producto: lo largo como apartados y lo corto en la ficha técnica.

**Stock:** variante → Inventario → cambia las unidades; la ficha lo refleja enseguida. **Precio:** variante → Precios, con IVA incluido.

**Cuándo se ve en la web:** el stock de la ficha y el cobro van siempre al día. Los productos nuevos, fotos, textos y precios del catálogo se ven cuando se vuelve a publicar la web.`,
  },
  {
    id: "importar",
    titulo: "Importar desde Excel",
    enlace: { texto: "Ir a Importar productos", ruta: "/importar" },
    texto: `Para dar de alta muchos productos o cambiar precios y stock en bloque. Antes de cambiar nada, te enseña qué va a hacer.

**Productos nuevos:**

1. Pulsa **Descargar plantilla** y ábrela con Excel o Google Sheets.
2. Una fila por variante. Las filas con el mismo handle son el mismo producto: título, descripción y gama solo en la primera.
3. Guárdala como CSV y pulsa **Elegir archivo CSV**.
4. Revisa la vista previa: lo nuevo, lo que cambia y los errores por línea. Corrige y vuelve a subir hasta que no haya errores.
5. Pulsa **Importar**. Entran en borrador (salvo «publicado» en la columna estado).

**Cambiar precios o stock de golpe:**

1. Pulsa **Descargar catálogo actual**.
2. Cambia \`precio\` o \`stock\` donde quieras. No toques el SKU: identifica cada variante.
3. Súbelo, revisa los cambios (antes → después) y pulsa **Importar**.

**Fichas de cosmético en bloque:** en la primera fila de cada producto rellena \`marca\`, \`modo_uso\`, \`ingredientes\`, \`precauciones\`, \`pao\` (duración una vez abierto), \`responsable\` y \`origen\`. En productos que ya existen, lo que escribas ahí actualiza la ficha y la vista previa te dice qué campos cambian; las celdas vacías no borran nada.

Precios con coma (29,90) e IVA incluido. Fotos como direcciones web (https://…).`,
  },
  {
    id: "stock",
    titulo: "Stock bajo",
    enlace: { texto: "Ir a Stock bajo", ruta: "/stock" },
    texto: `**Stock bajo** lista lo agotado y lo que tiene 3 unidades o menos (en almacén menos lo reservado por pedidos sin enviar). Puedes cambiar el umbral en la página.

- Encima de **Productos** y **Pedidos** sale un aviso si hay algo agotado o bajo.
- Cada mañana te llega un email solo si se ha agotado algo nuevo.
- Para un producto que se vende mucho, pon en sus Metadatos \`stock_minimo\` (por ejemplo 10) y avisará antes.`,
  },
  {
    id: "cestas",
    titulo: "Cestas abandonadas",
    enlace: { texto: "Ir a Cestas abandonadas", ruta: "/cestas" },
    texto: `Clientes que dejaron su email en el pago y no terminaron. Dos horas después les llega un único email con su cesta; a quien ya compró después no se le escribe.

- Cuántas cestas quedaron sin terminar y cuánto sumaban.
- Cuántos recordatorios se enviaron y cuántas se recuperaron.
- Cada cesta: email, productos, importe y cuándo.

Con una cesta grande reciente, pulsa **Enviar ahora** o escribe tú al cliente con un trato más personal.`,
  },
  {
    id: "newsletter",
    titulo: "Newsletter",
    enlace: { texto: "Ir a Newsletter", ruta: "/newsletter" },
    texto: `La gente se apunta en la portada o en el pie de cualquier página. Le llega un email para confirmar y, al confirmar, recibe su **código de bienvenida** (10 % por defecto): de un solo uso, solo para esta tienda y uno por persona. Cada email lleva un enlace para darse de baja.

En **Clientes → Newsletter** ves:

- Cuántos hay activos, sin confirmar y de baja, y cuántos códigos se han usado.
- Cada persona: estado, cuándo se apuntó, su código (y si lo usó) y desde dónde se apuntó.

**Descargar activos (CSV)** te da la lista para mandarles emails con una herramienta como Brevo o Mailchimp. **Borrar** elimina a alguien del todo; úsalo solo si te pide que borréis sus datos (para dejar de escribirle basta con la baja).

Los códigos de bienvenida salen en **Promociones**, dentro de la campaña «Newsletter · tu tienda». El porcentaje se cambia con \`NEWSLETTER_DESCUENTO\` en el servidor (0 = sin código).`,
  },
  {
    id: "clientes",
    titulo: "Reseñas, descuentos y lista de espera",
    texto: `**Reseñas.** Siete días después de enviar el pedido, el cliente recibe un email para opinar. Las nuevas llegan como «Por revisar»: **Publicar** para que salgan en la ficha u **Ocultar** si no procede. Puedes **Responder**; sale debajo, en la web.

**Códigos de descuento.** **Promociones → Crear**: código (VERANO10), porcentaje o importe fijo y, si quieres, fechas y usos máximos. También en un enlace: \`https://tudominio.es/es?codigo=VERANO10\`.

**Crea tu set.** En **Promociones → Crea tu set** eliges, para cada tienda, desde cuántos productos y qué descuento (por ejemplo 3 → 10 %, 5 → 15 %). Se aplica solo en la cesta. No se suma a los códigos: el cliente se queda con el mejor de los dos. Sin niveles, no hay descuento.

**Regalo por importe.** En **Promociones → Regalo por importe** eliges, para cada tienda, un producto y desde cuántos euros. Entra solo en la cesta a 0 €, gasta stock y sale en el pedido y el albarán. Si se agota, deja de regalarse. Para una muestra que no vendes: crea el producto, déjalo en borrador y elígelo ahí; no saldrá en la web.

**Extras de la ficha.** También al final de la página de cada producto: medidores de 1 a 5 (fijación, brillo…), cómo se usa en pasos y con qué otros productos va bien (hasta dos). En la web, esos salen juntos para llevárselos de una vez, con el descuento de «Crea tu set».

**Preguntas de un producto.** Al final de la página de cada producto, en **Preguntas frecuentes**. Salen en su ficha la próxima vez que publiques la web.

**Lista de espera.** Con un producto agotado, la ficha deja apuntarse. En **Lista de espera** ves quién y a qué. Cuando repongas, pulsa **Avisar a los pendientes**.`,
  },
  {
    id: "profesionales",
    titulo: "Profesionales",
    enlace: { texto: "Ir a Profesionales", ruta: "/profesionales" },
    texto: `Negocios que compran con sus propios precios, como las peluquerías.

1. Piden el acceso en la web, en **/profesionales**, con su NIF. Te llega un email.
2. En **Clientes → Profesionales** revisas los datos y pulsas **Aprobar** o **Rechazar**. Les avisamos por email.
3. Al entrar con su cuenta ven sus precios en toda la tienda, y la factura sale con su NIF.

**Precios.** En la misma página, **Ver precios**: un descuento para todos o uno a uno. Cuando añadas productos nuevos, vuelve aquí: hasta que les pongas precio profesional se cobran a precio normal.

**Retirar** quita los precios a un cliente; el interruptor de la tienda los apaga para todos sin borrar nada.

No se juntan con Crea tu set, el regalo ni el código de la newsletter. Un código que crees tú a mano sí se les aplica.`,
  },
  {
    id: "numeros",
    titulo: "Números, facturas y copias",
    enlace: { texto: "Ir a Números", ruta: "/numeros" },
    texto: `**Números**: elige el periodo (7, 30 o 90 días, este año o tus fechas) y la tienda. Ventas, pedidos, ticket medio y devoluciones comparados con el periodo anterior, la evolución y lo más vendido.

**Facturas**: todas las emitidas entre dos fechas, con total e IVA. Descárgalo en CSV cada trimestre para la gestoría (cada factura tiene su PDF).

**Copias de seguridad** (Configuración): se hacen solas cada noche, cifradas. **Hacer una copia ahora** antes de un cambio grande; **Comprobar que se restaura** una vez al mes.`,
  },
  {
    id: "rutina",
    titulo: "Rutina recomendada",
    texto: `**Cada día** (10 minutos):

- Pedidos nuevos: prepararlos y marcarlos como enviados con su seguimiento.
- Devoluciones: aprobar o rechazar las nuevas y confirmar las que han llegado.
- Aviso de stock: reponer o pedir al proveedor.

**Cada semana:**

- Reseñas por revisar: publicar y responder.
- Números de los últimos 7 días y cestas abandonadas grandes.
- Lista de espera: avisar si se ha repuesto algo.

**Cada mes y cada trimestre:**

- Comprobar que la última copia se restaura.
- Al cerrar el trimestre, descargar las facturas para la gestoría.`,
  },
]
