import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { ekle, hata, ortamKur, sepetAc, varyant, type Ortam } from "./yardimci"

// Kampanya sistemi (T-CL-011): panelden kampanya, Medusa "sale" fiyat listesi, üstü çizili fiyat,
// elle fiyat, planlı / biten kampanya, 30 gün kuralı uyarısı.
jest.setTimeout(240 * 1000)

const dk = 60_000
const sonra = (ms: number) => new Date(Date.now() + ms).toISOString()

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let o: Ortam
    let c: any
    let y: { headers: Record<string, string> }
    let blok: string
    let kalp: string

    beforeEach(async () => {
      c = getContainer(); o = await ortamKur(c)
      await api.post("/store/panel-kurulum", { eposta: "sahip@ornek.test", sifre: "gizli-sifre-1" }, o.h)
      const { data } = await api.post("/auth/user/emailpass", { email: "sahip@ornek.test", password: "gizli-sifre-1" })
      y = { headers: { authorization: `Bearer ${data.token}` } }
      blok = (await varyant(c, "BLK-SYH-38")).product_id
      kalp = (await varyant(c, "KLP-SYH-38")).product_id
      // Normal fiyat = Trendyol fiyatı (Eyyüb'ün örneği: 1000 → kampanyada 850).
      await api.post(`/admin/panel/urunler/${blok}`, { fiyat: 1000 }, y)
      await api.post(`/admin/panel/urunler/${kalp}`, { fiyat: 3000 }, y)
    })

    const kart = async (handle: string) => (await api.get(`/store/katalog?handle=${handle}`, o.h)).data.urunler[0]
    const olustur = (g: any) => api.post("/admin/panel/kampanyalar", {
      ad: "Açılışa Özel", aciklama: "Açılışa özel indirim", baslangic: sonra(-dk), bitis: sonra(24 * 60 * dk),
      indirim_turu: "yuzde", indirim_degeri: 15, urunler: [{ product_id: blok }, { product_id: kalp }], ...g,
    }, y)

    it("panel girişsiz kampanya açılmaz", async () => {
      expect((await hata(api.get("/admin/panel/kampanyalar")))?.status).toBe(401)
    })

    it("yüzde kampanya: sitede üstü çizili normal fiyat, kampanya fiyatı ve rozet; sepet kampanya fiyatıyla", async () => {
      const { data: { kampanya: k } } = await olustur({})
      expect(k).toMatchObject({ ad: "Açılışa Özel", adres: "acilisa-ozel", durum: "yayinda", en_yuksek_oran: 15, urun_sayisi: 2 })
      expect(k.urunler.find((u: any) => u.product_id === blok)).toMatchObject({ normal: 1000, kampanya_fiyati: 850, oran: 15 })

      const u = await kart("blok-siyah")
      expect(u.fiyat).toMatchObject({ en_az: 850, indirimsiz: 1000 })
      expect(u.kampanya).toMatchObject({ ad: "Açılışa Özel", adres: "acilisa-ozel", oran: 15, rozet: true })
      expect(u.varyantlar[0]).toMatchObject({ fiyat: 850, indirimsiz_fiyat: 1000 })
      expect((await kart("blok-krem")).kampanya).toBeNull() // kampanyada olmayan ürün

      const sayfa = (await api.get("/store/kampanyalar/acilisa-ozel", o.h)).data.kampanya
      expect(sayfa.urunler.sort()).toEqual(["blok-siyah", "kalp-siyah"])
      expect((await api.get("/store/kampanyalar", o.h)).data.kampanyalar).toHaveLength(1)

      const cart = await sepetAc(api, o)
      const son = await ekle(api, o, cart.id, (await varyant(c, "BLK-SYH-38")).id)
      expect(Number(son.items[0].unit_price)).toBe(850)
      expect((await api.post(`/store/carts/${cart.id}/kontrol`, {}, o.h)).data.uygun).toBe(true)
    })

    it("elle fiyat: ürün kendi fiyatını alır; normalden düşük olmalı", async () => {
      const { data: { kampanya: k } } = await olustur({ urunler: [{ product_id: blok }, { product_id: kalp, elle_fiyat: 2400 }] })
      expect(k.urunler.find((u: any) => u.product_id === kalp)).toMatchObject({ elle_fiyat: 2400, kampanya_fiyati: 2400, oran: 20 })
      expect(k.en_yuksek_oran).toBe(20)
      expect((await kart("kalp-siyah")).fiyat).toMatchObject({ en_az: 2400, indirimsiz: 3000 })
      expect((await kart("blok-siyah")).fiyat).toMatchObject({ en_az: 850, indirimsiz: 1000 })

      const yuksek = await hata(olustur({ ad: "Yanlış", urunler: [{ product_id: kalp, elle_fiyat: 3000 }] }))
      expect(yuksek?.status).toBe(400)
      expect(yuksek?.data.message).toMatch(/normal fiyattan/)
    })

    it("numaraya özel kampanya: yalnız seçilen numaralar indirimli", async () => {
      const { data: { kampanya: k } } = await olustur({ urunler: [{ product_id: blok, numaralar: ["39", "38", "38"] }, { product_id: kalp }] })
      expect(k.urunler.find((u: any) => u.product_id === blok)).toMatchObject({ numaralar: ["38", "39"], kampanya_fiyati: 850 })
      expect(k.urunler.find((u: any) => u.product_id === kalp).numaralar).toBeNull()
      const u = await kart("blok-siyah")
      expect(u.fiyat).toMatchObject({ en_az: 850, indirimsiz: 1000 })
      expect(u.kampanya).toMatchObject({ oran: 15, numaralar: ["38", "39"] })
      const fiyat = (n: string) => u.varyantlar.find((v: any) => v.numara === n)
      expect(fiyat("38")).toMatchObject({ fiyat: 850, indirimsiz_fiyat: 1000 })
      expect(fiyat("36")).toMatchObject({ fiyat: 1000 })
      expect((await kart("kalp-siyah")).kampanya.numaralar).toBeNull()

      const cart = await sepetAc(api, o)
      await ekle(api, o, cart.id, (await varyant(c, "BLK-SYH-38")).id)
      const son = await ekle(api, o, cart.id, (await varyant(c, "BLK-SYH-40")).id)
      expect(son.items.map((i: any) => Number(i.unit_price)).sort()).toEqual([1000, 850])

      // Bütün numaralar seçiliyse kısıt tutulmaz; olmayan numara ve boş seçim reddedilir.
      const hepsi = (await api.post(`/admin/panel/kampanyalar/${k.id}`, { urunler: [{ product_id: blok, numaralar: ["36", "37", "38", "39", "40"] }] }, y)).data.kampanya
      expect(hepsi.urunler[0].numaralar).toBeNull()
      expect((await hata(api.post(`/admin/panel/kampanyalar/${k.id}`, { urunler: [{ product_id: blok, numaralar: ["41"] }] }, y)))?.data.message).toMatch(/41 numara yok/)
      expect((await hata(api.post(`/admin/panel/kampanyalar/${k.id}`, { urunler: [{ product_id: blok, numaralar: [] }] }, y)))?.data.message).toMatch(/en az bir numara/)
      expect((await api.get("/admin/panel/kampanyalar/urunler", y)).data.urunler.find((x: any) => x.product_id === blok).numaralar)
        .toEqual(["36", "37", "38", "39", "40"])
    })

    it("TL indirim ve normal fiyat değişince kampanya fiyatı yeniden hesaplanır", async () => {
      await olustur({ indirim_turu: "tl", indirim_degeri: 150, urunler: [{ product_id: blok }] })
      expect((await kart("blok-siyah")).fiyat).toMatchObject({ en_az: 850, indirimsiz: 1000 })
      await api.post(`/admin/panel/urunler/${blok}`, { fiyat: 1200 }, y)
      expect((await kart("blok-siyah")).fiyat).toMatchObject({ en_az: 1050, indirimsiz: 1200 })
    })

    it("planlanan kampanya başlamadan sitede görünmez; silinebilir", async () => {
      const { data: { kampanya: k } } = await olustur({ baslangic: sonra(60 * dk), bitis: sonra(120 * dk) })
      expect(k.durum).toBe("planlandi")
      const u = await kart("blok-siyah")
      expect(u.fiyat).toMatchObject({ en_az: 1000, indirimsiz: null })
      expect(u.kampanya).toBeNull()
      expect((await hata(api.get("/store/kampanyalar/acilisa-ozel", o.h)))?.status).toBe(404)
      await api.delete(`/admin/panel/kampanyalar/${k.id}`, y)
      expect((await api.get("/admin/panel/kampanyalar", y)).data.kampanyalar).toHaveLength(0)
    })

    it("şimdi bitir: fiyatlar normale döner, biten kampanya değişmez", async () => {
      const { data: { kampanya: k } } = await olustur({})
      const bitti = (await api.post(`/admin/panel/kampanyalar/${k.id}/bitir`, {}, y)).data.kampanya
      expect(bitti.durum).toBe("bitti")
      expect((await kart("blok-siyah")).fiyat).toMatchObject({ en_az: 1000, indirimsiz: null })
      expect((await hata(api.post(`/admin/panel/kampanyalar/${k.id}`, { indirim_degeri: 20 }, y)))?.status).toBe(400)
      expect((await hata(api.delete(`/admin/panel/kampanyalar/${k.id}`, y)))?.status).toBe(400)
    })

    it("30 gün kuralı: geçmiş kampanya ve düşürülen normal fiyat en düşük fiyata girer, panel uyarır", async () => {
      const { data: { kampanya: k } } = await olustur({})
      await api.post(`/admin/panel/kampanyalar/${k.id}/bitir`, {}, y)
      let urunler = (await api.get("/admin/panel/kampanyalar/urunler", y)).data.urunler
      expect(urunler.find((u: any) => u.product_id === blok)).toMatchObject({ normal: 1000, en_dusuk_30: 850 })

      // Yeni kampanyada üstü çizili 1000 TL, son 30 günün en düşüğü (850) değil: uyarı.
      const yeni = (await olustur({ ad: "Yılbaşı", indirim_degeri: 10, urunler: [{ product_id: blok }] })).data.kampanya
      expect(yeni.urunler[0]).toMatchObject({ en_dusuk_30: 850, otuz_gun_uyarisi: true })

      // Normal fiyat geçmişi: 1799 (kurulum) → 3000 → 1500 → 3000; en düşük 1500.
      await api.post(`/admin/panel/urunler/${kalp}`, { fiyat: 1500 }, y)
      await api.post(`/admin/panel/urunler/${kalp}`, { fiyat: 3000 }, y)
      urunler = (await api.get("/admin/panel/kampanyalar/urunler", y)).data.urunler
      expect(urunler.find((u: any) => u.product_id === kalp)).toMatchObject({ normal: 3000, en_dusuk_30: 1500 })
    })

    it("aynı ürün iki kampanyada: en düşük fiyat geçerli, panel diğer kampanyayı gösterir", async () => {
      await olustur({})
      const ikinci = (await olustur({ ad: "Hafta Sonu", indirim_degeri: 25, urunler: [{ product_id: blok }] })).data.kampanya
      expect(ikinci.urunler[0].diger_kampanyalar).toEqual(["Açılışa Özel"])
      expect((await kart("blok-siyah")).fiyat).toMatchObject({ en_az: 750, indirimsiz: 1000 })
    })

    it("geçersiz girdiler reddedilir", async () => {
      expect((await hata(olustur({ urunler: [] })))?.status).toBe(400)
      expect((await hata(olustur({ bitis: sonra(-2 * dk) })))?.status).toBe(400)
      expect((await hata(olustur({ indirim_degeri: 95 })))?.status).toBe(400)
      await olustur({})
      expect((await hata(olustur({})))?.data.message).toMatch(/zaten var/)
    })
  },
})
