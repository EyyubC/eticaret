import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { Modules } from "@medusajs/framework/utils"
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
      const { data } = await api.get("/admin/panel/raporlar?gun=7", yonetici)
      expect(data.toplam).toMatchObject({ siparis: 2, adet: 3, iptal: 1 })
      expect(data.toplam.ciro).toBeGreaterThan(3 * 1799)
      expect(data.gunluk).toHaveLength(7)
      expect(data.gunluk[6]).toMatchObject({ siparis: 2, adet: 3 })
      expect(data.aylik).toHaveLength(12)
      expect(data.en_cok_satan[0]).toMatchObject({ handle: "kalp-krem", adet: 3, ciro: 3 * 1799,
        numaralar: [{ numara: "37", adet: 1 }, { numara: "38", adet: 2 }] })
      expect(data.numaralar).toEqual([{ numara: "37", adet: 1, oran: 33 }, { numara: "38", adet: 2, oran: 67 }])
      expect((await hata(api.get("/admin/panel/raporlar?gun=5", yonetici)))?.status).toBe(400)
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
