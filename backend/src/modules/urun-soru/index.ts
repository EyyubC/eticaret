import { Module } from "@medusajs/framework/utils"
import UrunSoruService from "./service"

export const URUN_SORU = "urun_soru"
export default Module(URUN_SORU, { service: UrunSoruService })
