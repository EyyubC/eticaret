import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { updateCartWorkflow } from "@medusajs/medusa/core-flows"
import { MUSTERI_HATA_MESAJI, MusteriGirdisi, musteriDogrula, sepetAdresi } from "../../../../../lib/musteri-bilgisi"

// POST /store/carts/:id/musteri { ad, soyad, telefon, eposta, il, ilce, acik_adres, posta_kodu? }
// Ödeme adımındaki formun tek giriş noktası. Bilgiyi doğrular, sepete e-posta ile teslimat ve fatura adresi olarak yazar.
// Hatalıysa 400 ve sepet değişmez:
//   { type: "invalid_data", kod: "musteri_bilgisi", message, alanlar: { telefon: "gecersiz", eposta: "eksik", ... } }
// Başarılıysa 200: { sepet_id, musteri: { ...normalleştirilmiş bilgi } } (telefon 0XXXXXXXXXX, il resmi yazımıyla).
export async function POST(req: MedusaRequest<MusteriGirdisi>, res: MedusaResponse) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data: [cart] } = await query.graph({ entity: "cart", fields: ["id", "completed_at", "customer.email", "customer.has_account"], filters: { id: req.params.id } })
  if (!cart) throw new MedusaError(MedusaError.Types.NOT_FOUND, `Sepet bulunamadı: ${req.params.id}`)
  if (cart.completed_at) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Sepet tamamlanmış, bilgi değiştirilemez")

  const sonuc = musteriDogrula(req.body ?? {})
  if (!sonuc.gecerli) {
    return res.status(400).json({ type: "invalid_data", kod: "musteri_bilgisi", message: MUSTERI_HATA_MESAJI, alanlar: sonuc.alanlar })
  }
  // Üye sepeti (POST /store/carts/:id/customer ile hesaba bağlanmış): sipariş e-postası hesabın e-postası olmalı,
  // yoksa sipariş başkasının adresine bildirim gönderir ve Hesabım ile takip birbirini tutmaz.
  const hesap = (cart as any).customer
  if (hesap?.has_account && String(hesap.email).toLowerCase() !== sonuc.bilgi.eposta) {
    return res.status(400).json({
      type: "invalid_data", kod: "musteri_bilgisi", message: "Üye girişi yaptığın için hesabının e-postası kullanılmalı",
      alanlar: { eposta: "hesap_epostasi" },
    })
  }
  const adres = sepetAdresi(sonuc.bilgi)
  await updateCartWorkflow(req.scope).run({
    input: { id: cart.id, email: sonuc.bilgi.eposta, shipping_address: adres, billing_address: adres },
  })
  res.json({ sepet_id: cart.id, musteri: sonuc.bilgi })
}
