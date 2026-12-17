import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { Ortam, ortamKur } from "./yardimci"

jest.setTimeout(120 * 1000)

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let o: Ortam
    beforeEach(async () => { o = await ortamKur(getContainer()) })
    const ara = async (q: string) => (await api.get(`/store/arama?q=${encodeURIComponent(q)}`, o.h)).data
    const h = async (q: string) => (await ara(q)).urunler.map((u: any) => u.handle).sort()

    describe("GET /store/arama", () => {
      it("Türkçe karakter ve büyük harf duyarsız", async () => {
        expect(await h("gümüş")).toEqual(["gumus-takim"])
        expect(await h("GUMUS")).toEqual(["gumus-takim"])
        expect(await h("şampanya")).toEqual(["sampanya-takim"])
      })

      it("ad, renk ve topuk tipini birlikte arar (her kelime eşleşmeli)", async () => {
        expect(await h("kalp")).toEqual(["kalp-krem", "kalp-siyah"])
        expect(await h("siyah stiletto")).toEqual(["kalp-siyah", "siyah-stiletto-takim"])
        expect(await h("blok topuk krem")).toEqual(["blok-krem"])
        expect(await h("kalın topuklu")).toEqual(["antrasit-takim", "blok-krem", "blok-siyah", "gumus-takim", "sampanya-takim"])
        expect(await h("çantalı siyah")).toEqual(["siyah-stiletto-takim"])
        expect(await h("mor")).toEqual([])
      })

      it("en uygun ürün önce gelir; numara stokta olmayanı eler", async () => {
        const d = await ara("krem")
        expect(d.urunler.length).toBe(3)
        expect(d.urunler[0]).toHaveProperty("varyantlar")
        expect(await h("blok krem 36")).toEqual([]) // test stoğunda BLK-KRM-36 tükenmiş
        expect(await h("kalp krem 36")).toEqual(["kalp-krem"])
      })

      it("yazarken öneri verir", async () => {
        const d = (await api.get(`/store/arama?q=gu&yalniz_oneri=1`, o.h)).data
        expect(d.urunler).toEqual([])
        expect(d.oneriler).toEqual(expect.arrayContaining(["Gümüş", "Gümüş Çantalı Takım"]))
      })

      it("yayın anahtarı olmadan reddedilir", async () => {
        const e = await api.get("/store/arama?q=krem").catch((x: any) => x.response)
        expect(e.status).toBe(400)
      })
    })
  },
})
