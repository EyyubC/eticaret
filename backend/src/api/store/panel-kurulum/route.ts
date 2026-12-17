import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError, Modules } from "@medusajs/framework/utils"
import { createUserAccountWorkflow } from "@medusajs/medusa/core-flows"

// Panelin ilk girişi: henüz yönetici yoksa mağaza sahibi e-posta ve şifresini kendisi belirler.
// Bir yönetici oluştuktan sonra POST her zaman reddedilir.
// Yayında (PANEL_KURULUM_KODU verilmişse) ilk kurulum yalnız bu kodla yapılır: panel /panel?kod=... adresiyle açılır.
// Böylece site internete açıldığında başkası mağaza sahibinden önce yönetici olamaz.
async function yoneticiVar(req: MedusaRequest) {
  const [u] = await (req.scope.resolve(Modules.USER) as any).listUsers({}, { take: 1 })
  return !!u
}

// GET /store/panel-kurulum → { kurulu }
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json({ kurulu: await yoneticiVar(req) })
}

// POST /store/panel-kurulum { eposta, sifre }
export async function POST(req: MedusaRequest<{ eposta?: string; sifre?: string; kod?: string }>, res: MedusaResponse) {
  const beklenen = process.env.PANEL_KURULUM_KODU
  if (beklenen && String(req.body?.kod ?? "") !== beklenen) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Panel kurulum bağlantısı geçersiz. Size verilen bağlantıyla açın.")
  }
  const eposta = String(req.body?.eposta ?? "").trim().toLowerCase()
  const sifre = String(req.body?.sifre ?? "")
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(eposta)) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Geçerli bir e-posta yaz")
  if (sifre.length < 8) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Şifre en az 8 karakter olmalı")
  const locking: any = req.scope.resolve(Modules.LOCKING)
  await locking.execute("panel-kurulum", async () => {
    if (await yoneticiVar(req)) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Panel zaten kurulu. Giriş yap.")
    const auth: any = req.scope.resolve(Modules.AUTH)
    const { success, authIdentity, error } = await auth.register("emailpass", { body: { email: eposta, password: sifre } })
    if (!success) throw new MedusaError(MedusaError.Types.INVALID_DATA, error ?? "Hesap açılamadı")
    await createUserAccountWorkflow(req.scope).run({ input: { authIdentityId: authIdentity.id, userData: { email: eposta } } })
  }, { timeout: 30 })
  res.status(201).json({ kurulu: true })
}
