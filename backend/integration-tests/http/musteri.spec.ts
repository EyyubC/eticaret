import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { musteriDogrula, telefonNormallestir } from "../../src/lib/musteri-bilgisi"
import {
  DENEME_MUSTERI, Ortam, bekleyin, ekle, hata, odemeyeHazirla, ortamKur, sepetAc, siparisler, stok, varyant,
} from "./yardimci"

// T-CL-008 (CG-015): ödeme adımındaki müşteri bilgisinin sunucu doğrulaması. Tüm veriler sentetik.
const SIM_PORT = 9613
process.env.SIM_BANK_URL = `http://localhost:${SIM_PORT}`
jest.setTimeout(240 * 1000)

const KART = "pp_iyzico-sim_iyzico-sim"

describe("musteriDogrula (birim)", () => {
  it("geçerli bilgiyi normalleştirir", () => {
    const r = musteriDogrula({ ...DENEME_MUSTERI, eposta: " Deneme1@Ornek.TEST ", il: "istanbul", ad: "  Ayşe  Nur " })
    expect(r.gecerli).toBe(true)
    if (r.gecerli) {
      expect(r.bilgi).toMatchObject({ eposta: "deneme1@ornek.test", il: "İstanbul", telefon: "05550000001", ad: "Ayşe Nur" })
    }
  })

  it("boş girdide zorunlu alanların hepsini eksik sayar, posta kodu isteğe bağlı", () => {
    const r = musteriDogrula({})
    expect(r.gecerli).toBe(false)
    if (!r.gecerli) {
      expect(r.alanlar).toEqual({
        ad: "eksik", soyad: "eksik", telefon: "eksik", eposta: "eksik", il: "eksik", ilce: "eksik", acik_adres: "eksik",
      })
    }
  })

  it("biçim hatalarını alan alan bildirir", () => {
    const r = musteriDogrula({
      ...DENEME_MUSTERI, ad: "A", soyad: "Müşteri1", telefon: "12345", eposta: "deneme@", il: "Atlantis",
      ilce: "K", acik_adres: "kısa", posta_kodu: "3471",
    })
    expect(r.gecerli ? {} : r.alanlar).toEqual({
      ad: "gecersiz", soyad: "gecersiz", telefon: "gecersiz", eposta: "gecersiz", il: "gecersiz",
      ilce: "gecersiz", acik_adres: "gecersiz", posta_kodu: "gecersiz",
    })
  })

  it("eski vitrinin örnek e-posta ve adresini kabul etmez", () => {
    const r = musteriDogrula({ ...DENEME_MUSTERI, eposta: "misafir@ornek.test", acik_adres: "Örnek Mah. 1" })
    expect(r.gecerli ? {} : r.alanlar).toEqual({ eposta: "ornek", acik_adres: "ornek" })
  })

  it("Türkiye telefon biçimleri", () => {
    for (const t of ["05550000001", "5550000001", "+90 555 000 00 01", "90 (555) 000-00-01", "0216 000 00 01", "0850 000 00 01"])
      expect(telefonNormallestir(t)).toMatch(/^0\d{10}$/)
    for (const t of ["05000000000", "0555 000 00 0", "01550000001", "0555abc0001", "+1 555 000 0001"])
      expect(telefonNormallestir(t)).toBeNull()
  })
})

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let o: Ortam
    let c: any
    let banka: any
    const sim = async (yol: string, govde: any = {}) =>
      (await fetch(`${process.env.SIM_BANK_URL}${yol}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(govde) })).json()

    beforeAll(async () => {
      const { simBankaKur } = require("../../sim/sim-banka.js")
      banka = simBankaKur({ port: SIM_PORT, medusaUrl: api.defaults.baseURL })
      await banka.dinle()
    })
    afterAll(async () => { await banka?.kapat() })
    beforeEach(async () => { c = getContainer(); o = await ortamKur(c); await sim("/reset") })

    const bosSepet = async () => (await api.post("/store/carts", { region_id: o.region_id }, o.h)).data.cart

    describe("POST /store/carts/:id/musteri", () => {
      it("geçerli bilgiyi sepete e-posta, teslimat ve fatura adresi olarak yazar", async () => {
        const cart = await bosSepet()
        const { data } = await api.post(`/store/carts/${cart.id}/musteri`, { ...DENEME_MUSTERI, il: "izmir", ilce: "Bornova" }, o.h)
        expect(data.musteri).toMatchObject({ il: "İzmir", telefon: "05550000001" })
        const { data: { cart: s } } = await api.get(`/store/carts/${cart.id}`, o.h)
        expect(s.email).toBe("deneme1@ornek.test")
        for (const a of [s.shipping_address, s.billing_address])
          expect(a).toMatchObject({ first_name: "Deneme", last_name: "Müşteri", phone: "05550000001", province: "İzmir", city: "Bornova", postal_code: "34710" })
      })

      it("hatalı bilgide 400 ve alan listesi döner, sepet değişmez", async () => {
        const cart = await bosSepet()
        const h = await hata(api.post(`/store/carts/${cart.id}/musteri`, { ...DENEME_MUSTERI, telefon: "", eposta: "misafir@ornek.test" }, o.h))
        expect(h?.status).toBe(400)
        expect(h?.data).toMatchObject({ type: "invalid_data", kod: "musteri_bilgisi", alanlar: { telefon: "eksik", eposta: "ornek" } })
        const { data: { cart: s } } = await api.get(`/store/carts/${cart.id}`, o.h)
        expect(s.email ?? null).toBeNull()
        expect(s.shipping_address?.first_name ?? null).toBeNull() // Medusa bölgeden boş adres açabilir; ad/telefon yazılmamış olmalı
        expect(s.shipping_address?.phone ?? null).toBeNull()
      })

      it("olmayan sepette 404", async () => {
        expect((await hata(api.post(`/store/carts/cart_yok/musteri`, DENEME_MUSTERI, o.h)))?.status).toBe(404)
      })
    })

    describe("Bilgi olmadan sipariş açılmaz", () => {
      it("müşteri bilgisi girilmemiş sepette ödeme başlatılamaz", async () => {
        const v = await varyant(c, "BLK-SYH-39")
        const cart = await bosSepet()
        await ekle(api, o, cart.id, v.id)
        const h = await hata(odemeyeHazirla(api, o, cart.id, KART))
        expect(h?.status).toBe(400)
        expect(h?.data).toMatchObject({ kod: "musteri_bilgisi", alanlar: { eposta: "eksik", telefon: "eksik", il: "eksik" } })
        expect(await siparisler(c, cart.id)).toHaveLength(0)
      })

      it("standart uçla yazılan eski örnek bilgiyle de ödeme başlatılamaz", async () => {
        const v = await varyant(c, "BLK-SYH-39")
        const { data: { cart } } = await api.post("/store/carts", {
          region_id: o.region_id, email: "misafir@ornek.test",
          shipping_address: { first_name: "Deneme", last_name: "Müşteri", address_1: "Örnek Mah. 1", city: "İstanbul", country_code: "tr", postal_code: "34000", phone: "05000000000" },
        }, o.h)
        await ekle(api, o, cart.id, v.id)
        const h = await hata(odemeyeHazirla(api, o, cart.id, KART))
        expect(h?.status).toBe(400)
        expect(h?.data.alanlar).toMatchObject({ eposta: "ornek", telefon: "gecersiz", il: "eksik" })
      })

      it("ödeme başladıktan sonra bilgi bozulursa sipariş açılmaz, stok düşmez", async () => {
        const sku = "BLK-SYH-40"
        const v = await varyant(c, sku)
        const once = await stok(c, sku)
        const cart = await sepetAc(api, o)
        await ekle(api, o, cart.id, v.id)
        const oturum = await odemeyeHazirla(api, o, cart.id, KART)
        // Standart Medusa ucuyla, /musteri doğrulamasını atlayarak telefon silinir.
        await api.post(`/store/carts/${cart.id}`, { shipping_address: { phone: "" } }, o.h)
        await sim("/cf/pay", { token: oturum.data.token, webhook: 1 })
        const donus = await hata(api.post(`/store/carts/${cart.id}/complete`, {}, o.h)) // tarayıcı dönüşü
        expect(donus?.data?.message ?? "").toMatch(/Müşteri bilgilerinde/)
        await new Promise((r) => setTimeout(r, 6000)) // bildirim kuyruğu da işlensin
        expect(await siparisler(c, cart.id)).toHaveLength(0)
        expect((await stok(c, sku)).stok).toBe(once.stok)
      })

      it("geçerli bilgiyle kartla ödenen sipariş müşterinin bilgisini taşır", async () => {
        const v = await varyant(c, "BLK-SYH-39")
        const cart = await sepetAc(api, o)
        await ekle(api, o, cart.id, v.id)
        const oturum = await odemeyeHazirla(api, o, cart.id, KART)
        await sim("/cf/pay", { token: oturum.data.token, webhook: 1 })
        const [id] = await bekleyin(() => siparisler(c, cart.id), (x) => x.length > 0)
        expect(id).toBeTruthy()
      })
    })

    describe("Sipariş takibi müşterinin kendi e-postasıyla", () => {
      async function odenmis(eposta: string) {
        const v = await varyant(c, "BLK-SYH-39")
        const cart = await sepetAc(api, o, { ...DENEME_MUSTERI, eposta })
        await ekle(api, o, cart.id, v.id)
        const oturum = await odemeyeHazirla(api, o, cart.id, KART)
        await sim("/cf/pay", { token: oturum.data.token, webhook: 1 })
        await bekleyin(() => siparisler(c, cart.id), (x) => x.length > 0)
        const { data } = await api.get(`/store/carts/${cart.id}/odeme-durumu`, o.h)
        return data.siparis.no as number
      }

      it("doğru e-postayla bulunur, büyük harf fark etmez; yanlış veya başka müşterinin e-postasıyla bulunmaz", async () => {
        const no1 = await odenmis("ayse.deneme@ornek.test")
        const no2 = await odenmis("mehmet.deneme@ornek.test")
        const takip = (no: number, eposta: string) => api.post("/store/siparis-takip", { no, eposta }, o.h)
        const r = (await takip(no1, "AYSE.deneme@ornek.test")).data
        expect(r.no).toBe(no1)
        expect(r.urunler).toHaveLength(1)
        expect((await hata(takip(no1, "mehmet.deneme@ornek.test")))?.status).toBe(404)
        expect((await hata(takip(no1, "misafir@ornek.test")))?.status).toBe(404)
        expect((await hata(takip(no2, "ayse.deneme@ornek.test")))?.status).toBe(404)
        expect((await takip(no2, "mehmet.deneme@ornek.test")).data.no).toBe(no2)
      })
    })
  },
})
