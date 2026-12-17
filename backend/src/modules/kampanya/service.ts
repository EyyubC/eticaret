import { MedusaService } from "@medusajs/framework/utils"
import { Kampanya, NormalFiyat } from "./models/kampanya"

class KampanyaService extends MedusaService({ Kampanya, NormalFiyat }) {}

export default KampanyaService
