import { ModuleProvider, Modules } from "@medusajs/framework/utils"
import IyzicoSimProvider from "./service"

export default ModuleProvider(Modules.PAYMENT, { services: [IyzicoSimProvider] })
