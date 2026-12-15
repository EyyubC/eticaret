import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { Ortam, ortamKur } from "./yardimci"

jest.setTimeout(120 * 1000)

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let o: Ortam
    beforeEach(async () => { o = await ortamKur(getContainer()) })

    describe("GET /store/katalog", () => {
      it("yayın anahtarı olmadan reddedilir", async () => {
        const e = await api.get("/store/katalog").catch((x: any) => x.response)
        expect(e.status).toBe(400)
      })

      it("altı modeli fotoğrafsız, numara ve stok tablosuyla döner", async () => {
        const { data } = await api.get("/store/katalog", o.h)
        expect(data.sayi).toBe(6)
        expect(data.filtreler.numaralar).toEqual(["36", "37", "38", "39", "40", "41", "42", "43", "44"])
        expect(data.filtreler.seckiler.map((s: any) => s.handle).sort()).toEqual(["davet", "gunluk", "ofis"])
        const kds = data.urunler.find((u: any) => u.handle === "klasik-deri-sneaker")
        expect(kds.gorsel).toBeNull()
        expect(kds.fiyat).toEqual({ en_az: 1299, en_cok: 1299, para_birimi: "try", kdv_dahil: true })
        expect(kds.kalip).toBe("normal")
        expect(kds.topuk_cm).toBe(3)
        expect(kds.renkler.map((r: any) => r.slug).sort()).toEqual(["beyaz", "siyah"])
        const v = (s: string) => kds.varyantlar.find((x: any) => x.sku === s)
        expect(v("KDS-BYZ-36")).toMatchObject({ renk: "Beyaz", numara: "36", stok: 0, son_cift: false, fiyat: 1299 })
        expect(v("KDS-SYH-40")).toMatchObject({ stok: 1, son_cift: true })
        expect(v("KDS-SYH-41")).toMatchObject({ stok: 3, son_cift: false })
      })

      it("seçki, renk, numara, kalıp ve stokta filtreleri", async () => {
        const g = async (qs: string) => (await api.get(`/store/katalog?${qs}`, o.h)).data.urunler.map((u: any) => u.handle).sort()
        expect(await g("secki=davet")).toEqual(["deri-oxford", "stiletto", "suet-loafer"])
        expect(await g("secki=ofis&kalip=dar")).toEqual(["deri-oxford"])
        expect(await g("renk=beyaz&numara=37")).toEqual(["klasik-deri-sneaker"])
        // Beyaz 36 tükendi: yalnız stoktakiler istenince sneaker çıkmaz, istenmezse çıkar.
        expect(await g("renk=beyaz&numara=36")).toEqual(["klasik-deri-sneaker"])
        expect(await g("renk=beyaz&numara=36&stokta=1")).toEqual([])
        expect(await g("numara=44&stokta=1")).toEqual(["deri-oxford", "kisa-bot", "klasik-deri-sneaker", "suet-loafer"])
      })

      it("ürün adresiyle (handle) tek ürün", async () => {
        const { data } = await api.get("/store/katalog?handle=stiletto", o.h)
        expect(data.urunler.map((u: any) => u.ad)).toEqual(["Stiletto"])
        expect(data.urunler[0].topuk_cm).toBe(9)
      })

      it("standart Store API aynı stok ve fiyatı verir", async () => {
        const { data } = await api.get(`/store/products?handle=klasik-deri-sneaker&region_id=${o.region_id}&fields=*variants.calculated_price,+variants.inventory_quantity,+variants.sku`, o.h)
        const v = data.products[0].variants.find((x: any) => x.sku === "KDS-SYH-40")
        expect(v.inventory_quantity).toBe(1)
        expect(v.calculated_price.calculated_amount).toBe(1299)
      })
    })
  },
})
