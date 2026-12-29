import type { ConfigTienda } from "@tiendas/tipos";

/**
 * Plantillas de las páginas legales. Son orientativas: revísalas con tu gestor
 * o abogado antes de vender. Los datos salen de la configuración de la tienda.
 * En los textos, [palabras](/ruta) es un enlace dentro de la web, y [palabras](https://…) a otra.
 */
export type PaginaLegal = { titulo: string; secciones: { h?: string; p: string[] }[] };

/** «1 día laborable», «1–2 días laborables». */
const dias = ([a, b]: [number, number], que = "") => `${a === b ? a : `${a}–${b}`} ${b === 1 ? `día${que && ` ${que}`}` : `días${que && ` ${que}s`}`}`;

export const paginasLegales = (t: ConfigTienda): Record<string, PaginaLegal> => {
  const l = t.legal;
  const pixeles = Boolean(import.meta.env.PUBLIC_META_PIXEL_ID || import.meta.env.PUBLIC_TIKTOK_PIXEL_ID);
  const { preparacion, transito } = t.envios;
  const d = t.devoluciones;
  const contacto = `${l.email}${l.telefono ? ` o en el teléfono ${l.telefono}` : ""}`;
  const marketing = pixeles ? ["Solo si aceptas las cookies de publicidad: Meta y TikTok."] : [];
  return {
    "aviso-legal": {
      titulo: "Aviso legal",
      secciones: [
        {
          p: [
            "Estos son los datos del titular de esta web, como pide la Ley 34/2002 de Servicios de la Sociedad de la Información (LSSI-CE):",
            `Titular: ${l.titular}. NIF: ${l.nif}. Domicilio: ${l.direccion}. Email: ${l.email}.${l.telefono ? ` Teléfono: ${l.telefono}.` : ""}`,
            ...(l.registro ? [l.registro] : []),
          ],
        },
        {
          h: "Uso de la web",
          p: [
            "Entrar en esta web es gratis. Te comprometes a usarla de forma lícita.",
            `Los textos, las fotografías, los diseños y la marca ${t.nombre} son del titular o los usa con permiso, y no se pueden reproducir sin autorización.`,
          ],
        },
        { h: "Enlaces a otras webs", p: ["Si un enlace te lleva a otra web, su contenido y sus condiciones son responsabilidad de quien la lleva."] },
        { h: "Ley aplicable", p: ["Se aplica la ley española. Si compras como consumidor, puedes acudir a los tribunales de tu domicilio."] },
      ],
    },
    condiciones: {
      titulo: "Condiciones de venta",
      secciones: [
        { h: "Quién vende", p: [`Vende ${l.titular} (NIF ${l.nif}), con domicilio en ${l.direccion}. Puedes escribirnos a ${contacto}.`] },
        {
          h: "Cómo se compra",
          p: [
            "Añades los productos a la cesta, eliges cómo quieres recibirlos y pagas. Antes de pagar puedes revisar y corregir todos los datos. El contrato se cierra al confirmar el pago, y te enviamos la confirmación y la factura por email.",
            "Si un producto apareciera disponible por error, o su precio fuera claramente un error, te avisamos enseguida y te devolvemos todo lo que hayas pagado.",
          ],
        },
        {
          h: "Precios y pago",
          p: [
            `Los precios incluyen el IVA. El coste del envío se ve antes de pagar${t.envios.gratisDesde > 0 ? `, y es gratis desde ${t.envios.gratisDesde} €` : ""}.`,
            "Aceptamos tarjeta, Apple Pay, Google Pay y Bizum a través de una pasarela de pago segura. No guardamos los datos de tu tarjeta.",
          ],
        },
        { h: "Envío", p: [`Lo recibes en ${dias([preparacion[0] + transito[0], preparacion[1] + transito[1]], "laborable")} desde la confirmación del pedido. ${t.envios.textoExclusion}`, "Más detalles en [Envíos y devoluciones](/legal/envios-y-devoluciones)."] },
        {
          h: "Derecho de desistimiento",
          p: [
            `Tienes 14 días naturales desde que recibes el producto para desistir de la compra sin dar explicaciones, como marca la ley.${d.dias > 14 ? ` Nosotros ampliamos ese plazo a ${d.dias} días.` : ""} Si el pedido llega en varios paquetes, cuentan desde el último.`,
            "Para hacerlo, usa [Desistir del contrato aquí](/desistir): está al pie de todas las páginas. También vale cualquier mensaje claro por email dentro del plazo.",
            d.condiciones,
            d.gratis ? "El envío de vuelta lo pagamos nosotros." : "El envío de vuelta lo pagas tú, salvo que el producto llegue dañado, defectuoso o equivocado.",
            "La ley no permite desistir de los productos hechos a tu gusto (por ejemplo, con un grabado), salvo que tengan un defecto.",
            "Este derecho es de los consumidores. No se aplica a las compras de empresas y autónomos para su actividad.",
          ],
        },
        {
          h: "Garantía",
          p: ["Todos los productos tienen la garantía legal de 3 años por falta de conformidad (Real Decreto Legislativo 1/2007). Si algo llega mal o falla, te lo reparamos o lo cambiamos sin coste; si no es posible, te rebajamos el precio o te devolvemos el dinero."],
        },
        {
          h: "Reclamaciones",
          p: [
            `Escríbenos primero a ${contacto} y buscamos una solución. Si las necesitas, tenemos hojas de reclamaciones a tu disposición.`,
            "También puedes acudir a la oficina de consumo de tu municipio, a las juntas arbitrales de consumo o a los tribunales de tu domicilio. Se aplica la ley española.",
          ],
        },
      ],
    },
    privacidad: {
      titulo: "Política de privacidad",
      secciones: [
        { h: "Responsable", p: [`${l.titular}, NIF ${l.nif}, ${l.direccion}. Contacto: ${l.email}.`] },
        {
          h: "Qué datos tratamos y para qué",
          p: [
            "Los datos de tu pedido (nombre, dirección, email, teléfono y, si pides factura, tu NIF) para prepararlo, enviarlo, hacer la factura y atender devoluciones y garantía. La base legal es el contrato de compraventa y, en la factura, una obligación legal.",
            "Guardamos los pedidos mientras dure la garantía, y las facturas los años que exigen las normas fiscales y mercantiles (hasta 6).",
            "Si te creas una cuenta, guardamos tu nombre, tu email y tus direcciones hasta que nos pidas borrarla.",
          ],
        },
        {
          h: "Recordatorio de cesta",
          p: [
            "Si escribes tu email en el pago y no terminas el pedido, te enviamos un único recordatorio con tu cesta. La base legal es nuestro interés legítimo en ayudarte a completar una compra que habías empezado. Puedes oponerte respondiendo a ese email.",
          ],
        },
        {
          h: "Opiniones",
          p: [
            "Unos días después de recibir tu pedido te pedimos una vez tu opinión. Si la escribes, la publicamos con tu nombre y la inicial de tu apellido; tu email no se muestra. Puedes pedirnos que la borremos cuando quieras.",
          ],
        },
        {
          h: "Newsletter",
          p: [
            "Si te apuntas a la newsletter, te mandamos un email para confirmar que la dirección es tuya. Al confirmar te escribimos con novedades y ofertas de la tienda y, si hay código de bienvenida, te lo enviamos. La base legal es tu consentimiento. Cada email lleva un enlace para darte de baja, y también puedes pedirlo respondiendo a cualquiera de nuestros emails. Guardamos tu email mientras sigas suscrito.",
          ],
        },
        ...(t.profesionales
          ? [
              {
                h: "Cuentas profesionales",
                p: [
                  "Si pides una cuenta profesional, usamos los datos de tu negocio (nombre, NIF, teléfono, ciudad y, si la das, tu web o red social) para comprobar tu actividad, aplicarte tus precios y hacerte las facturas. La base legal son las medidas previas al contrato que nos pides y el propio contrato. Los guardamos mientras tengas la cuenta; los de las facturas, el tiempo que marca la ley.",
                ],
              },
            ]
          : []),
        {
          h: "Lista de espera",
          p: [
            "Si nos dejas tu email para que te avisemos de un producto o de una nueva serie, lo usamos solo para eso. La base legal es tu consentimiento, que puedes retirar cuando quieras respondiendo a cualquiera de nuestros emails.",
          ],
        },
        {
          h: "Con quién los compartimos",
          p: [
            "Con quien nos ayuda a servirte, y solo lo necesario: la pasarela de pago (Stripe), la empresa de transporte y su plataforma de etiquetas, el servicio que envía nuestros emails (Resend), el alojamiento de la web (Cloudflare y nuestro servidor) y la gestoría. No vendemos tus datos.",
            ...marketing,
            "Algunos de estos proveedores pueden tratar datos fuera de la Unión Europea, por ejemplo en Estados Unidos. Lo hacen con las garantías que pide la ley: una decisión de adecuación o las cláusulas tipo de la Comisión Europea.",
          ],
        },
        {
          h: "Tus derechos",
          p: [`Puedes pedirnos ver, corregir o borrar tus datos, oponerte a que los usemos, limitar su uso o llevártelos a otro sitio, escribiendo a ${l.email}. Si no te atendemos bien, puedes reclamar ante la Agencia Española de Protección de Datos (aepd.es).`],
        },
      ],
    },
    cookies: {
      titulo: "Política de cookies",
      secciones: pixeles
        ? [
            {
              h: "Cookies técnicas",
              p: ["Guardamos en tu navegador el identificador de tu cesta y tu elección sobre las cookies. Son imprescindibles y no necesitan permiso."],
            },
            {
              h: "Cookies de publicidad (solo si aceptas)",
              p: [
                "Si las aceptas, usamos el píxel de Meta (Facebook e Instagram) y el de TikTok para saber qué anuncios traen visitas y ventas. Estas empresas pueden usar la información según sus propias políticas.",
                "Puedes cambiar tu decisión cuando quieras con el enlace «Configurar cookies» del pie de la página.",
              ],
            },
          ]
        : [
            {
              p: [
                "Esta web solo usa el almacenamiento técnico imprescindible para que funcione la cesta de la compra. No necesita tu consentimiento.",
                "Si en el futuro añadimos cookies de análisis o de publicidad, te pediremos permiso antes de activarlas y podrás rechazarlas.",
              ],
            },
          ],
    },
    "envios-y-devoluciones": {
      titulo: "Envíos y devoluciones",
      secciones: [
        {
          h: "Envíos",
          p: [
            `Preparamos el pedido en ${dias(preparacion, "laborable")} y lo enviamos con seguimiento. Suele llegar en ${dias(transito)} más.`,
            `El coste se ve antes de pagar${t.envios.gratisDesde > 0 ? `, y es gratis desde ${t.envios.gratisDesde} €` : ""}. ${t.envios.textoExclusion}`,
            "Revisa bien la dirección. Si está mal, avísanos cuanto antes: mientras no haya salido la cambiamos sin coste. Si el paquete vuelve porque no se pudo entregar o no se recogió, te escribimos para ver cómo hacértelo llegar.",
          ],
        },
        {
          h: "Si te arrepientes de la compra",
          p: [
            `Tienes ${d.dias} días desde que lo recibes para devolverlo${d.gratis ? " gratis" : ""}, sin explicar el motivo. ${d.condiciones}`,
            "Dínoslo en [Desistir del contrato aquí](/desistir), con tu número de pedido y tu email. No hace falta tener cuenta y te llega un justificante al momento. Después tienes 14 días para enviarnos el paquete.",
            d.gratis ? "El envío de vuelta lo pagamos nosotros." : "El envío de vuelta lo pagas tú, salvo que el producto llegue dañado, defectuoso o equivocado. Guarda el justificante de haberlo enviado.",
            "Los productos personalizados no se pueden devolver, salvo que tengan un defecto.",
          ],
        },
        {
          h: "Tu dinero",
          p: [
            "Te devolvemos lo que pagaste en el mismo medio de pago, como máximo en 14 días desde que nos avisas. Podemos esperar a recibir el paquete o a que nos mandes el justificante de haberlo enviado.",
            "Si devuelves el pedido entero, también te devolvemos lo que pagaste por el envío.",
          ],
        },
        {
          h: "Si llega dañado, defectuoso o equivocado",
          p: [
            `Pídelo desde [Seguir mi pedido](/mi-pedido) o escríbenos a ${l.email}, con una foto si puedes. Lo resolvemos sin ningún coste para ti, también el envío.`,
            "Si el paquete llega golpeado, avísanos lo antes que puedas: nos ayuda a reclamar al transportista. No pierdes ningún derecho si tardas más.",
          ],
        },
        { h: "Si el pedido aún no ha salido", p: ["Cancélalo desde [Seguir mi pedido](/mi-pedido) y te devolvemos todo el importe."] },
        {
          h: "Formulario de desistimiento",
          p: [
            `Es el modelo de la ley. No es obligatorio usarlo: puedes copiarlo y enviarlo a ${l.email}.`,
            `A la atención de ${l.titular}, ${l.direccion}, ${l.email}: por la presente le comunico que desisto de mi contrato de venta del siguiente bien: ____. Pedido el ____ y recibido el ____. Número de pedido: ____. Nombre del consumidor: ____. Domicilio del consumidor: ____. Fecha: ____. Firma (solo si se presenta en papel): ____.`,
          ],
        },
      ],
    },
    garantia: {
      titulo: "Garantía",
      secciones: [
        {
          p: [
            `Todos nuestros ${t.catalogo.plural} tienen ${t.garantia.anios} años de garantía. ${t.garantia.cubre}`,
            t.garantia.noCubre,
            `Si algo falla, escríbenos a ${l.email}. ${t.garantia.reparacion}`,
          ],
        },
      ],
    },
  };
};
