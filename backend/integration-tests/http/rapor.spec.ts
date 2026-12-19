import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { Modules } from "@medusajs/framework/utils"
import { denemeSiparisi, iadeTutari } from "../../src/lib/panel"
import { raporOlustur } from "../../src/lib/rapor"
import { Ortam, ekle, hata, ortamKur, sepetAc, siparisler, tamamla, varyant } from "./yardimci"

jest.setTimeout(120 * 1000)

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let o: Ortam
    let c: any
    let yonetici: { headers: Record<string, string> }
    beforeEach(async () => {
      c = getContainer(); o = await ortamKur(c)
      await api.post("/store/panel-kurulum", { eposta: "sahip@ornek.test", sifre: "gizli-sifre-1" }, o.h)
      const { data } = await api.post("/auth/user/emailpass", { email: "sahip@ornek.test", password: "gizli-sifre-1" })
      yonetici = { headers: { authorization: `Bearer ${data.token}` } }
    })
    async function siparis(skular: string[], asama = "yeni") {
      const cart = await sepetAc(api, o)
      for (const s of skular) await ekle(api, o, cart.id, (await varyant(c, s)).id)
      await tamamla(api, o, cart.id)
      const [id] = await siparisler(c, cart.id)
      await (c.resolve(Modules.ORDER) as any).updateOrders([{ id, metadata: { panel: { asama } } }])
      return id
    }

    it("satış, en çok satan ürün ve numara özeti; iptal satışa sayılmaz", async () => {
      expect((await hata(api.get("/admin/panel/raporlar")))?.status).toBe(401)
      await siparis(["KLP-KRM-37", "KLP-KRM-38"])
      await siparis(["KLP-KRM-38"], "kargoda")
      await siparis(["BLK-SYH-39"], "iptal").then((id) => (c.resolve(Modules.ORDER) as any).cancel(id))
      // Test siparişleri deneme ödemesiyle alındı: varsayılan raporda sayılmaz (T-CL-026).
      const gercek = (await api.get("/admin/panel/raporlar?gun=7", yonetici)).data
      expect(gercek.toplam).toMatchObject({ siparis: 0, ciro: 0, iptal: 0, deneme_haric: 2 })
      expect(gercek.deneme_dahil).toBe(false)
      const { data } = await api.get("/admin/panel/raporlar?gun=7&deneme=1", yonetici)
      expect(data.toplam).toMatchObject({ siparis: 2, adet: 3, iptal: 1, iade: 0, deneme_haric: 0 })
      expect(data.toplam.ciro).toBeGreaterThan(3 * 1799)
      expect(data.gunluk).toHaveLength(7)
      expect(data.gunluk[6]).toMatchObject({ siparis: 2, adet: 3 })
      expect(data.aylik).toHaveLength(12)
      expect(data.en_cok_satan[0]).toMatchObject({ handle: "kalp-krem", adet: 3, ciro: 3 * 1799,
        numaralar: [{ numara: "37", adet: 1 }, { numara: "38", adet: 2 }] })
      expect(data.numaralar).toEqual([{ numara: "37", adet: 1, oran: 33 }, { numara: "38", adet: 2, oran: 67 }])
      expect((await hata(api.get("/admin/panel/raporlar?gun=5", yonetici)))?.status).toBe(400)
    })

    it("deneme siparişi ayrılır; kısmi iade net cirodan düşer", () => {
      const odeme = (provider_id: string, data: any, refunds: number[] = []) =>
        ({ payment_collections: [{ payments: [{ captured_at: "2026-12-01T09:00:00Z", canceled_at: null, provider_id, data, refunds: refunds.map((amount) => ({ amount })) }] }] })
      expect(denemeSiparisi(odeme("pp_paytr_paytr", { test_modu: false }))).toBe(false)
      expect(denemeSiparisi(odeme("pp_paytr_paytr", { test_modu: true }))).toBe(true)
      expect(denemeSiparisi(odeme("pp_iyzico-sim_iyzico-sim", {}))).toBe(true)
      expect(denemeSiparisi(odeme("pp_system_default", {}))).toBe(true)
      expect(iadeTutari(odeme("pp_paytr_paytr", {}, [500, 249.5]))).toBe(749.5)

      const simdi = new Date("2026-12-01T10:00:00Z")
      const oz = (toplam: number, deneme: boolean, iade_tutari = 0) => ({ id: String(Math.random()), asama: "teslim", tarih: "2026-12-01T09:00:00Z",
        toplam, deneme, iade_tutari, urunler: [{ ad: "A", handle: "a", gorsel: null, adet: 1, birim_fiyat: toplam, sku: "X-Y-37", secenek: null }] }) as any
      const liste = [oz(2000, false, 750), oz(1000, false), oz(3000, true)]
      const r = raporOlustur(liste, 7, simdi)
      expect(r.toplam).toMatchObject({ siparis: 2, brut_ciro: 3000, iade: 750, ciro: 2250, ortalama_sepet: 1125, deneme_haric: 1 })
      expect(r.gunluk.at(-1)).toMatchObject({ siparis: 2, ciro: 2250 })
      expect(r.aylik.at(-1)).toMatchObject({ siparis: 2, ciro: 2250 })
      // Tam iade edilmiş sipariş ciroya 0 katar, eksiye düşürmez.
      expect(raporOlustur([oz(1000, false, 1000)], 7, simdi).toplam).toMatchObject({ ciro: 0, iade: 1000 })
      expect(raporOlustur(liste, 7, simdi, true).toplam).toMatchObject({ siparis: 3, ciro: 5250, deneme_haric: 0 })
    })

    it("günler ve aylar Türkiye saatine göre ayrılır", () => {
      const simdi = new Date("2026-12-01T10:00:00Z")
      const oz = (tarih: string) => ({ id: tarih, asama: "teslim", tarih, toplam: 100, urunler: [{ ad: "A", handle: "a", gorsel: null, adet: 1, birim_fiyat: 100, sku: "X-Y-36", secenek: null }] }) as any
      // 30 Kasım 22:00 UTC = 1 Aralık 01:00 Türkiye
      const r = raporOlustur([oz("2026-11-30T22:00:00Z"), oz("2026-11-30T20:00:00Z")], 7, simdi)
      expect(r.gunluk.at(-1)).toMatchObject({ gun: "2026-12-01", siparis: 1 })
      expect(r.gunluk.at(-2)).toMatchObject({ gun: "2026-11-30", siparis: 1 })
      expect(r.aylik.at(-1)).toMatchObject({ ay: "2026-12", siparis: 1 })
      expect(r.aylik.at(-2)).toMatchObject({ ay: "2026-11", siparis: 1 })
    })
  },
})
