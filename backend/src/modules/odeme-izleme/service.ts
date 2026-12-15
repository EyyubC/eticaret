import { MedusaService } from "@medusajs/framework/utils"
import { IzlemeKaydi } from "./models/izleme-kaydi"

class OdemeIzlemeService extends MedusaService({ IzlemeKaydi }) {
  // Kayıt yoksa oluşturur ve true döner; varsa dokunmaz ve false döner (tekrar koruması).
  async kaydetBirKez(veri: { tur: string; anahtar: string; [k: string]: unknown }): Promise<boolean> {
    const [var_] = await this.listIzlemeKaydis({ tur: veri.tur, anahtar: veri.anahtar })
    if (var_) return false
    try {
      await this.createIzlemeKaydis(veri as any)
      return true
    } catch (e: any) {
      // Aynı anda iki iş aynı kaydı açmaya çalışırsa benzersiz dizin ikincisini durdurur.
      if (String(e?.message ?? e).match(/unique|duplicate|already exists/i)) return false
      throw e
    }
  }
}

export default OdemeIzlemeService
