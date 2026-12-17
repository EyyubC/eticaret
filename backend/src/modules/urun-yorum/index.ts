import { Module } from "@medusajs/framework/utils"
import UrunYorumService from "./service"

export const URUN_YORUM = "urun_yorum"
export default Module(URUN_YORUM, { service: UrunYorumService })
