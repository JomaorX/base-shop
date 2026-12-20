/**
 * Etiquetas de envío con Sendcloud (API v3). Desde cada pedido del panel: elegir transportista
 * con su precio, crear la etiqueta (ya pagada en tu cuenta de Sendcloud), descargarla en PDF y,
 * al marcar el pedido como enviado, el seguimiento ya va relleno.
 *
 * Variables (backend/.env):
 *   SENDCLOUD_CLAVE_PUBLICA / SENDCLOUD_CLAVE_SECRETA  Sendcloud → Ajustes → Integraciones → Sendcloud API.
 *   SENDCLOUD_PRUEBA=true   solo «carta sin franqueo» (sendcloud:letter): etiquetas de prueba que no se cobran.
 *   ENVIO_REMITENTE_*       desde dónde sale el paquete (nombre, dirección, CP, ciudad, teléfono, email).
 *   SENDCLOUD_REMITENTE_ID  o, en su lugar, el id de una dirección de remitente guardada en Sendcloud.
 *   PESO_PAQUETE_KG         peso por defecto si los productos no tienen peso (1 kg).
 *   SENDCLOUD_URL           solo para pruebas (servidor falso); por defecto la API real.
 */

const URL_API = () => (process.env.SENDCLOUD_URL || "https://panel.sendcloud.sc/api/v3").replace(/\/$/, "")
export const sendcloudActivo = () => !!(process.env.SENDCLOUD_CLAVE_PUBLICA && process.env.SENDCLOUD_CLAVE_SECRETA)
export const sendcloudPrueba = () => process.env.SENDCLOUD_PRUEBA === "true"
/** Etiqueta de prueba gratuita de Sendcloud. */
export const OPCION_PRUEBA = "sendcloud:letter"

export type OpcionEnvio = {
  codigo: string
  nombre: string
  transportista: { codigo: string; nombre: string }
  contrato?: number
  precio?: number
  plazoHoras?: number
}

export type EtiquetaEnvio = {
  proveedor: "sendcloud"
  envio_id: string
  bulto_id: number
  seguimiento: string
  url_seguimiento: string
  transportista: { codigo: string; nombre: string }
  opcion: string
  precio?: number
  peso_kg: number
  prueba: boolean
  creada_at: string
}

export class ErrorSendcloud extends Error {
  constructor(mensaje: string, public estado = 502) {
    super(mensaje)
  }
}

async function llamar(ruta: string, init: RequestInit & { json?: unknown } = {}) {
  if (!sendcloudActivo()) throw new ErrorSendcloud("Sendcloud no está configurado (faltan SENDCLOUD_CLAVE_PUBLICA y SENDCLOUD_CLAVE_SECRETA).", 400)
  const auth = Buffer.from(`${process.env.SENDCLOUD_CLAVE_PUBLICA}:${process.env.SENDCLOUD_CLAVE_SECRETA}`).toString("base64")
  const r = await fetch(`${URL_API()}${ruta}`, {
    ...init,
    headers: {
      Authorization: `Basic ${auth}`,
      Accept: "application/json",
      ...(init.json !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(init.headers ?? {}),
    },
    body: init.json !== undefined ? JSON.stringify(init.json) : init.body,
    signal: AbortSignal.timeout(30_000),
  }).catch((e) => {
    throw new ErrorSendcloud(`No se pudo conectar con Sendcloud: ${e.message}`)
  })
  return r
}

/** Mensaje legible de un error de la API de Sendcloud. */
async function errorDe(r: Response, que: string) {
  let detalle = ""
  try {
    const d: any = await r.json()
    const errores = d?.errors ?? d?.data?.errors ?? []
    detalle = errores.map((e: any) => e.detail || e.message || e.title || e.code).filter(Boolean).join(" · ") || d?.message || ""
  } catch {}
  if (r.status === 401 || r.status === 403) return new ErrorSendcloud(`Sendcloud no acepta las claves (${r.status}). Revisa SENDCLOUD_CLAVE_PUBLICA y SENDCLOUD_CLAVE_SECRETA.`, 400)
  return new ErrorSendcloud(`${que}: ${detalle || `error ${r.status}`}`, r.status >= 500 ? 502 : 400)
}

/** Dirección de salida del paquete. */
export function remitente() {
  if (process.env.SENDCLOUD_REMITENTE_ID) return { sender_address_id: Number(process.env.SENDCLOUD_REMITENTE_ID) }
  const e = process.env
  const dir = {
    name: e.ENVIO_REMITENTE_NOMBRE || e.FACTURA_TITULAR || "",
    address_line_1: e.ENVIO_REMITENTE_DIRECCION || "",
    postal_code: e.ENVIO_REMITENTE_CP || "",
    city: e.ENVIO_REMITENTE_CIUDAD || "",
    country_code: "ES",
    ...(e.ENVIO_REMITENTE_TELEFONO ? { phone_number: e.ENVIO_REMITENTE_TELEFONO } : {}),
    ...(e.ENVIO_REMITENTE_EMAIL || e.FACTURA_EMAIL ? { email: e.ENVIO_REMITENTE_EMAIL || e.FACTURA_EMAIL } : {}),
  }
  const faltan = [
    ["ENVIO_REMITENTE_NOMBRE", dir.name],
    ["ENVIO_REMITENTE_DIRECCION", dir.address_line_1],
    ["ENVIO_REMITENTE_CP", dir.postal_code],
    ["ENVIO_REMITENTE_CIUDAD", dir.city],
  ].filter(([, v]) => !v).map(([k]) => k)
  if (faltan.length) throw new ErrorSendcloud(`Falta la dirección desde la que envías: ${faltan.join(", ")} (o SENDCLOUD_REMITENTE_ID).`, 400)
  return dir
}

export type Destino = { pais: string; cp?: string; ciudad?: string; direccion?: string }

const peso = (kg: number) => ({ value: (Math.round(kg * 1000) / 1000).toFixed(3), unit: "kg" })

/** Transportistas posibles para un paquete, con su precio, de más barato a más caro. */
export async function opcionesEnvio(destino: Destino, pesoKg: number): Promise<OpcionEnvio[]> {
  const origen = remitente() as any
  const r = await llamar("/shipping-options", {
    method: "POST",
    json: {
      from_address: { country_code: "ES", ...(origen.postal_code ? { postal_code: origen.postal_code } : {}) },
      to_address: { country_code: destino.pais.toUpperCase(), ...(destino.cp ? { postal_code: destino.cp } : {}) },
      parcels: [{ weight: peso(pesoKg) }],
      ...(sendcloudPrueba() ? { shipping_option_code: OPCION_PRUEBA } : { functionalities: { b2c: true } }),
      calculate_quotes: true,
    },
  })
  if (!r.ok) throw await errorDe(r, "No se pudieron consultar los transportistas")
  const { data } = (await r.json()) as any
  const opciones: OpcionEnvio[] = (data ?? []).map((o: any) => {
    const total = o.quotes?.[0]?.price?.total?.value
    return {
      codigo: o.code,
      nombre: o.name,
      transportista: { codigo: o.carrier?.code ?? "", nombre: o.carrier?.name ?? o.carrier?.code ?? "" },
      contrato: o.contract?.id,
      precio: total !== undefined && total !== null ? Number(total) : undefined,
      plazoHoras: o.quotes?.[0]?.lead_time ?? undefined,
    }
  })
  return opciones.sort((a, b) => (a.precio ?? Infinity) - (b.precio ?? Infinity))
}

export type DatosPedido = {
  numero: string
  total: number
  moneda: string
  email?: string
  direccion: {
    nombre: string
    empresa?: string
    linea1: string
    linea2?: string
    cp: string
    ciudad: string
    provincia?: string
    pais: string
    telefono?: string
  }
}

/** Crea la etiqueta (queda anunciada al transportista y cobrada en tu cuenta de Sendcloud). */
export async function crearEtiqueta(pedido: DatosPedido, opcion: { codigo: string; contrato?: number; precio?: number }, pesoKg: number): Promise<EtiquetaEnvio> {
  const d = pedido.direccion
  const r = await llamar("/shipments/announce", {
    method: "POST",
    json: {
      label_details: { mime_type: "application/pdf", dpi: 72 },
      from_address: remitente(),
      to_address: {
        name: d.nombre,
        ...(d.empresa ? { company_name: d.empresa } : {}),
        address_line_1: d.linea1,
        ...(d.linea2 ? { address_line_2: d.linea2 } : {}),
        postal_code: d.cp,
        city: d.ciudad,
        country_code: d.pais.toUpperCase(),
        ...(d.telefono ? { phone_number: d.telefono } : {}),
        ...(pedido.email ? { email: pedido.email } : {}),
      },
      ship_with: {
        type: "shipping_option_code",
        properties: { shipping_option_code: opcion.codigo, ...(opcion.contrato ? { contract_id: opcion.contrato } : {}) },
      },
      order_number: pedido.numero,
      total_order_price: { value: pedido.total.toFixed(2), currency: pedido.moneda.toUpperCase() },
      parcels: [{ weight: peso(pesoKg) }],
    },
  })
  if (!r.ok) throw await errorDe(r, "Sendcloud no creó la etiqueta")
  const { data } = (await r.json()) as any
  const errores = (data?.errors ?? []).map((e: any) => e.detail || e.message || e.code).filter(Boolean)
  const bulto = data?.parcels?.[0]
  if (!bulto?.id) throw new ErrorSendcloud(`Sendcloud no creó la etiqueta${errores.length ? `: ${errores.join(" · ")}` : ""}`)
  return {
    proveedor: "sendcloud",
    envio_id: String(data.id),
    bulto_id: Number(bulto.id),
    seguimiento: bulto.tracking_number ?? "",
    url_seguimiento: bulto.tracking_url ?? "",
    transportista: { codigo: data.carrier?.code ?? "", nombre: data.carrier?.name ?? data.carrier?.code ?? "" },
    opcion: opcion.codigo,
    precio: opcion.precio,
    peso_kg: pesoKg,
    prueba: opcion.codigo === OPCION_PRUEBA,
    creada_at: new Date().toISOString(),
  }
}

/** PDF de la etiqueta (A6, para impresora de etiquetas o para recortar). */
export async function pdfEtiqueta(bultoId: number): Promise<Buffer> {
  const r = await llamar(`/parcels/${bultoId}/documents/label`, { headers: { Accept: "application/pdf" } })
  if (!r.ok) throw await errorDe(r, "No se pudo descargar la etiqueta")
  return Buffer.from(await r.arrayBuffer())
}

/** Anula la etiqueta: Sendcloud no la cobra si se anula antes de que el transportista la recoja. */
export async function anularEtiqueta(envioId: string): Promise<"anulada" | "en_cola"> {
  const r = await llamar(`/shipments/${encodeURIComponent(envioId)}/cancel`, { method: "POST" })
  if (r.status === 404) return "anulada"
  if (!r.ok) throw await errorDe(r, "Sendcloud no deja anular la etiqueta")
  const { data } = (await r.json().catch(() => ({}))) as any
  return data?.status === "queued" ? "en_cola" : "anulada"
}
