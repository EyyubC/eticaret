import { defineMiddlewares, type MedusaNextFunction, type MedusaRequest, type MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { MUSTERI_HATA_MESAJI, sepetMusteriDogrula } from "../lib/musteri-bilgisi"

// Ödeme oturumu açılmadan (müşteri kart sayfasına gitmeden) sepetteki müşteri bilgisi denetlenir.
// Böylece eksik bilgiyle para çekilip sonra sipariş reddedilmez. Hata biçimi /store/carts/:id/musteri ile aynı.
async function odemeOncesiMusteri(req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "cart_payment_collection", fields: ["cart_id"], filters: { payment_collection_id: req.params.id },
  })
  const cartId = data[0]?.cart_id
  if (!cartId) return next()
  const { data: [cart] } = await query.graph({ entity: "cart", fields: ["email", "shipping_address.*"], filters: { id: cartId } })
  const sonuc = sepetMusteriDogrula(cart ?? {})
  if (!sonuc.gecerli) {
    return res.status(400).json({ type: "invalid_data", kod: "musteri_bilgisi", message: MUSTERI_HATA_MESAJI, alanlar: sonuc.alanlar })
  }
  next()
}

export default defineMiddlewares({
  routes: [
    { matcher: "/store/payment-collections/:id/payment-sessions", methods: ["POST"], middlewares: [odemeOncesiMusteri] },
  ],
})
