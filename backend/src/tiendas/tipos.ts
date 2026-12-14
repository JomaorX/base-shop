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
  /** Rutas de imágenes dentro de backend/demo (o URLs absolutas). */
  imagenes: string[]
  /** Nombre de la opción (ej. "Esfera") y sus variantes. */
  opcion: string
  variantes: {
    valor: string
    sku: string
    precio: number // euros con IVA incluido
    stock: number
    /** Posición (desde 0) en `imagenes` de la foto de esta variante. */
    imagen?: number
  }[]
  /**
   * Datos extra que la tienda pinta en la ficha. `specs` se muestra como tabla
   * (en este orden); `personalizacion` activa el campo de grabado.
   */
  metadata?: {
    specs?: [string, string][]
    personalizacion?: { etiqueta: string; max: number; precio?: number }
    edicion?: string
    /** Serie numerada: cada unidad vendida recibe su número (001/050...). */
    serie?: { total: number; vendidos?: number }
    [k: string]: unknown
  }
}

export type DefinicionTienda = {
  slug: string
  nombre: string
  descripcion?: string
  productos: ProductoTienda[]
}
