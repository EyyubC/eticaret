import { MedusaService } from "@medusajs/framework/utils"
import { IadeTalebi } from "./models/iade-talebi"

class IadeService extends MedusaService({ IadeTalebi }) {}

export default IadeService
