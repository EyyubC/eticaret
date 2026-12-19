import { authenticate, defineMiddlewares, type MedusaNextFunction, type MedusaRequest, type MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { ADRES_ALANLARI, MUSTERI_HATA_MESAJI, kayitliAdresDogrula, sepetMusteriDogrula } from "../lib/musteri-bilgisi"
import { DENEME_SAGLAYICI, PAYTR_SAGLAYICI, istemciIp, musteriBilgisi, paytrAyarOku, paytrHazir } from "../lib/paytr"
import { ONAY_HATA_MESAJI, onayGecerli } from "../lib/sozlesme"

// Ödeme oturumu açılmadan (müşteri kart sayfasına gitmeden) sepetteki müşteri bilgisi denetlenir.
// Böylece eksik bilgiyle para çekilip sonra sipariş reddedilmez. Hata biçimi /store/carts/:id/musteri ile aynı.
async function odemeOncesiMusteri(req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "cart_payment_collection", fields: ["cart_id"], filters: { payment_collection_id: req.params.id },
  })
  const cartId = data[0]?.cart_id
  if (!cartId) return next()
  const { data: [cart] } = await query.graph({
    entity: "cart",
    fields: ["email", "metadata", "shipping_address.*", "total", "shipping_total", "items.title", "items.product_title", "items.variant_title",
      "items.quantity", "items.unit_price", "items.total"],
    filters: { id: cartId },
  })
  const sonuc = sepetMusteriDogrula(cart ?? {})
  if (!sonuc.gecerli) {
    return res.status(400).json({ type: "invalid_data", kod: "musteri_bilgisi", message: MUSTERI_HATA_MESAJI, alanlar: sonuc.alanlar })
  }
  // Sözleşme onayı (T-CL-026): sunucuda kayıtlı, güncel sürüm ve bu sepet tutarı için olmalı.
  if (!onayGecerli((cart as any).metadata, Number((cart as any).total))) {
    return res.status(400).json({ type: "invalid_data", kod: "sozlesme_onayi", message: ONAY_HATA_MESAJI })
  }

  // PayTR mağaza bilgileri girildiyse yalnız PayTR, girilmediyse yalnız deneme ödemesi açılabilir:
  // gerçek ödeme açıkken kimse deneme bankasıyla "ödeyip" sipariş kuramaz.
  const g: any = (req as any).validatedBody ?? req.body ?? {}
  const paytr = paytrHazir(await paytrAyarOku())
  if ((paytr && g.provider_id === DENEME_SAGLAYICI) || (!paytr && g.provider_id === PAYTR_SAGLAYICI)) {
    return res.status(400).json({ type: "invalid_data", kod: "odeme_yontemi", message: "Ödeme yöntemi değişti. Sayfayı yenileyip tekrar dene." })
  }
  if (g.provider_id === PAYTR_SAGLAYICI) {
    // PayTR'nin istediği müşteri bilgisi vitrinden alınmaz, sunucuda sepetten hazırlanır.
    const data = { paytr_musteri: musteriBilgisi(cart, istemciIp(req.headers as any, req.ip ?? req.socket?.remoteAddress)) }
    const yeni = { ...g, data }
    req.body = yeni
    if ((req as any).validatedBody) (req as any).validatedBody = yeni
  }
  next()
}

// Üyelik yalnız /store/uyelik/kayit ile açılır (KVKK onayı ve e-posta doğrulaması orada).
// Medusa'nın doğrudan müşteri hesabı açan ucu kapatılır; /store/customers/me uçları açık kalır.
function hazirKayitKapali(_req: MedusaRequest, res: MedusaResponse) {
  res.status(404).json({ type: "not_found", message: "Üyelik için /store/uyelik/kayit kullanılır" })
}

// Müşteri kendi metadata alanını yazamaz: e-posta onayı, KVKK onayı ve favoriler orada tutulur.
// (Medusa'nın POST /store/customers/me ucu normalde metadata kabul eder.)
function metadataYazilamaz(req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction) {
  const g: any = req.body ?? {}
  if (g && typeof g === "object" && "metadata" in g) {
    return res.status(400).json({ type: "invalid_data", message: "metadata alanı değiştirilemez" })
  }
  next()
}

// Sepet metadata'sını yalnız sunucu yazar (sözleşme onayı orada; müşteri sahte onay kaydı yazamaz ya da silemez).
function sepetMetadataYazilamaz(req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction) {
  const g: any = req.body ?? {}
  if (g && typeof g === "object" && "metadata" in g) {
    return res.status(400).json({ type: "invalid_data", message: "Sepetin metadata alanı değiştirilemez" })
  }
  next()
}

// Kayıtlı adres ekleme/düzenleme: ödeme formuyla aynı doğrulama. Yalnız varsayılan seçimi değişiyorsa
// (adres alanı gönderilmediyse) doğrulama atlanır. Geçerli adres normalleştirilmiş haliyle kaydedilir.
function kayitliAdres(req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction) {
  const g: any = (req as any).validatedBody ?? req.body ?? {}
  const yeni = /\/addresses\/?$/.test(req.path)
  if (!yeni && !ADRES_ALANLARI.some((a) => a in g)) return next()
  const sonuc = kayitliAdresDogrula(g)
  if (!sonuc.gecerli) {
    return res.status(400).json({ type: "invalid_data", kod: "adres", message: "Adres bilgilerinde eksik veya hatalı alan var", alanlar: sonuc.alanlar })
  }
  const temiz = { ...g, ...sonuc.adres }
  delete temiz.metadata
  ;(req as any).validatedBody = temiz
  req.body = temiz
  next()
}

export default defineMiddlewares({
  routes: [
    { matcher: "/store/customers", methods: ["POST"], middlewares: [hazirKayitKapali] },
    { matcher: "/store/customers/me", methods: ["POST"], middlewares: [metadataYazilamaz] },
    { matcher: "/store/customers/me/addresses*", methods: ["POST"], middlewares: [kayitliAdres] },
    { matcher: "/store/hesap*", middlewares: [authenticate("customer", ["session", "bearer"])] },
    // İade talebi: üye girişliyse kendi siparişi, değilse sipariş no + e-posta (T-CL-016). Müşteri en çok 3 fotoğraf ekler.
    { matcher: "/store/iadeler*", middlewares: [authenticate("customer", ["session", "bearer"], { allowUnauthenticated: true })] },
    { matcher: "/store/iadeler", methods: ["POST"], bodyParser: { sizeLimit: "15mb" } },
    { matcher: "/store/carts", methods: ["POST"], middlewares: [sepetMetadataYazilamaz] },
    { matcher: "/store/carts/:id", methods: ["POST"], middlewares: [sepetMetadataYazilamaz] },
    { matcher: "/store/payment-collections/:id/payment-sessions", methods: ["POST"], middlewares: [odemeOncesiMusteri] },
    // Panelden fotoğraf yükleme (telefonda küçültülmüş, base64): varsayılan gövde sınırı yetmez.
    { matcher: "/admin/panel/fotograflar", methods: ["POST"], bodyParser: { sizeLimit: "40mb" } },
  ],
})
