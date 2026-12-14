import { Module } from "@medusajs/framework/utils"
import ListaEsperaService from "./service"

export const LISTA_ESPERA = "lista_espera"

export default Module(LISTA_ESPERA, { service: ListaEsperaService })
