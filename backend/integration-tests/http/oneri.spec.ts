import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { oneriIstegiMi, tercihleriAyikla } from "../../src/lib/oneri"
import { Ortam, ortamKur, stokAyarla } from "./yardimci"

// T-CL-010 (CG-020): SSS kutusundan katalog ürün önerisi. Sorular sentetik.
jest.setTimeout(240 * 1000)

const ORNEK = "Düğüne gideceğim, siyah elbisem var. Çok yüksek topuk giyemiyorum. 38 numara çantalı takım önerir misiniz?"

describe("Tercih ayıklama (birim)", () => {
  it("GPT'nin örnek sorusu: elbise rengi ayakkabı rengi sayılmaz, topuk sınırı belirsiz", () => {
    expect(tercihleriAyikla(ORNEK)).toEqual({ secki: "davet", numara: "38", takim: true, topukBelirsiz: true })
  })

  it("renk, bütçe, cm sınırı ve takım tercihi", () => {
    expect(tercihleriAyikla("Ofis için krem renk, en fazla 5 cm topuklu, 1.600 TL'ye kadar ayakkabı arıyorum, çantasız"))
      .toEqual({ secki: "ofis", renk: "krem", topukMax: 5, butce: 1600, takim: false })
    expect(tercihleriAyikla("Günlük giymek için 37 numara siyah bir model önerir misiniz")).toEqual({ secki: "gunluk", renk: "siyah", numara: "37" })
  })

  it("öneri isteği ile sıradan soru ayrılır", () => {
    expect(oneriIstegiMi(ORNEK)).toBe(true)
    expect(oneriIstegiMi("Davet için 39 numara takım arıyorum")).toBe(true)
    expect(oneriIstegiMi("İade etmek istiyorum")).toBe(false)
    expect(oneriIstegiMi("38 numara var mı?")).toBe(false)
    expect(oneriIstegiMi("Topuk boyu kaç cm?")).toBe(false)
  })
})

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let o: Ortam
    let c: any
    beforeEach(async () => { c = getContainer(); o = await ortamKur(c) })
    const sor = async (soru: string, handle?: string) => (await api.post("/store/sss", { soru, handle }, o.h)).data

    it("belirsiz topuk sınırında tek kısa soru sorar; cevapla birlikte 1-3 öneri verir", async () => {
      const ilk = await sor(ORNEK)
      expect(ilk).toMatchObject({ bulundu: true, tur: "soru" })
      expect(ilk.cevaplar[0].cevap).toMatch(/en fazla kaç cm/)
      const r = await sor(ORNEK + " En fazla 5 cm")
      expect(r.tur).toBe("oneri")
      expect(r.oneriler.length).toBeGreaterThanOrEqual(1)
      expect(r.oneriler.length).toBeLessThanOrEqual(3)
      for (const x of r.oneriler) {
        expect(["gumus-takim", "sampanya-takim", "antrasit-takim"]).toContain(x.handle) // 5 cm bilinen takımlar
        expect(x).toMatchObject({ topuk_cm: 5, canta_dahil: true, link: "/urun/" + x.handle, fiyat: expect.any(Number) })
        expect(x.gerekce).toMatch(/38 numara stokta/)
      }
    })

    it("topuk yüksekliği bilinmeyen model sınıra uygun sayılmaz", async () => {
      // Stiletto takımların yüksekliği bilinmiyor: siyah stiletto takım 5 cm sınırında önerilmez.
      const r = await sor("Davet için siyah çantalı takım önerir misiniz, topuk en fazla 5 cm olsun")
      expect(r.tur).toBe("oneri_yok")
      expect(r.degistir).toEqual(expect.arrayContaining(["renk", "topuk sınırı"]))
      expect(r.oneriler).toBeUndefined()
    })

    it("stokta olmayan numara önerilmez; kısıt gevşetilmeden söylenir", async () => {
      await stokAyarla(c, "TKM-GMS-38", 0); await stokAyarla(c, "TKM-SMP-38", 0); await stokAyarla(c, "TKM-ANT-38", 0)
      const r = await sor(ORNEK + " 5 cm")
      expect(r.tur).toBe("oneri_yok")
      expect(r.degistir).toContain("38 numara")
      expect(r.cevaplar[0].cevap).toMatch(/değiştirirseniz/)
      await stokAyarla(c, "TKM-GMS-38", 3)
      expect((await sor(ORNEK + " 5 cm")).oneriler.map((x: any) => x.handle)).toEqual(["gumus-takim"])
    })

    it("bütçe aşan model önerilmez", async () => {
      const r = await sor("Davet için 2000 TL'ye kadar çantalı takım önerir misiniz?")
      expect(r.tur).toBe("oneri_yok")
      expect(r.degistir).toEqual(expect.arrayContaining(["bütçe"]))
      const ucuz = await sor("Ofis için 1600 TL'ye kadar 39 numara model önerir misiniz?")
      expect(ucuz.tur).toBe("oneri")
      for (const x of ucuz.oneriler) expect(x.fiyat).toBeLessThanOrEqual(1600)
    })

    it("hiçbir tercih değişikliğiyle sonuç çıkmıyorsa genel mesaj", async () => {
      const r = await sor("Günlük için gümüş çantalı takım, 39 numara, en fazla 1000 TL önerir misiniz?")
      expect(r.tur).toBe("oneri_yok")
      expect(r.degistir).toEqual([])
    })

    it("mevcut SSS akışı korunur", async () => {
      expect((await sor("Ayağım geniş, hangi modeli önerirsiniz?")).cevaplar[0].konu).toBe("genis-ayak")
      expect((await sor("Kargo ücreti ne kadar?")).cevaplar[0].cevap).toMatch(/49 TL/)
      expect((await sor("Kalıbı dar mı?", "blok-siyah")).cevaplar[0].konu).toBe("kalip")
    })
  },
})
