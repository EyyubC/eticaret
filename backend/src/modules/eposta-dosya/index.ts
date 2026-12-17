import { ModuleProvider, Modules } from "@medusajs/framework/utils"
import EpostaDosyaService from "./service"

export default ModuleProvider(Modules.NOTIFICATION, { services: [EpostaDosyaService] })
