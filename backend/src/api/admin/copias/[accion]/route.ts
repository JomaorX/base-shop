import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import fs from "node:fs"
import path from "node:path"
import { ejecutarCopias, estadoCopias, NOMBRE_COPIA } from "../../../../lib/copias"

let ocupado = false

/**
 * POST /admin/copias/hacer     hace una copia ahora (y la sube a la nube si está configurada)
 * POST /admin/copias/probar    ensayo: copia, la restaura en una base aparte y compara todo
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const accion = req.params.accion
  if (!["hacer", "probar"].includes(accion)) return res.status(404).json({ message: "Acción desconocida" })
  if (ocupado) return res.status(409).json({ message: "Ya hay una copia en marcha. Espera a que termine." })
  ocupado = true
  try {
    const estado = await estadoCopias()
    const args = accion === "hacer" ? ["hacer", "--podar", ...(estado.nube && estado.cifrado ? ["--subir"] : [])] : ["probar"]
    const r = await ejecutarCopias(args)
    res.status(r.ok ? 200 : 500).json({ ok: r.ok, salida: r.salida, message: r.ok ? undefined : r.salida.split("\n").pop() })
  } finally {
    ocupado = false
  }
}

/** GET /admin/copias/<nombre>: descarga una copia guardada en el servidor. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const nombre = req.params.accion
  if (!NOMBRE_COPIA.test(nombre)) return res.status(400).json({ message: "Nombre de copia no válido" })
  const { carpeta } = await estadoCopias()
  const archivo = path.join(carpeta, nombre)
  if (!fs.existsSync(archivo)) return res.status(404).json({ message: "Esa copia ya no está en el servidor" })
  res.setHeader("Content-Type", "application/octet-stream")
  res.setHeader("Content-Disposition", `attachment; filename="${nombre}"`)
  res.setHeader("Content-Length", String(fs.statSync(archivo).size))
  fs.createReadStream(archivo).pipe(res)
}
