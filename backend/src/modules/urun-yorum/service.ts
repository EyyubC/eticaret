import { MedusaService } from "@medusajs/framework/utils"
import { Yorum } from "./models/yorum"

class UrunYorumService extends MedusaService({ Yorum }) {}

export default UrunYorumService
