import { Module } from "@medusajs/framework/utils"
import IadeService from "./service"

export const IADE = "iade"
export default Module(IADE, { service: IadeService })
