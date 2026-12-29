import type { ConfigTienda } from "@tiendas/tipos";

/**
 * Plantillas de las páginas legales. Son orientativas: revísalas con tu gestor
 * o abogado antes de vender. Los datos salen de la configuración de la tienda.
 */
export type PaginaLegal = { titulo: string; secciones: { h?: string; p: string[] }[] };

/** «1 día laborable», «1–2 días laborables». */
const dias = ([a, b]: [number, number], que = "") => `${a === b ? a : `${a}–${b}`} ${b === 1 ? `día${que && ` ${que}`}` : `días${que && ` ${que}s`}`}`;

export const paginasLegales = (t: ConfigTienda): Record<string, PaginaLegal> => {
  const l = t.legal;
  const { preparacion, transito } = t.envios;
  const d = t.devoluciones;
  const pixeles = Boolean(import.meta.env.PUBLIC_META_PIXEL_ID || import.meta.env.PUBLIC_TIKTOK_PIXEL_ID);
  return {
    "aviso-legal": {
      titulo: "Aviso legal",
      secciones: [
        {
          p: [
            `En cumplimiento de la Ley 34/2002 de Servicios de la Sociedad de la Información y de Comercio Electrónico (LSSI-CE), te informamos de los datos del titular de esta web:`,
            `Titular: ${l.titular}. NIF: ${l.nif}. Domicilio: ${l.direccion}. Email: ${l.email}.`,
          ],
        },
        {
          h: "Uso de la web",
          p: [
            `El acceso a esta web es gratuito. Te comprometes a usarla de forma lícita. Los textos, fotografías, diseños y la marca ${t.nombre} son propiedad del titular y no pueden reproducirse sin permiso.`,
          ],
        },
      ],
    },
    condiciones: {
      titulo: "Condiciones de venta",
      secciones: [
        { h: "Quién vende", p: [`Las ventas las realiza ${l.titular} (NIF ${l.nif}), con domicilio en ${l.direccion}.`] },
        {
          h: "Precios y pago",
          p: [
            "Todos los precios incluyen el IVA. El precio final, con los gastos de envío si los hay, se muestra antes de confirmar el pedido.",
            "Aceptamos tarjeta, Apple Pay, Google Pay y Bizum a través de una pasarela de pago segura. No almacenamos los datos de tu tarjeta.",
          ],
        },
        { h: "Envío", p: [`Lo recibes en ${dias([preparacion[0] + transito[0], preparacion[1] + transito[1]], "laborable")} desde la confirmación del pedido. ${t.envios.textoExclusion}`] },
        {
          h: "Derecho de desistimiento",
          p: [
            `Tienes 14 días naturales desde que recibes el producto para desistir de la compra sin dar explicaciones, como marca la ley.${d.dias > 14 ? ` Nosotros ampliamos ese plazo a ${d.dias} días.` : ""}`,
            d.condiciones,
            "No se pueden devolver los productos personalizados a petición tuya (por ejemplo, con un grabado o un texto), salvo que tengan un defecto.",
            `Para devolver un pedido, escríbenos a ${l.email}. Te reembolsaremos en un máximo de 14 días desde que recibamos el producto, por el mismo método de pago.`,
          ],
        },
        { h: "Garantía", p: ["Todos los productos tienen la garantía legal de 3 años por falta de conformidad, según el Real Decreto Legislativo 1/2007."] },
        {
          h: "Resolución de conflictos",
          p: ["Si tienes cualquier problema, escríbenos primero y buscaremos una solución. También puedes acudir a las juntas arbitrales de consumo o a los tribunales de tu domicilio."],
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
            "Los datos de tu pedido (nombre, dirección, email y teléfono) para gestionarlo, enviarlo, emitir la factura y atender la garantía. La base legal es el contrato de compraventa.",
            "Conservamos los datos de facturación el tiempo que exige la normativa fiscal.",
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
          p: ["Con la pasarela de pago, la empresa de transporte y nuestro programa de facturación, solo en lo necesario para cada tarea. No vendemos tus datos."],
        },
        {
          h: "Tus derechos",
          p: [`Puedes acceder, rectificar, suprimir u oponerte al tratamiento escribiendo a ${l.email}. Si no te atendemos bien, puedes reclamar ante la Agencia Española de Protección de Datos (aepd.es).`],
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
        { h: "Envíos", p: [`Preparamos el pedido en ${dias(preparacion, "laborable")} y lo enviamos asegurado y con seguimiento. Suele llegar en ${dias(transito)} más.`, t.envios.textoExclusion] },
        {
          h: "Devoluciones",
          p: [
            `Tienes ${d.dias} días desde que lo recibes para devolverlo${d.gratis ? " gratis" : ". El envío de vuelta corre de tu cuenta, salvo que haya llegado mal"}. ${d.condiciones}`,
            "Los productos personalizados no admiten devolución, salvo defecto.",
            "Pídela desde «Seguir mi pedido» (con el número de pedido y tu email) o desde tu cuenta. Te contestamos con las instrucciones de envío.",
            "Cuando recibimos el producto y comprobamos que está bien, te devolvemos el dinero en el mismo medio de pago, como máximo en 14 días.",
            `Si tu pedido aún no ha salido, puedes cancelarlo desde la misma página. ¿Dudas? Escríbenos a ${l.email}.`,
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
