import { Module } from "@medusajs/framework/utils"
import DevolucionesService from "./service"

export const DEVOLUCIONES = "devoluciones"

export default Module(DEVOLUCIONES, { service: DevolucionesService })
