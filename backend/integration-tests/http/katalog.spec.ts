import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { kaldirilanNumaralariSil } from "../../src/lib/numara-temizle"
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

      it("10 kartı kart adresi, renk, kategori ve numara/stok tablosuyla döner", async () => {
        const { data } = await api.get("/store/katalog", o.h)
        expect(data.sayi).toBe(10)
        expect(data.urunler.map((u: any) => u.kart_handle).sort()).toEqual([
          "antrasit-takim", "blok-krem", "blok-siyah", "gumus-takim", "kalp-krem", "kalp-siyah", "krem-stiletto-takim", "sampanya-takim", "sivri-kahve", "siyah-stiletto-takim"])
        expect(data.filtreler.numaralar).toEqual(["36", "37", "38", "39", "40"])
        expect(data.filtreler.kategoriler.map((k: any) => k.kod).sort()).toEqual(["klasik", "stiletto", "takim"])
        const kalp = data.urunler.find((u: any) => u.handle === "kalp-siyah")
        expect(kalp).toMatchObject({
          kart_handle: "kalp-siyah", model: "kalp", kategori: "stiletto", renk: { ad: "Siyah", slug: "siyah" },
          seckiler: expect.arrayContaining(["davet", "ofis"]), topuk_tipi: "ince", topuk_cm: null, malzeme: null, icerik: "ayakkabi",
          fiyat: { en_az: 1799, en_cok: 1799, para_birimi: "try", kdv_dahil: true },
          diger_renkler: [{ handle: "kalp-krem", renk: { ad: "Krem", slug: "krem" } }],
        })
        expect(kalp.varyantlar.find((v: any) => v.sku === "KLP-SYH-38")).toMatchObject({ numara: "38", stok: 1, son_cift: true, fiyat: 1799 })
        const blok = data.urunler.find((u: any) => u.handle === "blok-krem")
        expect(blok.varyantlar.find((v: any) => v.sku === "BLK-KRM-36")).toMatchObject({ stok: 0, son_cift: false })
        expect(blok.stokta_numaralar).not.toContain("36")
        const takim = data.urunler.find((u: any) => u.handle === "antrasit-takim")
        expect(takim).toMatchObject({ icerik: "ayakkabi+canta", kategori: "takim" })
        expect(takim.diger_renkler.map((d: any) => d.handle).sort()).toEqual(["gumus-takim", "sampanya-takim"])
      })

      it("seçki, kategori, renk, numara ve stokta filtreleri", async () => {
        const g = async (qs: string) => (await api.get(`/store/katalog?${qs}`, o.h)).data.urunler.map((u: any) => u.handle).sort()
        expect(await g("secki=gunluk")).toEqual(["blok-krem", "blok-siyah"])
        expect(await g("kategori=takim")).toEqual(["antrasit-takim", "gumus-takim", "krem-stiletto-takim", "sampanya-takim", "siyah-stiletto-takim"])
        expect(await g("secki=ofis&kategori=stiletto")).toEqual(["kalp-krem", "kalp-siyah", "sivri-kahve"])
        expect(await g("renk=siyah")).toEqual(["blok-siyah", "kalp-siyah", "siyah-stiletto-takim"])
        expect(await g("renk=krem&numara=36")).toEqual(["blok-krem", "kalp-krem", "krem-stiletto-takim"])
        expect(await g("renk=krem&numara=36&stokta=1")).toEqual(["kalp-krem", "krem-stiletto-takim"])
        expect(await g("topuk_tipi=blok")).toEqual(["antrasit-takim", "blok-krem", "blok-siyah", "gumus-takim", "sampanya-takim"])
        expect(await g("topuk_tipi=ince")).toEqual(["kalp-krem", "kalp-siyah", "krem-stiletto-takim", "sivri-kahve", "siyah-stiletto-takim"])
        expect(await g("topuk_tipi=geometrik")).toEqual([])
      })

      it("güncellemede mağazada olmayan numaralar silinir (35 ve 41 artık kurulmaz)", async () => {
        const numaralar = async () => (await api.get("/store/katalog?handle=blok-siyah", o.h)).data.urunler[0].varyantlar.map((v: any) => v.numara)
        expect(await numaralar()).toEqual(["36", "37", "38", "39", "40"])
        expect(await kaldirilanNumaralariSil(getContainer())).toBe(0)
        // Eski kurulumdaki 35/41 yerine aynı silme yolu 40 ile denenir: 10 kartta 10 varyant.
        expect(await kaldirilanNumaralariSil(getContainer(), ["40"])).toBe(10)
        expect(await numaralar()).toEqual(["36", "37", "38", "39"])
        const k = (await api.get("/store/katalog", o.h)).data
        expect(k.filtreler.numaralar).toEqual(["36", "37", "38", "39"])
      })

      it("kart adresiyle tek ürün, diğer renkleriyle", async () => {
        const { data } = await api.get("/store/katalog?handle=blok-krem", o.h)
        expect(data.urunler.map((u: any) => u.handle)).toEqual(["blok-krem"])
        expect(data.urunler[0].diger_renkler.map((d: any) => d.handle)).toEqual(["blok-siyah"])
      })

      it("standart Store API aynı stok ve fiyatı verir", async () => {
        const { data } = await api.get(`/store/products?handle=kalp-siyah&region_id=${o.region_id}&fields=*variants.calculated_price,+variants.inventory_quantity,+variants.sku`, o.h)
        const v = data.products[0].variants.find((x: any) => x.sku === "KLP-SYH-38")
        expect(v.inventory_quantity).toBe(1)
        expect(v.calculated_price.calculated_amount).toBe(1799)
      })
    })
  },
})
