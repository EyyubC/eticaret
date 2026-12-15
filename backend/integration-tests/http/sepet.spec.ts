import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { updateProductVariantsWorkflow } from "@medusajs/medusa/core-flows"
import { Ortam, ekle, hata, ortamKur, sepetAc, stok, stokAyarla, tamamla, varyant } from "./yardimci"

jest.setTimeout(180 * 1000)

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let o: Ortam
    let c: any
    beforeEach(async () => { c = getContainer(); o = await ortamKur(c) })

    describe("Üyeliksiz çok satırlı sepet", () => {
      it("aynı varyant adet artırır, farklı numara ayrı satır olur, kargo sepet başına bir kez", async () => {
        const s41 = await varyant(c, "BLK-SYH-39"), s42 = await varyant(c, "BLK-SYH-40"), lf = await varyant(c, "KLP-KRM-37")
        const cart = await sepetAc(api, o)
        await ekle(api, o, cart.id, s41.id)
        await ekle(api, o, cart.id, s41.id)
        await ekle(api, o, cart.id, s42.id)
        let sepet = await ekle(api, o, cart.id, lf.id)
        const satir = (id: string) => sepet.items.filter((i: any) => i.variant_id === id)
        expect(sepet.items).toHaveLength(3)
        expect(satir(s41.id)).toHaveLength(1)
        expect(satir(s41.id)[0].quantity).toBe(2)
        expect(satir(s42.id)[0].quantity).toBe(1)

        const { data: { shipping_options } } = await api.get(`/store/shipping-options?cart_id=${cart.id}`, o.h)
        sepet = (await api.post(`/store/carts/${cart.id}/shipping-methods`, { option_id: shipping_options[0].id }, o.h)).data.cart
        expect(sepet.shipping_methods).toHaveLength(1)
        // KDV dahil fiyatlar: toplam = 3×1499 + 1799 + 49 kargo
        expect(sepet.item_total).toBe(3 * 1499 + 1799)
        expect(sepet.shipping_total).toBe(49)
        expect(sepet.total).toBe(3 * 1499 + 1799 + 49)
        expect(sepet.tax_total).toBeGreaterThan(0)
      })

      it("fiyatı istemci belirleyemez", async () => {
        const v = await varyant(c, "BLK-SYH-39")
        const cart = await sepetAc(api, o)
        const e = await hata(api.post(`/store/carts/${cart.id}/line-items`, { variant_id: v.id, quantity: 1, unit_price: 1 }, o.h))
        expect(e?.status).toBe(400)
      })

      it("tükenmiş numara ve stoktan fazla adet satır bazlı reddedilir", async () => {
        const yok = await varyant(c, "BLK-KRM-35"), son = await varyant(c, "KLP-SYH-38")
        const cart = await sepetAc(api, o)
        expect((await hata(ekle(api, o, cart.id, yok.id)))?.data?.code).toBe("insufficient_inventory")
        expect((await hata(ekle(api, o, cart.id, son.id, 2)))?.data?.code).toBe("insufficient_inventory")
        const sepet = await ekle(api, o, cart.id, son.id, 1)
        const line = sepet.items[0]
        expect((await hata(api.post(`/store/carts/${cart.id}/line-items/${line.id}`, { quantity: 2 }, o.h)))?.data?.code).toBe("insufficient_inventory")
      })
    })

    describe("POST /store/carts/:id/kontrol", () => {
      it("stok bitince, azalınca ve fiyat değişince satırı işaretler, sepeti silmez", async () => {
        const a = await varyant(c, "BLK-SYH-39"), b = await varyant(c, "SVR-KHV-40"), d = await varyant(c, "STK-SYH-36")
        const cart = await sepetAc(api, o)
        await ekle(api, o, cart.id, a.id, 2)
        await ekle(api, o, cart.id, b.id, 1)
        await ekle(api, o, cart.id, d.id, 1)
        let k = (await api.post(`/store/carts/${cart.id}/kontrol`, {}, o.h)).data
        expect(k.uygun).toBe(true)

        await stokAyarla(c, "BLK-SYH-39", 1) // ör. Trendyol'da 2 çift satıldı
        await stokAyarla(c, "SVR-KHV-40", 0)
        await updateProductVariantsWorkflow(c).run({ input: { selector: { id: d.id }, update: { prices: [{ amount: 1699, currency_code: "try" }] } } })

        k = (await api.post(`/store/carts/${cart.id}/kontrol`, {}, o.h)).data
        const s = (sku: string) => k.satirlar.find((x: any) => x.sku === sku)
        expect(k.uygun).toBe(false)
        expect(s("BLK-SYH-39")).toMatchObject({ durum: "stok_yetersiz", adet: 2, mevcut: 1 })
        expect(s("SVR-KHV-40")).toMatchObject({ durum: "tukendi", mevcut: 0 })
        expect(s("STK-SYH-36")).toMatchObject({ durum: "fiyat_degisti", birim_fiyat: 2999, guncel_fiyat: 1699 })
        expect(k.neden).toBe("satir_sorunu")
        // Aynı satırda stok ve fiyat birlikte değişirse ikisi de görünür
        await updateProductVariantsWorkflow(c).run({ input: { selector: { id: a.id }, update: { prices: [{ amount: 1399, currency_code: "try" }] } } })
        const k2 = (await api.post(`/store/carts/${cart.id}/kontrol`, {}, o.h)).data
        expect(k2.satirlar.find((x: any) => x.sku === "BLK-SYH-39")).toMatchObject({ durum: "stok_yetersiz", sorunlar: ["stok_yetersiz", "fiyat_degisti"], guncel_fiyat: 1399 })
        const { data } = await api.get(`/store/carts/${cart.id}`, o.h)
        expect(data.cart.items).toHaveLength(3)
      })
    })

    describe("Kontrol uç durumları", () => {
      it("boş sepet uygun değildir", async () => {
        const cart = await sepetAc(api, o)
        const k = (await api.post(`/store/carts/${cart.id}/kontrol`, {}, o.h)).data
        expect(k).toMatchObject({ uygun: false, neden: "sepet_bos", satirlar: [] })
      })

      it("tamamlanmış sepet uygun değildir", async () => {
        const v = await varyant(c, "BLK-SYH-41")
        const cart = await sepetAc(api, o)
        await ekle(api, o, cart.id, v.id)
        expect((await tamamla(api, o, cart.id)).type).toBe("order")
        const k = (await api.post(`/store/carts/${cart.id}/kontrol`, {}, o.h)).data
        expect(k).toMatchObject({ uygun: false, neden: "sepet_tamamlandi", tamamlandi: true })
      })

      it("fiyatı kaldırılan ürün fiyat_yok olarak durdurulur", async () => {
        const v = await varyant(c, "SVR-KHV-39")
        const cart = await sepetAc(api, o)
        await ekle(api, o, cart.id, v.id)
        const pricing = c.resolve("pricing")
        const query = c.resolve("query")
        const { data: [pv] } = await query.graph({ entity: "product_variant", fields: ["price_set.id", "price_set.prices.id"], filters: { id: v.id } })
        await pricing.removePrices(pv.price_set.prices.map((p: any) => p.id))
        const k = (await api.post(`/store/carts/${cart.id}/kontrol`, {}, o.h)).data
        expect(k.uygun).toBe(false)
        expect(k.satirlar[0]).toMatchObject({ durum: "fiyat_yok", guncel_fiyat: null })
      })
    })

    describe("Hemen al ve sipariş", () => {
      it("Hemen al ayrı sepetle sipariş olur, asıl sepet bozulmaz", async () => {
        const a = await varyant(c, "BLK-SYH-39"), b = await varyant(c, "TKM-GMS-38")
        const asil = await sepetAc(api, o)
        await ekle(api, o, asil.id, a.id, 2)
        const hizli = await sepetAc(api, o)
        await ekle(api, o, hizli.id, b.id, 1)
        const sonuc = await tamamla(api, o, hizli.id)
        expect(sonuc.type).toBe("order")
        expect(sonuc.order.items).toHaveLength(1)
        expect(sonuc.order.total).toBe(2999 + 49)
        const { data } = await api.get(`/store/carts/${asil.id}`, o.h)
        expect(data.cart.completed_at).toBeFalsy()
        expect(data.cart.items).toHaveLength(1)
        expect(data.cart.items[0].quantity).toBe(2)
        expect(await stok(c, "TKM-GMS-38")).toEqual({ stok: 3, rezerve: 1 })
      })

      it("son çifte aynı anda iki sipariş: biri olur, stok eksiye düşmez", async () => {
        const v = await varyant(c, "KLP-SYH-38")
        const x = await sepetAc(api, o), y = await sepetAc(api, o)
        await ekle(api, o, x.id, v.id)
        await ekle(api, o, y.id, v.id)
        const r = await Promise.allSettled([tamamla(api, o, x.id), tamamla(api, o, y.id)])
        const siparis = r.filter((s) => s.status === "fulfilled" && (s as any).value.type === "order")
        expect(siparis).toHaveLength(1)
        expect(await stok(c, "KLP-SYH-38")).toEqual({ stok: 1, rezerve: 1 })
      })
    })
  },
})
