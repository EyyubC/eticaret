import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { Ortam, ekle, hata, ortamKur, sepetAc, varyant } from "./yardimci"

jest.setTimeout(120 * 1000)

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let o: Ortam
    let yonetici: { headers: Record<string, string> }
    beforeEach(async () => {
      o = await ortamKur(getContainer())
      await api.post("/store/panel-kurulum", { eposta: "sahip@ornek.test", sifre: "gizli-sifre-1" }, o.h)
      const { data } = await api.post("/auth/user/emailpass", { email: "sahip@ornek.test", password: "gizli-sifre-1" })
      yonetici = { headers: { authorization: `Bearer ${data.token}` } }
    })
    const metin = (b: any) => b.bolumler.flatMap((x: any) => x.metin).join("\n")

    it("7 yasal belge listelenir ve site haritasına girer", async () => {
      const { data } = await api.get("/store/yasal", o.h)
      expect(data.belgeler.map((b: any) => b.kod)).toEqual(["on-bilgilendirme", "mesafeli-satis", "kvkk-aydinlatma", "iade-degisim", "cerez-politikasi", "gizlilik-politikasi", "uyelik-sozlesmesi"])
      expect(data.satici.magaza_adi).toBeTruthy()
      const harita = (await api.get("/store/seo/site-haritasi", o.h)).data
      expect(harita.adresler.map((a: any) => a.adres)).toContain("http://127.0.0.1:3000/yasal/mesafeli-satis")
    })

    it("şirket bilgisi boşken köşeli parantez; panelden doldurulunca metne girer", async () => {
      let b = (await api.get("/store/yasal/mesafeli-satis", o.h)).data
      expect(b.taslak).toBe(true)
      expect(metin(b)).toContain("Unvan: [Şirket unvanı]")
      expect(b.eksik_bilgiler).toContain("Şirket unvanı")
      expect(metin(b)).toContain("14 gün")
      expect(metin(b)).not.toContain("10 gün içinde ürünü")
      expect(metin(b)).toContain("dava şartı arabuluculuk")
      expect(metin(b)).toContain("DHL")

      expect((await hata(api.get("/admin/panel/sirket-bilgileri")))?.status).toBe(401)
      const yaz = (await api.post("/admin/panel/sirket-bilgileri", { unvan: "Deneme Ayakkabı Ltd. Şti.", adres: "Deneme Mah. No:1 İstanbul", telefon: "0212 000 00 00", eposta: "destek@ornek.test", vergi: "Deneme VD 1234567890" }, yonetici)).data
      expect(yaz.eksik).toEqual([])
      b = (await api.get("/store/yasal/kvkk-aydinlatma", o.h)).data
      expect(metin(b)).toContain("veri sorumlusu Deneme Ayakkabı Ltd. Şti.")
      expect(metin(b)).toContain("[KEP adresi]") // isteğe bağlı alan boş kaldı
      expect(b.eksik_bilgiler).toEqual(["KEP adresi"])
      expect(metin(b)).toContain("Hetzner")
      expect(metin(b)).toContain("Resend")
      expect((await api.get("/store/yasal", o.h)).data.satici.unvan).toBe("Deneme Ayakkabı Ltd. Şti.")
      expect(metin((await api.get("/store/yasal/gizlilik-politikasi", o.h)).data)).toContain("Deneme Ayakkabı Ltd. Şti.")
      // iade ayarı değişince metin de değişir
      await api.post("/admin/panel/iade-ayarlari", { sure_gun: 30 }, yonetici)
      expect(metin((await api.get("/store/yasal/iade-degisim", o.h)).data)).toContain("30 gün")
    })

    it("sepet verilince ön bilgilendirmede alıcı, ürün ve toplam yer alır", async () => {
      const cart = await sepetAc(api, o)
      await ekle(api, o, cart.id, (await varyant(getContainer(), "KLP-KRM-37")).id)
      const b = (await api.get(`/store/yasal/on-bilgilendirme?cart_id=${cart.id}`, o.h)).data
      const m = metin(b)
      expect(m).toContain("Ad soyad: Deneme Müşteri")
      expect(m).toContain("Kalp Tokalı Stiletto")
      expect(m).toMatch(/Ödenecek toplam tutar \(KDV dahil\): 1\.799,00 TL/)
      expect((await hata(api.get(`/store/yasal/on-bilgilendirme?cart_id=cart_yok`, o.h)))?.status).toBe(404)
      expect((await hata(api.get(`/store/yasal/yok`, o.h)))?.status).toBe(404)
    })
  },
})
