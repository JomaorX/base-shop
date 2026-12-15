import { spawn } from "node:child_process"
import fs from "node:fs"
import path from "node:path"

/**
 * Puente con copias/copias.mjs (el programa de copias de seguridad). Se lanza como un
 * proceso aparte: así una copia grande no frena la tienda, y el mismo programa sirve
 * desde la línea de órdenes, desde el panel y desde la tarea de cada noche.
 */
export const programaCopias = () => path.resolve(process.cwd(), "copias", "copias.mjs")

export function ejecutarCopias(args: string[], limiteMs = 15 * 60_000): Promise<{ ok: boolean; salida: string }> {
  return new Promise((resolve) => {
    if (!fs.existsSync(programaCopias())) return resolve({ ok: false, salida: `No encuentro ${programaCopias()}` })
    const p = spawn(process.execPath, [programaCopias(), ...args], { cwd: process.cwd(), env: process.env })
    let salida = ""
    p.stdout.on("data", (d) => (salida += d))
    p.stderr.on("data", (d) => (salida += d))
    const reloj = setTimeout(() => p.kill(), limiteMs)
    p.on("close", (codigo) => {
      clearTimeout(reloj)
      resolve({ ok: codigo === 0, salida: salida.trim() })
    })
    p.on("error", (e) => resolve({ ok: false, salida: String(e) }))
  })
}

export async function estadoCopias() {
  const r = await ejecutarCopias(["lista", "--json"], 60_000)
  if (!r.ok) throw new Error(r.salida || "No se pudo leer el estado de las copias")
  return JSON.parse(r.salida.split("\n").filter((l) => l.startsWith("{")).pop() ?? "{}")
}

/** Carpeta de una copia ya guardada, comprobando el nombre (nada de rutas raras). */
export const NOMBRE_COPIA = /^tienda-\d{4}-\d{2}-\d{2}_\d{4,6}\.dump(\.cifrada)?$/
