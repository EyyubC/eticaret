import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { refundPaymentWorkflow } from "@medusajs/medusa/core-flows"
import crypto from "node:crypto"
import { mkdtempSync, statSync } from "node:fs"
import http from "node:http"
import { tmpdir } from "node:os"
import path from "node:path"
import { mutabakatCalistir } from "../../src/lib/mutabakat"
import { Ortam, bekle, bekleyin, ekle, odemeyeHazirla, ortamKur, sepetAc, siparisler, stok, varyant } from "./yardimci"

// PayTR iFrame API: panelden mağaza bilgisi, ödeme formu (get-token), Bildirim URL'si (/hooks/paytr), test modu,
// iade ve kayıp bildirim. PayTR yerine yerel sahte sunucu kullanılır; imzalar belgedeki formüllerle bağımsız hesaplanır.
jest.setTimeout(240 * 1000)
const DIZIN = mkdtempSync(path.join(tmpdir(), "paytr-"))
process.env.PAYTR_AYAR_DOSYASI = path.join(DIZIN, "paytr-ayarlari.json")
const PORT = 9618
process.env.PAYTR_API_URL = `http://127.0.0.1:${PORT}`
process.env.SIM_BANK_URL = "http://127.0.0.1:9619" // deneme bankası bu testte çalışmaz

const NO = "123456", PAROLA = "PaRoLa1234567890", GIZLI = "GiZLi1234567890a"
const PAYTR = "pp_paytr_paytr", DENEME = "pp_iyzico-sim_iyzico-sim"
const hmac = (s: string) => crypto.createHmac("sha256", PAROLA).update(s).digest("base64")

type Odeme = { tutar: number; odendi: boolean; iadeler: number[]; alan: Record<string, string> }
const odemeler = new Map<string, Odeme>()
const istekler: { yol: string; alan: Record<string, string> }[] = []
const sahtePaytr = http.createServer((req, res) => {
  let v = ""
  req.on("data", (p) => (v += p))
  req.on("end", () => {
    const a = Object.fromEntries(new URLSearchParams(v)) as Record<string, string>
    istekler.push({ yol: req.url!, alan: a })
    res.setHeader("content-type", "application/json")
    const yanit = (j: any) => res.end(JSON.stringify(j))
    if (a.merchant_id !== NO) return yanit({ status: "failed", reason: "merchant_id" })
    if (req.url === "/odeme/api/get-token") {
      const h = hmac(a.merchant_id + a.user_ip + a.merchant_oid + a.email + a.payment_amount + a.user_basket +
        a.no_installment + a.max_installment + a.currency + a.test_mode + GIZLI)
      if (h !== a.paytr_token) return yanit({ status: "failed", reason: "paytr_token hatali" })
      if (!/^[A-Za-z0-9]{1,64}$/.test(a.merchant_oid)) return yanit({ status: "failed", reason: "merchant_oid" })
      odemeler.set(a.merchant_oid, { tutar: Number(a.payment_amount), odendi: false, iadeler: [], alan: a })
      return yanit({ status: "success", token: `tok${a.merchant_oid.slice(-8)}` })
    }
    const o = odemeler.get(a.merchant_oid)
    if (req.url === "/odeme/durum-sorgu") {
      if (hmac(a.merchant_id + a.merchant_oid + GIZLI) !== a.paytr_token) return yanit({ status: "error", err_no: "002", err_msg: "token" })
      if (!o?.odendi) return yanit({ status: "error", err_no: "004", err_msg: "Failed to find successful payment with merchant_oid" })
      return yanit({ status: "success", payment_amount: (o.tutar / 100).toFixed(2), payment_total: (o.tutar / 100).toFixed(2), test_mode: "1",
        returns: o.iadeler.map((t) => ({ return_amount: t })) })
    }
    if (req.url === "/odeme/iade") {
      if (hmac(a.merchant_id + a.merchant_oid + a.return_amount + GIZLI) !== a.paytr_token) return yanit({ status: "error", err_no: "002", err_msg: "token" })
      if (!o?.odendi) return yanit({ status: "failed" })
      const toplam = o.iadeler.reduce((s, x) => s + x, 0) + Number(a.return_amount)
      if (Math.round(toplam * 100) > o.tutar) return yanit({ status: "error", err_no: "006", err_msg: "iade tutari odeme tutarini asiyor" })
      o.iadeler.push(Number(a.return_amount))
      return yanit({ status: "success", is_test: 1, merchant_oid: a.merchant_oid, return_amount: a.return_amount })
    }
    res.statusCode = 404; res.end("{}")
  })
})

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let o: Ortam
    let c: any
    let yonetici: { headers: Record<string, string> }

    // PayTR'nin Bildirim URL'sine yaptığı çağrı: form gövdesi, imza = merchant_oid + salt + status + total_amount.
    const bildir = (oid: string, status: "success" | "failed", tutarKurus: number, hash?: string) =>
      api.post("/hooks/paytr", new URLSearchParams({
        merchant_oid: oid, status, total_amount: String(tutarKurus), payment_amount: String(tutarKurus),
        hash: hash ?? hmac(oid + GIZLI + status + tutarKurus), test_mode: "1", payment_type: "card", currency: "TL",
        ...(status === "failed" ? { failed_reason_code: "2", failed_reason_msg: "Yetersiz bakiye" } : {}),
      }).toString(), { headers: { "content-type": "application/x-www-form-urlencoded" }, validateStatus: () => true })

    async function paytrSepeti(sku: string) {
      const v = await varyant(c, sku)
      const cart = await sepetAc(api, o)
      await ekle(api, o, cart.id, v.id)
      const h = { headers: { ...o.h.headers, "x-forwarded-for": "85.105.1.2, 10.0.0.1" } }
      const oturum = await odemeyeHazirla(api, { ...o, h } as Ortam, cart.id, PAYTR)
      return { cartId: cart.id, oid: oturum.data.merchant_oid as string, oturum }
    }
    const durum = async (cartId: string) => (await api.get(`/store/carts/${cartId}/odeme-durumu`, o.h)).data

    beforeAll(async () => { await new Promise<void>((r) => sahtePaytr.listen(PORT, "127.0.0.1", () => r())) })
    afterAll(async () => { await new Promise((r) => sahtePaytr.close(r)) })
    beforeEach(async () => {
      c = getContainer()
      o = await ortamKur(c)
      odemeler.clear(); istekler.length = 0
      await api.post("/store/panel-kurulum", { eposta: "sahip@ornek.test", sifre: "gizli-sifre-1" }, o.h)
      const { data } = await api.post("/auth/user/emailpass", { email: "sahip@ornek.test", password: "gizli-sifre-1" })
      yonetici = { headers: { authorization: `Bearer ${data.token}` } }
      await api.post("/admin/panel/odeme-ayarlari", { sil: true }, yonetici)
    })

    const baglan = () => api.post("/admin/panel/odeme-ayarlari", { merchant_id: ` ${NO} `, merchant_key: PAROLA, merchant_salt: GIZLI }, yonetici)

    it("bilgiler girilmeden deneme ödemesi sürer; PayTR oturumu açılamaz", async () => {
      expect((await api.get("/store/odeme-yontemi", o.h)).data).toEqual({ saglayici: "deneme", provider_id: DENEME, test_modu: true })
      const v = await varyant(c, "BLK-SYH-39")
      const cart = await sepetAc(api, o)
      await ekle(api, o, cart.id, v.id)
      await expect(odemeyeHazirla(api, o, cart.id, PAYTR)).rejects.toMatchObject({ response: { status: 400, data: { kod: "odeme_yontemi" } } })
      expect(istekler).toHaveLength(0)
    })

    it("mağaza bilgileri yalnız yöneticiye açık; parola ve gizli anahtar geri gönderilmez", async () => {
      await expect(api.get("/admin/panel/odeme-ayarlari")).rejects.toMatchObject({ response: { status: 401 } })
      await expect(api.post("/admin/panel/odeme-ayarlari", { merchant_id: "abc" }, yonetici)).rejects.toMatchObject({ response: { status: 400 } })
      await expect(api.post("/admin/panel/odeme-ayarlari", { merchant_key: "kisa" }, yonetici)).rejects.toMatchObject({ response: { status: 400 } })

      const yarim = (await api.post("/admin/panel/odeme-ayarlari", { merchant_id: NO, merchant_key: PAROLA }, yonetici)).data
      expect(yarim.bagli).toBe(false) // gizli anahtar eksik: deneme sürer
      const { data } = await api.post("/admin/panel/odeme-ayarlari", { merchant_salt: GIZLI }, yonetici)
      expect(data).toEqual({ bagli: true, merchant_id: NO, parola_sonu: "7890", gizli_anahtar_sonu: "890a", test_modu: true,
        bildirim_url: expect.stringMatching(/\/hooks\/paytr$/) })
      expect(JSON.stringify(data)).not.toContain(PAROLA)
      expect(statSync(process.env.PAYTR_AYAR_DOSYASI!).mode & 0o077).toBe(0)
      expect((await api.get("/store/odeme-yontemi", o.h)).data).toEqual({ saglayici: "paytr", provider_id: PAYTR, test_modu: true })
      expect((await api.post("/admin/panel/odeme-ayarlari", { test_modu: false }, yonetici)).data).toMatchObject({ bagli: true, test_modu: false, parola_sonu: "7890" })
    })

    it("ödeme formu doğru imzayla açılır; bildirim siparişi bir kez kurar; sahte imza reddedilir; deneme bankası kapanır", async () => {
      await baglan()
      const k = await paytrSepeti("BLK-SYH-39")
      expect(k.oturum.data.iframe_url).toMatch(/^https:\/\/www\.paytr\.com\/odeme\/guvenli\/tok/)
      expect(k.oid).toMatch(/^payses[0-9A-Z]{26}x[a-z0-9]+$/)
      expect(JSON.stringify(k.oturum.data)).not.toMatch(/"paytr_musteri":\{|85\.105|Deneme Mah/i)
      const g = odemeler.get(k.oid)!.alan
      expect(g).toMatchObject({ user_ip: "85.105.1.2", test_mode: "1", currency: "TL", no_installment: "0", max_installment: "0", lang: "tr" })
      expect(g.email).toBeTruthy()
      expect(g.merchant_ok_url).toMatch(/\/odeme-sonuc\?durum=tamam$/)
      const sepet = JSON.parse(Buffer.from(g.user_basket, "base64").toString())
      const tutar = Number(g.payment_amount)
      expect(Math.round(sepet.reduce((s: number, [, f, a]: any) => s + Number(f) * 100 * a, 0))).toBe(tutar)

      // Deneme ödemesi artık açılamaz.
      const v = await varyant(c, "BLK-SYH-40")
      const diger = await sepetAc(api, o)
      await ekle(api, o, diger.id, v.id)
      await expect(odemeyeHazirla(api, o, diger.id, DENEME)).rejects.toMatchObject({ response: { status: 400 } })

      // Sahte imza: sipariş yok.
      expect((await bildir(k.oid, "success", tutar, "sahte")).status).toBe(400)
      // Para alınmadan gelen "success" bildirimi de sipariş kurmaz (PayTR'ye yeniden sorulur).
      expect((await bildir(k.oid, "success", tutar)).data).toBe("OK")
      await bekle(4000)
      expect(await siparisler(c, k.cartId)).toHaveLength(0)

      odemeler.get(k.oid)!.odendi = true
      const yanitlar = await Promise.all([1, 2, 3].map(() => bildir(k.oid, "success", tutar)))
      expect(yanitlar.map((r) => r.data)).toEqual(["OK", "OK", "OK"])
      const ids = await bekleyin(() => siparisler(c, k.cartId), (x) => x.length > 0)
      await bekle(5000)
      expect(await siparisler(c, k.cartId)).toHaveLength(1)
      expect(ids).toHaveLength(1)
      expect(await stok(c, "BLK-SYH-39")).toMatchObject({ rezerve: 1 })
      expect((await durum(k.cartId)).durum).toBe("onaylandi")
    })

    it("reddedilen kart sipariş kurmaz; kısmi ve tam iade PayTR'ye doğru tutarla gider", async () => {
      await baglan()
      const r = await paytrSepeti("KLP-SYH-38")
      const tutar = odemeler.get(r.oid)!.tutar
      expect((await bildir(r.oid, "failed", tutar)).data).toBe("OK")
      await bekle(4000)
      expect(await siparisler(c, r.cartId)).toHaveLength(0)
      expect((await durum(r.cartId)).durum).toBe("bekliyor")

      // Müşteri formda başka kartla yeniden dener ve öder (aynı sipariş no).
      odemeler.get(r.oid)!.odendi = true
      await bildir(r.oid, "success", tutar)
      const [siparisId] = await bekleyin(() => siparisler(c, r.cartId), (x) => x.length > 0)
      const query = c.resolve("query")
      const { data: [s] } = await query.graph({ entity: "order", fields: ["payment_collections.payments.id"], filters: { id: siparisId } })
      const odemeId = s.payment_collections[0].payments[0].id
      await refundPaymentWorkflow(c).run({ input: { payment_id: odemeId, amount: 100 } })
      const iadeler = istekler.filter((x) => x.yol === "/odeme/iade")
      expect(iadeler).toHaveLength(1)
      expect(iadeler[0].alan).toMatchObject({ merchant_oid: r.oid, return_amount: "100.00" })
      await refundPaymentWorkflow(c).run({ input: { payment_id: odemeId, amount: tutar / 100 - 100 } })
      expect(odemeler.get(r.oid)!.iadeler.reduce((a, b) => a + b, 0) * 100).toBeCloseTo(tutar)
    })

    it("bildirim hiç gelmezse mutabakat PayTR'ye sorup siparişi kurar", async () => {
      await baglan()
      const k = await paytrSepeti("BLK-SYH-37")
      odemeler.get(k.oid)!.odendi = true
      const rapor = await mutabakatCalistir(c, { bekleme_ms: 0 })
      expect(rapor.kurtarilan_siparis).toHaveLength(1)
      expect(await siparisler(c, k.cartId)).toHaveLength(1)
      expect((await mutabakatCalistir(c, { bekleme_ms: 0 })).kurtarilan_siparis).toHaveLength(0)
    })
  },
})
