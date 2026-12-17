import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { Ortam, ortamKur } from "./yardimci"

jest.setTimeout(120 * 1000)

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let o: Ortam
    beforeEach(async () => { o = await ortamKur(getContainer()) })

    describe("SEO uçları", () => {
      it("site haritası sabit sayfaları ve yayındaki 10 ürünü verir; alan adı yokken site kapalı", async () => {
        const { data } = await api.get("/store/seo/site-haritasi", o.h)
        expect(data.site).toBe("http://127.0.0.1:3000")
        expect(data.dizinlensin).toBe(false)
        expect(data.robots).toContain("Disallow: /")
        const urunler = data.adresler.filter((a: any) => a.tur === "urun")
        expect(urunler).toHaveLength(10)
        expect(urunler.find((a: any) => a.adres.endsWith("/urun/kalp-siyah"))).toMatchObject({
          guncelleme: expect.any(String), gorseller: ["http://127.0.0.1:3000/urunler/kalp-siyah/1.jpg"],
        })
        expect(data.adresler.filter((a: any) => a.tur === "sayfa").map((a: any) => a.adres)).toContain("http://127.0.0.1:3000/")
      })

      it("ürün sayfası başlık, açıklama ve Google ürün verisi (fiyat, stok, iade)", async () => {
        const { data } = await api.get("/store/seo/urun/kalp-siyah", o.h)
        expect(data.baslik).toMatch(/^Kalp Tokalı Stiletto Siyah \| /)
        expect(data.baslik.length).toBeLessThanOrEqual(60)
        expect(data.aciklama.length).toBeLessThanOrEqual(160)
        expect(data.kanonik).toBe("http://127.0.0.1:3000/urun/kalp-siyah")
        expect(data.json_ld).toMatchObject({ "@type": "ProductGroup", productGroupID: "kalp", color: "Siyah" })
        const v38 = data.json_ld.hasVariant.find((v: any) => v.sku === "KLP-SYH-38")
        expect(v38.offers).toMatchObject({ price: "1799.00", priceCurrency: "TRY", availability: "https://schema.org/InStock" })
        expect(v38.offers.hasMerchantReturnPolicy.merchantReturnDays).toBe(14)
        const blok = (await api.get("/store/seo/urun/blok-krem", o.h)).data
        expect(blok.json_ld.hasVariant.find((v: any) => v.sku === "BLK-KRM-36").offers.availability).toBe("https://schema.org/OutOfStock")
      })

      it("olmayan ürün 404", async () => {
        const e = await api.get("/store/seo/urun/yok-boyle", o.h).catch((x: any) => x.response)
        expect(e.status).toBe(404)
      })
    })
  },
})
