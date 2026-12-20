import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { epostaOlustur, type SablonVerisi } from "../../src/lib/eposta"
import { YASAL_SURUM } from "../../src/lib/yasal"
import { Ortam, bekleyin, ekle, hata, ortamKur, sepetAc, siparisler, sozlesmeOnayla, varyant } from "./yardimci"

jest.setTimeout(120 * 1000)

// T-CL-026: ön bilgilendirme + mesafeli satış onayı sunucuda kaydedilir ve siparişe geçer.
medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let o: Ortam
    let c: any
    beforeEach(async () => { c = getContainer(); o = await ortamKur(c) })

    async function kargoluSepet() {
      const cart = await sepetAc(api, o)
      await ekle(api, o, cart.id, (await varyant(c, "KLP-KRM-37")).id)
      const { data: { shipping_options } } = await api.get(`/store/shipping-options?cart_id=${cart.id}`, o.h)
      await api.post(`/store/carts/${cart.id}/shipping-methods`, { option_id: shipping_options[0].id }, o.h)
      const { data: { payment_collection } } = await api.post(`/store/payment-collections`, { cart_id: cart.id }, o.h)
      return { cart, pc: payment_collection.id as string }
    }
    const oturumAc = (pc: string) =>
      api.post(`/store/payment-collections/${pc}/payment-sessions`, { provider_id: "pp_system_default" }, o.h)

    it("onaysız ödeme oturumu açılmaz; onay sürüm, saat ve tutarla siparişe geçer", async () => {
      const { cart, pc } = await kargoluSepet()
      const r = await hata(oturumAc(pc))
      expect(r?.status).toBe(400)
      expect(r?.data.kod).toBe("sozlesme_onayi")

      // Eksik belge ve eski metin sürümü reddedilir.
      expect((await hata(api.post(`/store/carts/${cart.id}/sozlesme-onayi`, { belgeler: ["mesafeli-satis"] }, o.h)))?.status).toBe(400)
      expect((await hata(api.post(`/store/carts/${cart.id}/sozlesme-onayi`,
        { belgeler: ["on-bilgilendirme", "mesafeli-satis"], surum: "eski-surum" }, o.h)))?.status).toBe(409)

      const once = Date.now()
      const { data } = await sozlesmeOnayla(api, o, cart.id)
      expect(data.sozlesme_onayi).toMatchObject({ surum: YASAL_SURUM, belgeler: ["on-bilgilendirme", "mesafeli-satis"] })
      expect(Date.parse(data.sozlesme_onayi.zaman)).toBeGreaterThanOrEqual(once - 1000)
      expect(data.sozlesme_onayi.ip).toBeTruthy()

      await oturumAc(pc)
      await api.post(`/store/carts/${cart.id}/complete`, {}, o.h)
      const [id] = await siparisler(c, cart.id)
      const query = c.resolve(ContainerRegistrationKeys.QUERY)
      const { data: [siparis] } = await query.graph({ entity: "order", fields: ["metadata", "total"], filters: { id } })
      expect(siparis.metadata.sozlesme_onayi).toMatchObject({ surum: YASAL_SURUM, zaman: data.sozlesme_onayi.zaman })
      expect(Number(siparis.metadata.sozlesme_onayi.tutar)).toBe(Number(siparis.total))
      const kopyalar = siparis.metadata.sozlesme_onayi.kopyalar
      expect(kopyalar.map((b: any) => b.baslik)).toEqual(["Ön Bilgilendirme Formu", "Mesafeli Satış Sözleşmesi"])
      expect(JSON.stringify(kopyalar)).not.toContain("Deneme Müşteri")
      const bildirim = c.resolve(Modules.NOTIFICATION)
      const gidenBildirimler = (): Promise<{ data: SablonVerisi["siparis-alindi"] }[]> =>
        bildirim.listNotifications({ template: "siparis-alindi" })
      const [giden] = await bekleyin(gidenBildirimler, (liste) => liste.length > 0)
      expect(giden.data.belgeler?.kopyalar).toEqual(kopyalar)
      const eposta = epostaOlustur("siparis-alindi", giden.data)
      expect(eposta.metin).toContain("Mesafeli Satış Sözleşmesi")
      expect(eposta.metin).not.toContain("Teslimat adresi:")
      expect(eposta.html).toContain("Ön Bilgilendirme Formu")
    })

    it("onaydan sonra sepet değişirse yeniden onay gerekir; müşteri onay kaydını kendisi yazamaz", async () => {
      const { cart, pc } = await kargoluSepet()
      await sozlesmeOnayla(api, o, cart.id)
      await ekle(api, o, cart.id, (await varyant(c, "KLP-KRM-38")).id)
      expect((await hata(oturumAc(pc)))?.data.kod).toBe("sozlesme_onayi")

      const sahte = { sozlesme_onayi: { surum: YASAL_SURUM, belgeler: ["on-bilgilendirme", "mesafeli-satis"], zaman: "2020-01-01T00:00:00Z", ip: null, tutar: 0 } }
      expect((await hata(api.post(`/store/carts/${cart.id}`, { metadata: sahte }, o.h)))?.status).toBe(400)
      expect((await hata(api.post(`/store/carts`, { region_id: o.region_id, metadata: sahte }, o.h)))?.status).toBe(400)

      await sozlesmeOnayla(api, o, cart.id)
      expect((await oturumAc(pc)).status).toBe(200)
    })
  },
})
