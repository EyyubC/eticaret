import { ModuleProvider, Modules } from "@medusajs/framework/utils"
import HavaleSimProvider from "./service"

export default ModuleProvider(Modules.PAYMENT, { services: [HavaleSimProvider] })
