import { AbstractNotificationProviderService, MedusaError } from "@medusajs/framework/utils"
import { mkdir, writeFile } from "node:fs/promises"
import path from "node:path"

type Secenekler = { klasor?: string }

// Yerel e-posta "gönderimi": gerçek e-posta yollamaz, her e-postayı bir HTML dosyası olarak klasöre yazar.
// Mağaza panelindeki "E-postalar" ekranı da aynı e-postaları gösterir.
// Alan adı ve e-posta sağlayıcısı (SMTP, Resend vb.) gelince medusa-config.ts'de bu sağlayıcının yerine
// gerçek gönderen takılır; e-postaları üreten kod (src/lib/eposta.ts) değişmez.
export default class EpostaDosyaService extends AbstractNotificationProviderService {
  static identifier = "eposta-dosya"
  private klasor: string

  constructor(_: unknown, secenekler: Secenekler = {}) {
    super()
    this.klasor = path.resolve(secenekler.klasor || process.env.EPOSTA_KLASORU || "private/giden-epostalar")
  }

  async send(n: any) {
    if (!n?.to) throw new MedusaError(MedusaError.Types.INVALID_DATA, "E-posta alıcısı yok")
    const konu = n.content?.subject ?? n.template
    const zaman = new Date().toISOString().replace(/[:.]/g, "-")
    const ad = `${zaman}_${String(n.template).replace(/[^a-z0-9-]/gi, "")}_${String(n.to).replace(/[^a-z0-9@.-]/gi, "_")}.html`
    const ust = `<!-- Kime: ${kacir(n.to)} | Konu: ${kacir(konu)} -->\n`
    await mkdir(this.klasor, { recursive: true })
    await writeFile(path.join(this.klasor, ad), ust + (n.content?.html ?? kacir(n.content?.text ?? "")), "utf8")
    return { id: ad }
  }
}

const kacir = (s: unknown) => String(s ?? "").replace(/[<>&"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[c]!)
