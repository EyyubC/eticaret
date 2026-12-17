import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError, Modules } from "@medusajs/framework/utils"
import { createCustomerAccountWorkflow } from "@medusajs/medusa/core-flows"
import { telefonNormallestir } from "../../../../lib/musteri-bilgisi"
import { EPOSTA_DESENI, KVKK_METIN_SURUMU, dogrulamaGonder, normalEposta } from "../../../../lib/uyelik"

type Govde = { ad?: string; soyad?: string; telefon?: string; eposta?: string; sifre?: string; kvkk_onay?: boolean }

// POST /store/uyelik/kayit { ad, soyad, eposta, sifre, telefon?, kvkk_onay: true }
// Hesap açar ve e-posta onay bağlantısını gönderir. Sonra giriş: POST /auth/customer/emailpass { email, password }.
// Hatalıysa 400: { type: "invalid_data", kod: "uyelik", message, alanlar: { eposta: "kayitli" | "gecersiz" | "eksik", ... } }
export async function POST(req: MedusaRequest<Govde>, res: MedusaResponse) {
  const g = req.body ?? {}
  const temiz = (s: unknown) => String(s ?? "").trim().replace(/\s+/g, " ")
  const ad = temiz(g.ad), soyad = temiz(g.soyad), eposta = normalEposta(g.eposta), sifre = String(g.sifre ?? "")
  const alanlar: Record<string, string> = {}
  if (!ad) alanlar.ad = "eksik"; else if (ad.length > 60) alanlar.ad = "gecersiz"
  if (!soyad) alanlar.soyad = "eksik"; else if (soyad.length > 60) alanlar.soyad = "gecersiz"
  if (!eposta) alanlar.eposta = "eksik"; else if (eposta.length > 254 || !EPOSTA_DESENI.test(eposta)) alanlar.eposta = "gecersiz"
  if (!sifre) alanlar.sifre = "eksik"; else if (sifre.length < 8 || sifre.length > 128) alanlar.sifre = "kisa"
  let telefon: string | null = null
  if (temiz(g.telefon)) { telefon = telefonNormallestir(temiz(g.telefon)); if (!telefon) alanlar.telefon = "gecersiz" }
  if (g.kvkk_onay !== true) alanlar.kvkk_onay = "eksik"
  const hata = (message: string) => res.status(400).json({ type: "invalid_data", kod: "uyelik", message, alanlar })
  if (Object.keys(alanlar).length) return hata("Üyelik bilgilerini kontrol et")

  const musteri = req.scope.resolve(Modules.CUSTOMER) as any
  if ((await musteri.listCustomers({ email: eposta, has_account: true }, { take: 1 })).length) {
    alanlar.eposta = "kayitli"
    return hata("Bu e-postayla açılmış bir üyelik var. Giriş yap ya da şifreni yenile.")
  }

  const auth = req.scope.resolve(Modules.AUTH) as any
  const { success, authIdentity, error } = await auth.register("emailpass", { body: { email: eposta, password: sifre } })
  if (!success || !authIdentity) {
    // Aynı e-posta panel yöneticisinde ya da yarım kalmış bir kayıtta kullanılıyor olabilir.
    alanlar.eposta = "kayitli"
    return hata(error && !/exist/i.test(error) ? error : "Bu e-postayla üyelik açılamıyor. Giriş yapmayı ya da şifreni yenilemeyi dene.")
  }
  let m: any
  try {
    const { result } = await createCustomerAccountWorkflow(req.scope).run({
      input: {
        authIdentityId: authIdentity.id,
        customerData: {
          email: eposta, first_name: ad, last_name: soyad, ...(telefon ? { phone: telefon } : {}),
          metadata: { kvkk: { onay_tarihi: new Date().toISOString(), metin_surumu: KVKK_METIN_SURUMU } },
        },
      },
    })
    m = result
  } catch (e: any) {
    await auth.deleteAuthIdentities([authIdentity.id]).catch(() => {})
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Üyelik açılamadı, biraz sonra yeniden dene")
  }
  const gonderildi = await dogrulamaGonder(req.scope, m)
  res.status(201).json({ eposta: m.email, dogrulama_gonderildi: gonderildi })
}
