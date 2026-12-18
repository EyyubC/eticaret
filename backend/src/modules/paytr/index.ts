import { ModuleProvider, Modules } from "@medusajs/framework/utils"
import PaytrProvider from "./service"

export default ModuleProvider(Modules.PAYMENT, { services: [PaytrProvider] })
