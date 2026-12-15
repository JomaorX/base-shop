import { Module } from "@medusajs/framework/utils"
import FacturacionService from "./service"

export const FACTURACION = "facturacion"

export default Module(FACTURACION, { service: FacturacionService })
