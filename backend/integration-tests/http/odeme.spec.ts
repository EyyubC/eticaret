import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { mutabakatCalistir } from "../../src/lib/mutabakat"
import { trendyolSatisIsle } from "../../src/lib/trendyol-sim"
import { ODEME_IZLEME } from "../../src/modules/odeme-izleme"
import {
  Ortam, bekle, bekleyin, ekle, hata, odemeyeHazirla, ortamKur, sepetAc, siparis, siparisler, stok, stokAyarla, varyant,
} from "./yardimci"

// Benzetim bankası bu testte 9611 portunda bellek içi çalışır; gerçek sağlayıcı yok.
const SIM_PORT = 9611
process.env.SIM_BANK_URL = `http://localhost:${SIM_PORT}`
jest.setTimeout(240 * 1000)

const KART = "pp_iyzico-sim_iyzico-sim"
const HAVALE = "pp_havale-sim_havale-sim"

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let o: Ortam
    let c: any
    let banka: any
    const sim = async (yol: string, govde: any = {}) =>
      (await fetch(`${process.env.SIM_BANK_URL}${yol}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(govde) })).json()
    const cf = (token: string) => banka.durum().cf[token]
    const izlemeler = async (tur?: string) => (await c.resolve(ODEME_IZLEME).listIzlemeKaydis(tur ? { tur } : {}))
    const durum = async (cartId: string) => (await api.get(`/store/carts/${cartId}/odeme-durumu`, o.h)).data
    const tamamla = async (cartId: string) => (await api.post(`/store/carts/${cartId}/complete`, {}, o.h)).data
    const mutabakat = (sec: any = {}) => mutabakatCalistir(c, { bekleme_ms: 0, ...sec })

    beforeAll(async () => {
      const { simBankaKur } = require("../../sim/sim-banka.js")
      banka = simBankaKur({ port: SIM_PORT, medusaUrl: api.defaults.baseURL })
      await banka.dinle()
    })
    afterAll(async () => { await banka?.kapat() })
    beforeEach(async () => { c = getContainer(); o = await ortamKur(c); await sim("/reset") })

    async function kartSepeti(sku: string) {
      const v = await varyant(c, sku)
      const cart = await sepetAc(api, o)
      await ekle(api, o, cart.id, v.id)
      const oturum = await odemeyeHazirla(api, o, cart.id, KART)
      return { cartId: cart.id, token: oturum.data.token as string, oturum }
    }

    describe("Kart (iyzico benzetimi)", () => {
      it("ödeme bildirimiyle sipariş oluşur, tek tahsilat, dönüş sayfası onaylandı görür", async () => {
        const k = await kartSepeti("BLK-SYH-39")
        expect(k.oturum.data.paymentPageUrl).toBeTruthy()
        expect((await durum(k.cartId)).durum).toBe("bekliyor")
        await sim("/cf/pay", { token: k.token, webhook: 1 })
        const ids = await bekleyin(() => siparisler(c, k.cartId), (x) => x.length > 0)
        expect(ids).toHaveLength(1)
        const s = await siparis(c, ids[0])
        expect(s.payment_collections[0].payments).toHaveLength(1)
        expect(s.payment_collections[0].payments[0].captures).toHaveLength(1)
        expect((await durum(k.cartId)).durum).toBe("onaylandi")
      })

      it("aynı bildirim 3 kez + tarayıcı dönüşü: tek sipariş, tek stok ayrımı", async () => {
        const k = await kartSepeti("BLK-SYH-40")
        const [, tarayici] = await Promise.all([sim("/cf/pay", { token: k.token, webhook: 3 }), bekle(300).then(() => tamamla(k.cartId).catch((e: any) => e.response?.data))])
        await bekle(8000)
        const ids = await siparisler(c, k.cartId)
        expect(ids).toHaveLength(1)
        expect(tarayici.type === "order" ? tarayici.order.id : ids[0]).toBe(ids[0])
        expect(await stok(c, "BLK-SYH-40")).toEqual({ stok: 3, rezerve: 1 })
      })

      it("ödenmemiş sepet tarayıcıdan tamamlanamaz (dönüş tek başına kanıt değil)", async () => {
        const k = await kartSepeti("BLK-SYH-41")
        const r = await tamamla(k.cartId).catch((e: any) => e.response?.data)
        expect(r.type).not.toBe("order")
        expect(await siparisler(c, k.cartId)).toHaveLength(0)
      })

      it("son çifte iki ödeme (S3): bir sipariş; kaybeden bir kez iade edilir, mutabakat tekrarında ikinci iade yok", async () => {
        const a = await kartSepeti("KLP-SYH-38"), b = await kartSepeti("KLP-SYH-38")
        await sim("/cf/pay", { token: a.token, webhook: 0 })
        await sim("/cf/pay", { token: b.token, webhook: 0 })
        const r = await Promise.allSettled([tamamla(a.cartId), tamamla(b.cartId)])
        const kazanan = r.findIndex((x) => x.status === "fulfilled" && (x as any).value.type === "order")
        expect(r.filter((x) => x.status === "fulfilled" && (x as any).value.type === "order")).toHaveLength(1)
        const kaybeden = kazanan === 0 ? b : a, kazananS = kazanan === 0 ? a : b
        expect(await stok(c, "KLP-SYH-38")).toEqual({ stok: 1, rezerve: 1 })

        await Promise.all([mutabakat(), mutabakat()]) // eşzamanlı iki çalışma
        await mutabakat()
        expect(cf(kaybeden.token).cancelled).toBe(true)
        expect(cf(kaybeden.token).refunds).toHaveLength(0)
        expect(banka.durum().olaylar.filter((e: any) => e.tur === "cf_iptal")).toHaveLength(1)
        expect(cf(kazananS.token).cancelled).toBe(false)
        expect(await izlemeler("siparise_donmeyen_tahsilat_iade")).toHaveLength(1)
        expect((await durum(kaybeden.cartId)).durum).toBe("iade")
      })

      it("ödeme ekranındayken son çift satılırsa (S4) geç gelen ödeme iade edilir, sipariş olmaz", async () => {
        const a = await kartSepeti("KLP-SYH-38")
        const b = await kartSepeti("KLP-SYH-38")
        await sim("/cf/pay", { token: b.token, webhook: 0 })
        expect((await tamamla(b.cartId)).type).toBe("order")
        await sim("/cf/pay", { token: a.token, webhook: 1 })
        await bekle(8000)
        await mutabakat()
        expect(await siparisler(c, a.cartId)).toHaveLength(0)
        const p = cf(a.token)
        expect(p.cancelled || p.refunds.length > 0).toBe(true)
        expect(Number(p.cancelled) + p.refunds.length).toBe(1) // tam olarak bir geri ödeme
        expect((await durum(a.cartId)).durum).toBe("iade")
      })

      it("bildirim kaybolur ve müşteri dönmezse (S6) mutabakat siparişi kurar, iade etmez", async () => {
        const k = await kartSepeti("KLP-KRM-37")
        await sim("/cf/pay", { token: k.token, webhook: 0 })
        expect((await durum(k.cartId)).durum).toBe("bekliyor")
        const rapor = await mutabakat()
        expect(rapor.kurtarilan_siparis).toHaveLength(1)
        expect(await siparisler(c, k.cartId)).toHaveLength(1)
        expect(cf(k.token).cancelled).toBe(false)
        expect((await durum(k.cartId)).durum).toBe("onaylandi")
        await mutabakat()
        expect(await siparisler(c, k.cartId)).toHaveLength(1)
      })

      it("mutabakat beklemesi dolmadan dokunmaz", async () => {
        const k = await kartSepeti("KLP-KRM-36")
        await sim("/cf/pay", { token: k.token, webhook: 0 })
        const r = await mutabakatCalistir(c, { bekleme_ms: 120_000 })
        expect(r.kurtarilan_siparis).toHaveLength(0)
        expect(await siparisler(c, k.cartId)).toHaveLength(0)
      })

      it("yanlış tutarla çekilen ödeme siparişe dönmez ve iade edilir", async () => {
        const k = await kartSepeti("SVR-KHV-38")
        await sim("/cf/pay", { token: k.token, webhook: 1, paidPrice: "1" })
        await bekle(8000)
        expect(await siparisler(c, k.cartId)).toHaveLength(0)
        await mutabakat()
        expect(cf(k.token).cancelled || cf(k.token).refunds.length > 0).toBe(true)
        expect(await siparisler(c, k.cartId)).toHaveLength(0)
      })

      it("imzası sahte bildirim sipariş üretmez", async () => {
        const k = await kartSepeti("STK-SYH-38")
        await sim("/cf/pay", { token: k.token, webhook: 0 })
        await sim("/test/sahte-bildirim", { provider: "iyzico-sim_iyzico-sim", payload: { token: k.token, paymentConversationId: k.oturum.id, status: "SUCCESS" } })
        await bekle(7000)
        expect(await siparisler(c, k.cartId)).toHaveLength(0)
      })
    })

    describe("Havale/EFT (D-003 benzetimi)", () => {
      async function havaleSiparisi(sku: string) {
        const v = await varyant(c, sku)
        const cart = await sepetAc(api, o)
        await ekle(api, o, cart.id, v.id)
        const oturum = await odemeyeHazirla(api, o, cart.id, HAVALE)
        const r = await tamamla(cart.id)
        expect(r.type).toBe("order")
        return { cartId: cart.id, d: oturum.data, siparisId: r.order.id }
      }

      it("bekleyen sipariş, doğru transfer (2 bildirim) bir kez onaylar; ikinci transfer izlemeye düşer", async () => {
        const h = await havaleSiparisi("TKM-GMS-38")
        expect(await stok(c, "TKM-GMS-38")).toEqual({ stok: 3, rezerve: 1 })
        const d1 = await durum(h.cartId)
        expect(d1).toMatchObject({ durum: "bekliyor", saglayici: "havale", havale: { tutar: 2999 + 49, referans: h.d.reference } })
        expect(d1.havale.iban).toBeTruthy()
        expect(d1.havale.son_odeme).toBeTruthy()

        await sim("/havale/transfer", { reference: h.d.reference, amount: h.d.amount, webhook: 2 })
        const s = await bekleyin(() => siparis(c, h.siparisId), (x: any) => x.payment_collections?.[0]?.payments?.length > 0)
        expect(s.payment_collections[0].payments).toHaveLength(1)
        expect(s.payment_collections[0].payments[0].captures).toHaveLength(1)
        expect((await durum(h.cartId)).durum).toBe("onaylandi")

        await sim("/havale/transfer", { reference: h.d.reference, amount: h.d.amount, webhook: 1 })
        await bekle(7000)
        await mutabakat(); await mutabakat()
        const fazla = await izlemeler("fazla_havale")
        expect(fazla).toHaveLength(1)
        expect((await siparis(c, h.siparisId)).payment_collections[0].payments[0].captures).toHaveLength(1)
      })

      it("eksik tutar sevk başlatmaz, inceleme olarak görünür", async () => {
        const h = await havaleSiparisi("TKM-ANT-38")
        await sim("/havale/transfer", { reference: h.d.reference, amount: Number(h.d.amount) - 100, webhook: 1 })
        await bekle(7000)
        await mutabakat()
        expect((await siparis(c, h.siparisId)).payment_collections[0].payments ?? []).toHaveLength(0)
        expect(await izlemeler("yanlis_tutar")).toHaveLength(1)
        expect((await durum(h.cartId)).durum).toBe("incelemede")
      })

      it("süresi dolunca sipariş iptal, stok serbest; sonra gelen transfer izlemeye düşer, ödeme onaylanmaz", async () => {
        const h = await havaleSiparisi("TKM-SMP-38")
        const sonra = new Date(new Date(h.d.deadline).getTime() + 60_000)
        const r = await mutabakat({ simdi: sonra })
        expect(r.iptal_edilen_havale).toHaveLength(1)
        expect((await siparis(c, h.siparisId)).status).toBe("canceled")
        expect(await stok(c, "TKM-SMP-38")).toEqual({ stok: 3, rezerve: 0 })
        expect((await durum(h.cartId)).durum).toBe("suresi_doldu")

        await sim("/havale/transfer", { reference: h.d.reference, amount: h.d.amount, at: new Date(sonra.getTime() + 60_000).toISOString(), webhook: 1 })
        await bekle(7000)
        await mutabakat({ simdi: sonra })
        expect((await siparis(c, h.siparisId)).payment_collections[0].payments ?? []).toHaveLength(0)
        expect(await izlemeler("gec_havale")).toHaveLength(1)
      })

      it("referansı tutmayan transfer eşleşmeyen havale olarak izlenir", async () => {
        await sim("/havale/transfer", { reference: "YANLIS", amount: 100, webhook: 1 })
        await mutabakat(); await mutabakat()
        expect(await izlemeler("eslesmeyen_havale")).toHaveLength(1)
      })
    })

    describe("Trendyol ortak stok (sahte olaylar)", () => {
      it("Trendyol son çifti satınca sepet satırı tükendi olur, aynı olay iki kez gelirse stok bir kez düşer", async () => {
        const v = await varyant(c, "KLP-SYH-38")
        const cart = await sepetAc(api, o)
        await ekle(api, o, cart.id, v.id)
        const olay = { siparis_no: "TY-1001", sku: "KLP-SYH-38", adet: 1 }
        expect((await trendyolSatisIsle(c, olay)).yeni_stok).toBe(0)
        expect((await trendyolSatisIsle(c, olay)).islendi).toBe(false)
        expect(await stok(c, "KLP-SYH-38")).toEqual({ stok: 0, rezerve: 0 })
        const k = (await api.post(`/store/carts/${cart.id}/kontrol`, {}, o.h)).data
        expect(k.satirlar[0].durum).toBe("tukendi")
      })

      it("sitede ayrılmış son çift Trendyol'da da satılırsa aşım izlemeye düşer", async () => {
        const v = await varyant(c, "KLP-SYH-38")
        const cart = await sepetAc(api, o)
        await ekle(api, o, cart.id, v.id)
        await odemeyeHazirla(api, o, cart.id, "pp_system_default")
        expect((await tamamla(cart.id)).type).toBe("order")
        const r = await trendyolSatisIsle(c, { siparis_no: "TY-1002", sku: "KLP-SYH-38", adet: 1 })
        expect(r).toMatchObject({ asim: true, yeni_stok: 0, sitede_ayrilmis: 1 })
        expect(await izlemeler("trendyol_stok")).toHaveLength(1)
      })
    })
  },
})
