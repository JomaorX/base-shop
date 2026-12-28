import { Module } from "@medusajs/framework/utils"
import ProfesionalesService from "./service"

export const PROFESIONALES = "profesionales"

export default Module(PROFESIONALES, { service: ProfesionalesService })
