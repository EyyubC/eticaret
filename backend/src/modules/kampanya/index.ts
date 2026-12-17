import { Module } from "@medusajs/framework/utils"
import KampanyaService from "./service"

export const KAMPANYA = "kampanya"
export default Module(KAMPANYA, { service: KampanyaService })
