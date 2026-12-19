import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { DENEME_MUSTERI, Ortam, bekleyin, ekle, hata, odemeyeHazirla, ortamKur, sepetAc, siparisler, stok, varyant } from "./yardimci"

// Mağaza paneli: ilk kurulum, giriş, sipariş aşamaları, DHL takip, ürün ve soru yönetimi.
const SIM_PORT = 9612
process.env.SIM_BANK_URL = `http://localhost:${SIM_PORT}`
jest.setTimeout(240 * 1000)
const KART = "pp_iyzico-sim_iyzico-sim"

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let o: Ortam
    let c: any
    let banka: any
    let yonetici: { headers: Record<string, string> }
    const sim = async (yol: string, govde: any = {}) =>
      (await fetch(`${process.env.SIM_BANK_URL}${yol}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(govde) })).json()

    beforeAll(async () => {
      const { simBankaKur } = require("../../sim/sim-banka.js")
      banka = simBankaKur({ port: SIM_PORT, medusaUrl: api.defaults.baseURL })
      await banka.dinle()
    })
    afterAll(async () => { await banka?.kapat() })
    beforeEach(async () => {
      c = getContainer(); o = await ortamKur(c); await sim("/reset")
      expect((await api.get("/store/panel-kurulum", o.h)).data.kurulu).toBe(false)
      await api.post("/store/panel-kurulum", { eposta: "sahip@ornek.test", sifre: "gizli-sifre-1" }, o.h)
      const { data } = await api.post("/auth/user/emailpass", { email: "sahip@ornek.test", password: "gizli-sifre-1" })
      yonetici = { headers: { authorization: `Bearer ${data.token}` } }
    })

    async function odenmisSiparis(sku: string, eposta = "musteri@ornek.test") {
      const v = await varyant(c, sku)
      const cart = await sepetAc(api, o, { ...DENEME_MUSTERI, eposta })
      await ekle(api, o, cart.id, v.id)
      const oturum = await odemeyeHazirla(api, o, cart.id, KART)
      await sim("/cf/pay", { token: oturum.data.token, webhook: 1 })
      const [id] = await bekleyin(() => siparisler(c, cart.id), (x) => x.length > 0)
      return id as string
    }

    it("ilk kurulum bir kez yapılır; panel girişsiz açılmaz", async () => {
      expect((await api.get("/store/panel-kurulum", o.h)).data.kurulu).toBe(true)
      const ikinci = await hata(api.post("/store/panel-kurulum", { eposta: "baska@ornek.test", sifre: "baska-sifre-1" }, o.h))
      expect(ikinci?.status).toBe(400)
      expect((await hata(api.get("/admin/panel/ozet")))?.status).toBe(401)
      expect((await api.get("/admin/panel/ozet", yonetici)).status).toBe(200)
    })

    it("sipariş: yeni → hazırlanıyor → kargoda (DHL) → teslim; müşteri takip eder; özet sayar", async () => {
      const id = await odenmisSiparis("BLK-SYH-39")
      let l = (await api.get("/admin/panel/siparisler?sekme=yeni", yonetici)).data
      expect(l.siparisler.map((s: any) => s.id)).toEqual([id])
      const no = l.siparisler[0].no
      let oz = (await api.get("/admin/panel/ozet", yonetici)).data
      expect(oz.sayilar.yeni).toBe(1)
      // Test siparişi deneme ödemesiyle alındı: satış toplamına girmez, ayrıca sayılır (T-CL-026).
      expect(oz.satis.bugun).toBe(0)
      expect(oz.satis.deneme_ay).toBe(1)
      expect(l.siparisler[0].deneme).toBe(true)

      const takip = async () => (await api.post("/store/siparis-takip", { no, eposta: "MUSTERI@ornek.test" }, o.h)).data
      expect((await takip()).asama).toBe("yeni")
      expect((await hata(api.post("/store/siparis-takip", { no, eposta: "yanlis@ornek.test" }, o.h)))?.status).toBe(404)

      expect((await hata(api.post(`/admin/panel/siparisler/${id}`, { islem: "teslim" }, yonetici)))?.status).toBe(400)
      await api.post(`/admin/panel/siparisler/${id}`, { islem: "onayla" }, yonetici)
      expect((await hata(api.post(`/admin/panel/siparisler/${id}`, { islem: "kargola", takip_no: "x" }, yonetici)))?.status).toBe(400)
      const k = (await api.post(`/admin/panel/siparisler/${id}`, { islem: "kargola", takip_no: "1234567890" }, yonetici)).data.siparis
      expect(k).toMatchObject({ asama: "kargoda", takip_no: "1234567890" })
      expect(k.takip_linki).toContain("1234567890")
      const t = await takip()
      expect(t).toMatchObject({ asama: "kargoda", kargo: { firma: "DHL", takip_no: "1234567890" } })
      await api.post(`/admin/panel/siparisler/${id}`, { islem: "teslim" }, yonetici)
      l = (await api.get("/admin/panel/siparisler?sekme=teslim", yonetici)).data
      expect(l.sayilar).toMatchObject({ yeni: 0, hazirlaniyor: 0, kargoda: 0, teslim: 1 })
      oz = (await api.get("/admin/panel/ozet", yonetici)).data
      expect(oz.satis.deneme_ay).toBe(1)
    })

    it("hazırlanan sipariş iptal edilince stok geri gelir, satışa sayılmaz, kargolanamaz", async () => {
      const id = await odenmisSiparis("KLP-KRM-37")
      expect(await stok(c, "KLP-KRM-37")).toEqual({ stok: 3, rezerve: 1 })
      await api.post(`/admin/panel/siparisler/${id}`, { islem: "onayla" }, yonetici)
      await api.post(`/admin/panel/siparisler/${id}`, { islem: "iptal" }, yonetici)
      expect(await stok(c, "KLP-KRM-37")).toEqual({ stok: 3, rezerve: 0 })
      const l = (await api.get("/admin/panel/siparisler?sekme=iptal", yonetici)).data
      expect(l.siparisler.map((s: any) => s.id)).toEqual([id])
      expect((await api.get("/admin/panel/ozet", yonetici)).data.satis).toMatchObject({ bugun: 0, deneme_ay: 0 })
      expect((await hata(api.post(`/admin/panel/siparisler/${id}`, { islem: "kargola", takip_no: "1234567890" }, yonetici)))?.status).toBe(400)
    })

    it("ürün: fiyat değişir, numara kapanır/açılır, yayından kalkar; vitrin aynısını görür", async () => {
      const urunler = (await api.get("/admin/panel/urunler", yonetici)).data.urunler
      const u = urunler.find((x: any) => x.handle === "blok-siyah")
      const n39 = u.numaralar.find((n: any) => n.numara === "39")
      expect(n39.acik).toBe(true)
      let y = (await api.post(`/admin/panel/urunler/${u.id}`, { fiyat: 1999, numaralar: { [n39.variant_id]: false } }, yonetici)).data.urun
      expect(y.fiyat).toBe(1999)
      expect(y.numaralar.find((n: any) => n.numara === "39").acik).toBe(false)
      const kat = async () => (await api.get("/store/katalog?handle=blok-siyah", o.h)).data.urunler?.[0]
      const k = await kat()
      expect(k.varyantlar.find((v: any) => v.numara === "39").stok).toBe(0)
      expect(k.fiyat.en_az).toBe(1999)
      const cart = await sepetAc(api, o)
      expect((await hata(ekle(api, o, cart.id, n39.variant_id)))?.status).toBe(400)

      y = (await api.post(`/admin/panel/urunler/${u.id}`, { numaralar: { [n39.variant_id]: true } }, yonetici)).data.urun
      expect(y.numaralar.find((n: any) => n.numara === "39").acik).toBe(true)
      await api.post(`/admin/panel/urunler/${u.id}`, { yayinda: false }, yonetici)
      expect(await kat()).toBeUndefined()
    })

    it("soru: müşteri sorar, panelde bekler, cevaplanınca vitrinde görünür, gizlenince kalkar", async () => {
      const sor = { handle: "kalp-krem", soru: "Kalıbı dar mı, bir numara büyük mü almalıyım?", ad: "Ayşe" }
      await api.post("/store/sorular", sor, o.h)
      await api.post("/store/sorular", sor, o.h) // aynı soru iki kez gelirse tek kayıt
      expect((await hata(api.post("/store/sorular", { handle: "yok-boyle", soru: "Bu ürün var mı acaba?" }, o.h)))?.status).toBe(404)
      expect((await api.get("/store/sorular?handle=kalp-krem", o.h)).data.sorular).toHaveLength(0)
      const bekleyen = (await api.get("/admin/panel/sorular?durum=bekliyor", yonetici)).data.sorular
      expect(bekleyen).toHaveLength(1)
      expect((await api.get("/admin/panel/ozet", yonetici)).data.sayilar.bekleyen_soru).toBe(1)
      await api.post(`/admin/panel/sorular/${bekleyen[0].id}`, { cevap: "Kalıbı standarttır, kendi numaranızı alın." }, yonetici)
      const vitrin = (await api.get("/store/sorular?handle=kalp-krem", o.h)).data.sorular
      expect(vitrin).toEqual([expect.objectContaining({ ad: "Ayşe", cevap: "Kalıbı standarttır, kendi numaranızı alın." })])
      await api.post(`/admin/panel/sorular/${bekleyen[0].id}`, { gizle: true }, yonetici)
      expect((await api.get("/store/sorular?handle=kalp-krem", o.h)).data.sorular).toHaveLength(0)
    })
  },
})
