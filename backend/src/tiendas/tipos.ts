/**
 * Definición de una tienda. Cada tienda es un "canal de venta" de Medusa con su
 * propia clave pública, sus productos y su stock, y todas comparten el mismo panel.
 */
export type ProductoTienda = {
  titulo: string
  handle: string
  subtitulo?: string
  descripcion: string
  coleccion?: string
  /** No se vende ni sale en la web: solo se regala (muestras). */
  soloRegalo?: boolean
  /** Rutas de imágenes dentro de backend/demo (o URLs absolutas). */
  imagenes: string[]
  /** Nombre de la opción principal (ej. "Esfera", "Color") y sus variantes: cada una con su foto. */
  opcion: string
  variantes: {
    valor: string
    sku: string
    precio: number // euros con IVA incluido
    stock: number
    /** Posición (desde 0) en `imagenes` de la foto de esta variante. */
    imagen?: number
    /** Color para el círculo de muestra en la web (ej. "#1E3456"). */
    color?: string
  }[]
  /**
   * Segunda opción (ej. "Talla": S, M, L…). Cada variante de arriba se combina con cada valor:
   * Negro / S, Negro / M… El SKU lleva el valor al final (CAM-NEGRO-M) y el stock puede ir por talla.
   */
  opcion2?: { nombre: string; valores: string[]; stock?: Record<string, number> }
  /**
   * Datos extra que la tienda pinta en la ficha. `specs` se muestra como tabla
   * (en este orden); `personalizacion` activa el campo de grabado.
   */
  metadata?: {
    specs?: [string, string][]
    personalizacion?: { etiqueta: string; max: number; precio?: number }
    edicion?: string
    /** Serie numerada: cada unidad vendida recibe su número (001/050...). */
    /** Etiqueta corta en la foto: "Nuevo", "Edición limitada"... */
    etiqueta?: string
    serie?: { total: number; vendidos?: number }
    /** Preguntas frecuentes del producto. Se editan en el panel, en la página del producto. */
    preguntas?: { p: string; r: string }[]
    [k: string]: unknown
  }
}

/** Una gama (colección): Clásico, Buceo, Campo... */
export type GamaTienda = {
  nombre: string
  descripcion: string
  /** Color de fondo suave para sus fotos en la web. */
  fondo: string
}

/** Marca de la tienda para los emails (la web tiene su propia configuración). */
export type MarcaTienda = {
  /** Dirección pública de la web, sin barra final. En local: http://localhost:8000 */
  web: string
  /** Prefijo de idioma/país de la web (como en /es/...). */
  pais?: string
  colores?: { tinta?: string; fondo?: string; superficie?: string; suave?: string }
  /** Frase bajo el logotipo en los emails. */
  lema?: string
}

export type DefinicionTienda = {
  slug: string
  nombre: string
  descripcion?: string
  marca?: MarcaTienda
  /** Vende cosméticos: el panel enseña la «Ficha de cosmético» (ingredientes, modo de uso…) en sus productos. */
  cosmetico?: boolean
  /** Envío estándar propio (si no, usa el general, que es gratis). Que coincida con «envios» en storefront/src/tiendas. */
  envio?: { precio: number; gratisDesde: number }
  /** Días para devolver (por defecto DIAS_DEVOLUCION, 30). El mismo que «devoluciones.dias» en storefront/src/tiendas. */
  devolucionDias?: number
  /** Locales donde recoger el pedido gratis. Luego se cambian en el panel → Pedidos → Recogida en tienda. */
  recogida?: { nombre: string; direccion: string; cp: string; ciudad: string; horario?: string }[]
  /** Descuento por set: 3 productos, 10 %… Luego se cambia en el panel → Crea tu set. */
  sets?: { unidades: number; porcentaje: number }[]
  /** Regalo a partir de un importe, por SKU. Luego se cambia en el panel → Regalo por importe. */
  regalo?: { desde: number; sku: string }
  /** Zona profesional: descuento inicial sobre el precio normal. Luego se cambia en el panel → Profesionales. */
  profesionales?: { descuento: number }
  gamas?: GamaTienda[]
  productos: ProductoTienda[]
}
