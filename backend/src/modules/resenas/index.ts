import { Module } from "@medusajs/framework/utils"
import ResenasService from "./service"

export const RESENAS = "resenas"

export default Module(RESENAS, { service: ResenasService })
