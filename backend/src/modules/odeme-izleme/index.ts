import { Module } from "@medusajs/framework/utils"
import OdemeIzlemeService from "./service"

export const ODEME_IZLEME = "odeme_izleme"
export default Module(ODEME_IZLEME, { service: OdemeIzlemeService })
