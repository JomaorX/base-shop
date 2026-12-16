#!/usr/bin/env node
/**
 * Copias de seguridad de la base de datos de la tienda (pedidos, clientes, facturas…).
 *
 *   node copias/copias.mjs hacer [--subir] [--podar]   hace una copia (y la sube a R2 / la poda)
 *   node copias/copias.mjs lista                       copias guardadas (aquí y en la nube)
 *   node copias/copias.mjs restaurar <copia> [--en <base>] [--reemplazar]
 *   node copias/copias.mjs probar                      copia + restaura en una base aparte + compara
 *
 * Desde la raíz del proyecto: npm run copia · npm run copia:lista · npm run copia:restaurar -- <copia> · npm run copia:probar
 *
 * Variables (en backend/.env o en el servidor):
 *   DATABASE_URL            la base de datos (la misma que usa la tienda)
 *   COPIAS_DIR              carpeta de las copias (por defecto, "copias" en la raíz del proyecto)
 *   COPIAS_CLAVE            contraseña para cifrarlas (AES-256). Obligatoria para subirlas a la nube.
 *   COPIAS_S3_BUCKET        bucket de R2/S3 para guardar una copia fuera del servidor. Usa S3_ENDPOINT,
 *                           S3_REGION, S3_ACCESS_KEY_ID y S3_SECRET_ACCESS_KEY (o COPIAS_S3_* si son otras).
 *   COPIAS_GUARDAR_DIAS     cuántas copias recientes guardar (14)
 *   COPIAS_GUARDAR_MESES    y además una por mes durante cuántos meses (12)
 *   COPIAS_DOCKER           contenedor de PostgreSQL si pg_dump no está instalado (en local: tienda-postgres)
 *
 * No necesita que la tienda esté arrancada: solo la base de datos.
 */
import { spawn, spawnSync } from "node:child_process"
import { createCipheriv, createDecipheriv, createHash, randomBytes, scryptSync } from "node:crypto"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { pipeline } from "node:stream/promises"
import { fileURLToPath } from "node:url"
import pg from "pg"

const aqui = path.dirname(fileURLToPath(import.meta.url))
const backend = path.resolve(aqui, "..")

// ---------------------------------------------------------------- configuración

/** Lee backend/.env sin pisar lo que ya venga del sistema. */
function cargarEnv() {
  const archivo = path.join(backend, ".env")
  if (!fs.existsSync(archivo)) return
  for (const linea of fs.readFileSync(archivo, "utf8").split(/\r?\n/)) {
    const m = linea.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "")
  }
}
cargarEnv()

const env = process.env
const PREFIJO = "tienda-"
const MAGIA = Buffer.from("TIENDA-COPIA-1\n")
const directorio = () => {
  if (env.COPIAS_DIR) return path.resolve(env.COPIAS_DIR)
  // En el proyecto: <raíz>/copias. En el servidor (Docker) no hay raíz: /app/copias-datos.
  const raiz = path.resolve(backend, "..")
  return fs.existsSync(path.join(raiz, "storefront")) ? path.join(raiz, "copias") : path.join(backend, "copias-datos")
}

class Fallo extends Error {}
const log = (...a) => console.log(...a)

function urlBase(nombreBase) {
  if (!env.DATABASE_URL) throw new Fallo("Falta DATABASE_URL (en backend/.env o en el servidor).")
  const u = new URL(env.DATABASE_URL)
  if (nombreBase) u.pathname = `/${nombreBase}`
  return u
}
const nombreDe = (u) => decodeURIComponent(u.pathname.replace(/^\//, "")) || "postgres"
const conectar = async (nombreBase) => {
  const c = new pg.Client({ connectionString: urlBase(nombreBase).toString() })
  await c.connect()
  return c
}

// ---------------------------------------------------------------- pg_dump / pg_restore

const existe = (cmd) => spawnSync(cmd, ["--version"], { stdio: "ignore", shell: process.platform === "win32" }).status === 0

/**
 * Cómo llamar a pg_dump y pg_restore: instalados en el ordenador, o dentro del contenedor
 * de PostgreSQL (así en Windows no hace falta instalar nada: basta Docker Desktop).
 */
function herramientas() {
  const u = urlBase()
  const local = ["localhost", "127.0.0.1", "::1", "[::1]"].includes(u.hostname)
  const enMarcha = (nombre) => {
    const r = spawnSync("docker", ["inspect", "-f", "{{.State.Running}}", nombre], { encoding: "utf8" })
    return r.status === 0 && r.stdout.trim() === "true"
  }
  // En tu ordenador, la base de datos va en Docker (tienda-postgres): usamos su pg_dump, que es de
  // la misma versión que la base, aunque tengas otro PostgreSQL instalado.
  const contenedor = env.COPIAS_DOCKER || (local && enMarcha("tienda-postgres") ? "tienda-postgres" : "")
  if (contenedor) {
    if (!enMarcha(contenedor)) throw new Fallo(`El contenedor "${contenedor}" no está en marcha. Abre Docker Desktop (o arranca la tienda) y repite.`)
    const usuario = decodeURIComponent(u.username || "postgres")
    return {
      donde: `contenedor ${contenedor}`,
      volcar: (base, foto) => ["docker", ["exec", "-i", contenedor, "pg_dump", "-U", usuario, "-d", base, "-Fc", "--no-owner", "--no-privileges", ...(foto ? [`--snapshot=${foto}`] : [])]],
      restaurar: (base) => ["docker", ["exec", "-i", contenedor, "pg_restore", "-U", usuario, "-d", base, "--no-owner", "--no-privileges"]],
    }
  }
  if (!existe("pg_dump"))
    throw new Fallo(
      local
        ? "No encuentro la base de datos en Docker. Abre Docker Desktop, arranca la tienda (arrancar.bat) y repite."
        : "No encuentro pg_dump. En el servidor instala el cliente de PostgreSQL (en Alpine: apk add postgresql16-client)."
    )
  return {
    donde: "pg_dump instalado",
    volcar: (base, foto) => ["pg_dump", [`--dbname=${urlBase(base)}`, "-Fc", "--no-owner", "--no-privileges", ...(foto ? [`--snapshot=${foto}`] : [])]],
    restaurar: (base) => ["pg_restore", [`--dbname=${urlBase(base)}`, "--no-owner", "--no-privileges"]],
  }
}

/** Ejecuta un comando enchufando su entrada o su salida a un archivo. */
function ejecutar([cmd, args], { entrada, salida } = {}) {
  return new Promise((ok, mal) => {
    const p = spawn(cmd, args, { stdio: [entrada ? "pipe" : "ignore", salida ? "pipe" : "ignore", "pipe"] })
    let errores = ""
    p.stderr.on("data", (d) => (errores += d))
    const tuberias = []
    if (entrada) tuberias.push(pipeline(fs.createReadStream(entrada), p.stdin))
    if (salida) tuberias.push(pipeline(p.stdout, fs.createWriteStream(salida)))
    p.on("error", mal)
    p.on("close", async (codigo) => {
      // Si el programa falla, lo que importa es su error (no que dejara de leer lo que le mandábamos).
      const fallo = await Promise.all(tuberias).then(() => null, (e) => e)
      if (codigo === 0 && fallo) return mal(fallo)
      if (codigo === 0) return ok()
      const e = new Fallo(`${path.basename(cmd)} ha fallado (código ${codigo}):\n${errores.trim().slice(-1500)}`)
      e.errores = errores
      mal(e)
    })
  })
}

// ---------------------------------------------------------------- cifrado (AES-256-GCM)

async function cifrar(origen, destino, clave) {
  const sal = randomBytes(16)
  const iv = randomBytes(12)
  const c = createCipheriv("aes-256-gcm", scryptSync(clave, sal, 32), iv)
  const out = fs.createWriteStream(destino)
  out.write(Buffer.concat([MAGIA, sal, iv]))
  await pipeline(fs.createReadStream(origen), c, out, { end: false })
  await new Promise((ok, mal) => out.end(c.getAuthTag(), (e) => (e ? mal(e) : ok())))
}

async function descifrar(origen, destino, clave) {
  const tam = fs.statSync(origen).size
  const cab = Buffer.alloc(MAGIA.length + 28)
  const fd = fs.openSync(origen, "r")
  fs.readSync(fd, cab, 0, cab.length, 0)
  const etiqueta = Buffer.alloc(16)
  fs.readSync(fd, etiqueta, 0, 16, tam - 16)
  fs.closeSync(fd)
  if (!cab.subarray(0, MAGIA.length).equals(MAGIA)) throw new Fallo("Este archivo no es una copia cifrada de la tienda.")
  const sal = cab.subarray(MAGIA.length, MAGIA.length + 16)
  const iv = cab.subarray(MAGIA.length + 16)
  const d = createDecipheriv("aes-256-gcm", scryptSync(clave, sal, 32), iv)
  d.setAuthTag(etiqueta)
  try {
    await pipeline(fs.createReadStream(origen, { start: cab.length, end: tam - 17 }), d, fs.createWriteStream(destino))
  } catch {
    fs.rmSync(destino, { force: true })
    throw new Fallo("No se puede descifrar: la contraseña (COPIAS_CLAVE) no es la de esta copia, o el archivo está dañado.")
  }
}

const sha256 = async (archivo) => {
  const h = createHash("sha256")
  await pipeline(fs.createReadStream(archivo), h)
  return h.digest("hex")
}

// ---------------------------------------------------------------- lo que se comprueba

/** Filas de cada tabla. Sirve para comprobar que una copia restaurada está entera. */
async function contarFilas(cliente) {
  const { rows } = await cliente.query(
    `select table_name from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE' order by 1`
  )
  const filas = {}
  for (const { table_name } of rows) {
    const r = await cliente.query(`select count(*)::int as n from "${table_name.replace(/"/g, '""')}"`)
    filas[table_name] = r.rows[0].n
  }
  return filas
}

/**
 * Comprueba las facturas: numeración sin huecos en cada serie y año, y la huella
 * encadenada (cada factura lleva la huella de la anterior; si alguien tocara una, no cuadraría).
 */
export async function comprobarFacturas(cliente) {
  const existe = await cliente.query(`select to_regclass('public.factura') as t`)
  if (!existe.rows[0].t) return { facturas: 0, problemas: [] }
  const { rows } = await cliente.query(
    `select numero, serie, anio, secuencia, emitida_at, emisor, importes, huella, huella_anterior
     from factura where deleted_at is null order by emitida_at, secuencia`
  )
  const problemas = []
  const siguiente = new Map()
  let previa = null
  for (const f of rows) {
    const clave = `${f.serie}${f.anio}`
    const esperada = (siguiente.get(clave) ?? 0) + 1
    if (f.secuencia !== esperada) problemas.push(`${f.numero}: se esperaba el número ${esperada} de la serie ${clave}`)
    siguiente.set(clave, f.secuencia)
    const huella = createHash("sha256")
      .update([previa?.huella ?? "", f.numero, new Date(f.emitida_at).toISOString(), f.emisor?.nif ?? "", Number(f.importes.total).toFixed(2)].join("|"))
      .digest("hex")
    if ((f.huella_anterior ?? null) !== (previa?.huella ?? null)) problemas.push(`${f.numero}: no enlaza con la factura anterior`)
    if (huella !== f.huella) problemas.push(`${f.numero}: la huella no cuadra (¿se ha modificado?)`)
    previa = f
  }
  return { facturas: rows.length, ultima: rows.at(-1)?.numero ?? null, problemas }
}

// ---------------------------------------------------------------- nube (R2 / S3)

const nube = () => {
  const bucket = env.COPIAS_S3_BUCKET
  if (!bucket) return null
  return {
    bucket,
    prefijo: (env.COPIAS_S3_PREFIJO ?? "copias/").replace(/^\/+/, ""),
    opciones: {
      region: env.COPIAS_S3_REGION || env.S3_REGION || "auto",
      endpoint: env.COPIAS_S3_ENDPOINT || env.S3_ENDPOINT || undefined,
      forcePathStyle: true,
      credentials: {
        accessKeyId: env.COPIAS_S3_ACCESS_KEY_ID || env.S3_ACCESS_KEY_ID,
        secretAccessKey: env.COPIAS_S3_SECRET_ACCESS_KEY || env.S3_SECRET_ACCESS_KEY,
      },
    },
  }
}
const s3 = async () => {
  const n = nube()
  if (!n) throw new Fallo("Falta COPIAS_S3_BUCKET para guardar copias en la nube.")
  const sdk = await import("@aws-sdk/client-s3")
  return { ...n, sdk, cliente: new sdk.S3Client(n.opciones) }
}

async function subir(archivos) {
  const { sdk, cliente, bucket, prefijo } = await s3()
  for (const a of archivos) {
    await cliente.send(
      new sdk.PutObjectCommand({ Bucket: bucket, Key: prefijo + path.basename(a), Body: fs.createReadStream(a), ContentLength: fs.statSync(a).size })
    )
    log(`  ↑ subida a ${bucket}/${prefijo}${path.basename(a)}`)
  }
}

async function listaNube() {
  const { sdk, cliente, bucket, prefijo } = await s3()
  const nombres = []
  let token
  do {
    const r = await cliente.send(new sdk.ListObjectsV2Command({ Bucket: bucket, Prefix: prefijo, ContinuationToken: token }))
    for (const o of r.Contents ?? []) nombres.push({ nombre: o.Key.slice(prefijo.length), bytes: o.Size })
    token = r.IsTruncated ? r.NextContinuationToken : undefined
  } while (token)
  return nombres.filter((x) => x.nombre.startsWith(PREFIJO))
}

async function bajar(nombre, destino) {
  const { sdk, cliente, bucket, prefijo } = await s3()
  const r = await cliente.send(new sdk.GetObjectCommand({ Bucket: bucket, Key: prefijo + nombre }))
  await pipeline(r.Body, fs.createWriteStream(destino))
}

async function borrarNube(nombres) {
  const { sdk, cliente, bucket, prefijo } = await s3()
  for (const n of nombres) await cliente.send(new sdk.DeleteObjectCommand({ Bucket: bucket, Key: prefijo + n }))
}

// ---------------------------------------------------------------- qué copias se guardan

const fechaDe = (nombre) => {
  const m = nombre.match(/^tienda-(\d{4})-(\d{2})-(\d{2})_(\d{2})(\d{2})(\d{2})?/)
  return m ? new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] ?? 0)) : null
}
const esCopia = (n) => n.startsWith(PREFIJO) && (n.endsWith(".dump") || n.endsWith(".cifrada"))

/**
 * Se quedan las N más recientes y, además, la última de cada mes durante M meses.
 * Devuelve los nombres que sobran (junto con su .json).
 */
export function sobrantes(nombres, dias = Number(env.COPIAS_GUARDAR_DIAS || 14), meses = Number(env.COPIAS_GUARDAR_MESES || 12)) {
  const copias = nombres.filter(esCopia).filter((n) => fechaDe(n)).sort((a, b) => fechaDe(b) - fechaDe(a))
  const quedan = new Set(copias.slice(0, dias))
  const vistos = new Set()
  for (const c of copias) {
    const mes = c.slice(PREFIJO.length, PREFIJO.length + 7)
    if (vistos.has(mes)) continue
    vistos.add(mes)
    if (vistos.size <= meses) quedan.add(c)
  }
  const fuera = copias.filter((c) => !quedan.has(c))
  return fuera.flatMap((c) => [c, `${c}.json`]).filter((n) => nombres.includes(n))
}

// ---------------------------------------------------------------- órdenes

const sello = () => {
  const d = new Date()
  const p = (n) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`
}
const tamano = (b) => (b > 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`)

/** Hace una copia. Devuelve las rutas de la copia y de su ficha (.json). */
export async function hacer({ subirla = false, podar = false } = {}) {
  const dir = directorio()
  fs.mkdirSync(dir, { recursive: true })
  const base = nombreDe(urlBase())
  const h = herramientas()
  const nombre = `${PREFIJO}${sello()}`
  const volcado = path.join(dir, `${nombre}.dump`)
  const parcial = `${volcado}.parcial`

  // Lo que hay en la base se cuenta y se copia en la misma "foto" (snapshot): aunque la tienda
  // siga vendiendo mientras tanto, la ficha describe exactamente lo que lleva la copia.
  const cliente = await conectar()
  let filas, facturas
  try {
    await cliente.query("begin isolation level repeatable read read only")
    const foto = (await cliente.query("select pg_export_snapshot() as s")).rows[0].s
    filas = await contarFilas(cliente)
    facturas = await comprobarFacturas(cliente)
    await ejecutar(h.volcar(base, foto), { salida: parcial })
    await cliente.query("commit")
  } catch (e) {
    fs.rmSync(parcial, { force: true })
    throw e
  } finally {
    await cliente.end()
  }
  const clave = env.COPIAS_CLAVE
  let final = volcado
  if (clave) {
    final = path.join(dir, `${nombre}.dump.cifrada`)
    await cifrar(parcial, final, clave)
    fs.rmSync(parcial)
  } else fs.renameSync(parcial, volcado)

  const ficha = {
    copia: path.basename(final),
    fecha: new Date().toISOString(),
    base,
    cifrada: Boolean(clave),
    bytes: fs.statSync(final).size,
    sha256: await sha256(final),
    facturas: { total: facturas.facturas, ultima: facturas.ultima ?? null },
    filas,
  }
  const rutaFicha = `${final}.json`
  fs.writeFileSync(rutaFicha, JSON.stringify(ficha, null, 2))
  log(`✓ Copia hecha: ${final} (${tamano(ficha.bytes)}${clave ? ", cifrada" : ""}) · ${h.donde}`)
  if (facturas.problemas.length) log(`  ⚠ Ojo, las facturas tienen problemas:\n    ${facturas.problemas.join("\n    ")}`)

  if (subirla) {
    if (!nube()) log("  (No se sube: falta COPIAS_S3_BUCKET)")
    else if (!clave) throw new Fallo("Para subir copias a la nube hay que cifrarlas: pon COPIAS_CLAVE.")
    else await subir([final, rutaFicha])
  }
  if (podar) await podarCopias({ tambienNube: subirla && Boolean(nube()) })
  return { copia: final, ficha: rutaFicha, datos: ficha }
}

export async function podarCopias({ tambienNube = false } = {}) {
  const dir = directorio()
  const locales = fs.existsSync(dir) ? fs.readdirSync(dir) : []
  const fuera = sobrantes(locales)
  for (const n of fuera) fs.rmSync(path.join(dir, n), { force: true })
  if (fuera.length) log(`  Borradas ${fuera.filter(esCopia).length} copias antiguas de ${dir}`)
  if (tambienNube) {
    const remotas = (await listaNube()).map((x) => x.nombre)
    const sobran = sobrantes(remotas)
    if (sobran.length) {
      await borrarNube(sobran)
      log(`  Borradas ${sobran.filter(esCopia).length} copias antiguas de la nube`)
    }
  }
}

/** Estado de las copias en JSON (para el panel). */
async function estadoJson() {
  const dir = directorio()
  const locales = (fs.existsSync(dir) ? fs.readdirSync(dir) : []).filter(esCopia).sort().reverse()
  const leerFicha = (n) => {
    try {
      return JSON.parse(fs.readFileSync(path.join(dir, `${n}.json`), "utf8"))
    } catch {
      return null
    }
  }
  let remotas = null
  let errorNube = null
  if (nube()) {
    try {
      remotas = (await listaNube()).filter((x) => esCopia(x.nombre)).sort((a, b) => (a.nombre < b.nombre ? 1 : -1))
    } catch (e) {
      errorNube = String(e?.message ?? e)
    }
  }
  return {
    carpeta: dir,
    cifrado: Boolean(env.COPIAS_CLAVE),
    nube: nube() ? env.COPIAS_S3_BUCKET : null,
    error_nube: errorNube,
    diarias: env.COPIAS_DIARIAS === "true",
    guardar: { dias: Number(env.COPIAS_GUARDAR_DIAS || 14), meses: Number(env.COPIAS_GUARDAR_MESES || 12) },
    locales: locales.map((n) => {
      const f = leerFicha(n)
      return { nombre: n, bytes: fs.statSync(path.join(dir, n)).size, fecha: f?.fecha ?? fechaDe(n)?.toISOString() ?? null, cifrada: n.endsWith(".cifrada"), facturas: f?.facturas?.total ?? null }
    }),
    en_nube: remotas,
  }
}

async function lista() {
  if (process.argv.includes("--json")) return console.log(JSON.stringify(await estadoJson()))
  const dir = directorio()
  const locales = (fs.existsSync(dir) ? fs.readdirSync(dir) : []).filter(esCopia).sort().reverse()
  log(`En ${dir}:`)
  if (!locales.length) log("  (ninguna)")
  for (const n of locales) log(`  ${n}  ${tamano(fs.statSync(path.join(dir, n)).size)}`)
  if (nube()) {
    const r = (await listaNube()).filter((x) => esCopia(x.nombre)).sort((a, b) => (a.nombre < b.nombre ? 1 : -1))
    log(`\nEn la nube (${env.COPIAS_S3_BUCKET}):`)
    if (!r.length) log("  (ninguna)")
    for (const x of r) log(`  ${x.nombre}  ${tamano(x.bytes)}`)
  }
}

/** Busca una copia: ruta, nombre en la carpeta de copias, "ultima", o en la nube. */
async function localizar(cual) {
  const dir = directorio()
  if (!cual || cual === "ultima") {
    const locales = (fs.existsSync(dir) ? fs.readdirSync(dir) : []).filter(esCopia).sort().reverse()
    if (locales.length) return path.join(dir, locales[0])
    if (nube()) {
      const remotas = (await listaNube()).map((x) => x.nombre).filter(esCopia).sort().reverse()
      if (remotas.length) cual = remotas[0]
    }
    if (!cual || cual === "ultima") throw new Fallo("No hay ninguna copia guardada.")
  }
  for (const r of [cual, path.join(dir, cual)]) if (fs.existsSync(r)) return path.resolve(r)
  if (nube()) {
    fs.mkdirSync(dir, { recursive: true })
    const destino = path.join(dir, path.basename(cual))
    log(`Bajando ${cual} de la nube…`)
    await bajar(path.basename(cual), destino)
    try {
      await bajar(`${path.basename(cual)}.json`, `${destino}.json`)
    } catch {}
    return destino
  }
  throw new Fallo(`No encuentro la copia "${cual}".`)
}

async function crearBase(nombre) {
  const c = await conectar("postgres")
  try {
    await c.query(`drop database if exists "${nombre}" with (force)`)
    await c.query(`create database "${nombre}"`)
  } finally {
    await c.end()
  }
}
async function borrarBase(nombre) {
  const c = await conectar("postgres")
  try {
    await c.query(`drop database if exists "${nombre}" with (force)`)
  } finally {
    await c.end()
  }
}

/**
 * Restaura una copia. Por defecto, en una base aparte (tienda_restaurada): no toca la buena.
 * Con --reemplazar, antes hace una copia de lo que hay y luego pone la copia en su lugar.
 */
export async function restaurar(cual, { en, reemplazar = false } = {}) {
  const archivo = await localizar(cual)
  const fichaRuta = `${archivo}.json`
  const ficha = fs.existsSync(fichaRuta) ? JSON.parse(fs.readFileSync(fichaRuta, "utf8")) : null
  if (ficha?.sha256 && ficha.sha256 !== (await sha256(archivo))) throw new Fallo("La copia está dañada: no coincide con su huella (sha256).")

  let volcado = archivo
  let temporal = null
  if (archivo.endsWith(".cifrada")) {
    if (!env.COPIAS_CLAVE) throw new Fallo("Esta copia está cifrada: pon su contraseña en COPIAS_CLAVE.")
    temporal = path.join(os.tmpdir(), `${path.basename(archivo)}-${process.pid}.dump`)
    await descifrar(archivo, temporal, env.COPIAS_CLAVE)
    volcado = temporal
  }

  const principal = nombreDe(urlBase())
  const destino = reemplazar ? principal : en || `${principal}_restaurada`
  if (!reemplazar && destino === principal) throw new Fallo("Para restaurar encima de la base de la tienda usa --reemplazar.")
  try {
    if (reemplazar) {
      log("Antes de reemplazar, copia de seguridad de lo que hay ahora:")
      await hacer()
    }
    await crearBase(destino)
    try {
      await ejecutar(herramientas().restaurar(destino), { entrada: volcado })
    } catch (e) {
      // Un pg_restore más nuevo que la base de datos manda ajustes que esta no conoce
      // (p. ej. "transaction_timeout" de PostgreSQL 17 contra una 16). No afectan a los datos:
      // se ignoran, y la comparación de abajo comprueba que no falta nada.
      const graves = String(e?.errores ?? "")
        .split("\n")
        .filter((l) => /error:/i.test(l) && !/unrecognized configuration parameter|errors ignored on restore/i.test(l))
      if (!e?.errores || graves.length) throw e
      log("  (pg_restore avisó de ajustes que esta versión de PostgreSQL no conoce: no afectan a los datos)")
    }
  } finally {
    if (temporal) fs.rmSync(temporal, { force: true })
  }

  const cliente = await conectar(destino)
  const [filas, facturas] = await Promise.all([contarFilas(cliente), comprobarFacturas(cliente)])
  await cliente.end()
  const diferencias = ficha
    ? Object.keys({ ...ficha.filas, ...filas }).filter((t) => (ficha.filas[t] ?? -1) !== (filas[t] ?? -1)).map((t) => `${t}: ${ficha.filas[t] ?? "no estaba"} → ${filas[t] ?? "falta"}`)
    : []
  log(`✓ Restaurada en la base "${destino}": ${Object.keys(filas).length} tablas, ${facturas.facturas} facturas${facturas.ultima ? ` (última ${facturas.ultima})` : ""}.`)
  if (!ficha) log("  (Sin ficha .json: no se ha podido comparar tabla a tabla)")
  return { base: destino, filas, facturas, diferencias }
}

/** Ensayo completo: copia → restaura aparte → compara tabla a tabla y facturas → borra la prueba. */
async function probar() {
  const { copia, ficha } = await hacer()
  const base = `${nombreDe(urlBase())}_prueba_copia`
  try {
    const r = await restaurar(copia, { en: base })
    const problemas = [...r.diferencias.map((d) => `Filas distintas en ${d}`), ...r.facturas.problemas]
    if (problemas.length) throw new Fallo(`La copia restaurada NO cuadra:\n  ${problemas.join("\n  ")}`)
    log(`✓ Prueba superada: la copia se restaura entera (${Object.keys(r.filas).length} tablas iguales) y las facturas están bien encadenadas.`)
  } finally {
    await borrarBase(base)
    // La copia de prueba no se guarda: no queremos llenar la carpeta de ensayos.
    if (!process.argv.includes("--guardar")) for (const f of [copia, ficha]) fs.rmSync(f, { force: true })
  }
}

// ---------------------------------------------------------------- línea de órdenes

const valor = (opcion) => {
  const i = process.argv.indexOf(opcion)
  return i > -1 ? process.argv[i + 1] : undefined
}

async function principal() {
  const [orden, arg] = process.argv.slice(2)
  const tiene = (o) => process.argv.includes(o)
  switch (orden) {
    case "hacer":
      return hacer({ subirla: tiene("--subir"), podar: tiene("--podar") })
    case "lista":
      return lista()
    case "restaurar": {
      const reemplazar = tiene("--reemplazar")
      if (reemplazar && !tiene("--si")) {
        log(`Esto BORRA lo que hay ahora en "${nombreDe(urlBase())}" y pone la copia en su lugar (antes guarda una copia de lo actual).`)
        log("Para la tienda antes de seguir. Si estás seguro, repite la orden añadiendo --si")
        process.exitCode = 1
        return
      }
      const r = await restaurar(arg && !arg.startsWith("--") ? arg : "ultima", { en: valor("--en"), reemplazar })
      if (r.diferencias.length) log(`  ⚠ Tablas que no cuadran con la ficha:\n    ${r.diferencias.join("\n    ")}`)
      if (r.facturas.problemas.length) log(`  ⚠ Facturas:\n    ${r.facturas.problemas.join("\n    ")}`)
      if (!reemplazar) log(`\nPara usarla en lugar de la actual: npm run copia:restaurar -- ${path.basename(await localizar(arg && !arg.startsWith("--") ? arg : "ultima"))} --reemplazar`)
      return
    }
    case "probar":
      return probar()
    case "podar":
      return podarCopias({ tambienNube: tiene("--nube") })
    default:
      log("Uso: copias.mjs hacer [--subir] [--podar] | lista | restaurar [<copia>|ultima] [--en <base>] [--reemplazar --si] | probar | podar [--nube]")
      process.exitCode = 1
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  principal().catch((e) => {
    console.error(e instanceof Fallo ? `✗ ${e.message}` : e)
    process.exitCode = 1
  })
}
