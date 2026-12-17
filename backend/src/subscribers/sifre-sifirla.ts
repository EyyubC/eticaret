import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { Modules } from "@medusajs/framework/utils"
import { epostaGonder, vitrinUrl } from "../lib/eposta"

// Müşteri "Şifremi unuttum" dediğinde (POST /auth/customer/emailpass/reset-password { identifier })
// Medusa bu olayı yayınlar; yeni şifre bağlantısı e-postayla gönderilir. Panel yöneticisi (user) burada ele alınmaz.
type Veri = { entity_id: string; actor_type: string; token: string }

export default async function sifreSifirla({ event: { data }, container }: SubscriberArgs<Veri>) {
  if (data.actor_type !== "customer" || !data.entity_id || !data.token) return
  // Yalnız üye müşteri varsa gönderilir: aynı giriş kaydı panel yöneticisine aitse müşteri ucundan şifresi değişmesin.
  const [m] = await (container.resolve(Modules.CUSTOMER) as any).listCustomers({ email: data.entity_id, has_account: true }, { take: 1 })
  if (!m) return
  const link = `${vitrinUrl()}/hesap/sifre-yenile?anahtar=${encodeURIComponent(data.token)}&eposta=${encodeURIComponent(data.entity_id)}`
  await epostaGonder(container, data.entity_id, "sifre-sifirla", { link })
}

export const config: SubscriberConfig = { event: "auth.password_reset" }
