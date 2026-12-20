import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { capturePaymentWorkflow } from "@medusajs/medusa/core-flows"
import { DENEME_MUSTERI, Ortam, bekleyin, ekle, hata, ortamKur, sepetAc, siparisler, stok, tamamla, varyant } from "./yardimci"

// İade ve numara değişimi talebi (T-CL-016, sözleşme CL-033).
jest.setTimeout(300 * 1000)

const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let o: Ortam
    let c: any
    let yonetici: { headers: Record<string, string> }

    beforeEach(async () => {
      c = getContainer(); o = await ortamKur(c)
      await api.post("/store/panel-kurulum", { eposta: "sahip@ornek.test", sifre: "gizli-sifre-1" }, o.h)
      const { data } = await api.post("/auth/user/emailpass", { email: "sahip@ornek.test", password: "gizli-sifre-1" })
      yonetici = { headers: { authorization: `Bearer ${data.token}` } }
    })

    const epostalar = async (kime: string, sablon: string) =>
      (await (c.resolve(Modules.NOTIFICATION) as any).listNotifications({ to: kime, template: sablon })) as any[]
    const eposta = async (kime: string, sablon: string) => (await bekleyin(() => epostalar(kime, sablon), (x) => x.length > 0))[0]

    async function teslimEt(id: string, gunOnce = 1) {
      const t = new Date(Date.now() - gunOnce * 86400_000).toISOString()
      await (c.resolve(Modules.ORDER) as any).updateOrders([{ id, metadata: { panel: { asama: "teslim", teslim_tarihi: t } } }])
    }
    async function no(id: string) {
      const { data: [x] } = await c.resolve(ContainerRegistrationKeys.QUERY).graph({ entity: "order", fields: ["display_id", "items.id", "total"], filters: { id } })
      return x as { display_id: number; items: { id: string }[]; total: number }
    }
    // Misafir siparişi: e-posta ile, adet kadar BLK-SYH-38.
    async function misafirSiparis(epostaAdr: string, adet = 1) {
      const cart = await sepetAc(api, o, { ...DENEME_MUSTERI, eposta: epostaAdr })
      await ekle(api, o, cart.id, (await varyant(c, "BLK-SYH-38")).id, adet)
      await tamamla(api, o, cart.id)
      const [id] = await siparisler(c, cart.id)
      return id as string
    }
    async function uye(epostaAdr: string) {
      await api.post("/store/uyelik/kayit", { ad: "Ayşe", soyad: "Demir", eposta: epostaAdr, sifre: "gizli-sifre-1", kvkk_onay: true }, o.h)
      const { data } = await api.post("/auth/customer/emailpass", { email: epostaAdr, password: "gizli-sifre-1" })
      return { headers: { ...o.h.headers, authorization: `Bearer ${data.token}` } }
    }
    async function uyeSiparisi(h: any, epostaAdr: string) {
      const { data: { cart } } = await api.post("/store/carts", { region_id: o.region_id }, h)
      await api.post(`/store/carts/${cart.id}/customer`, {}, h)
      await api.post(`/store/carts/${cart.id}/musteri`, { ...DENEME_MUSTERI, eposta: epostaAdr }, h)
      await ekle(api, o, cart.id, (await varyant(c, "BLK-SYH-38")).id)
      await tamamla(api, o, cart.id)
      const [id] = await siparisler(c, cart.id)
      // Testin ödeme sağlayıcısı tahsil etmez; kart ödemesi gibi tahsil edilmiş hale getirilir.
      const { data: [x] } = await c.resolve(ContainerRegistrationKeys.QUERY).graph({ entity: "order", fields: ["payment_collections.payments.id"], filters: { id } })
      await capturePaymentWorkflow(c).run({ input: { payment_id: x.payment_collections[0].payments[0].id } })
      return id as string
    }
    const islem = (id: string, g: object) => api.post(`/admin/panel/iadeler/${id}`, g, yonetici)

    it("misafir: doğrulama, teslim şartı, alan hataları; numara değişimi baştan sona ve stok", async () => {
      const id = await misafirSiparis("m@ornek.test")
      const { display_id } = await no(id)
      await (c.resolve(Modules.ORDER) as any).updateOrders([{ id, metadata: { panel: { asama: "kargoda" } } }])
      const yanlis = await hata(api.post("/store/iadeler/siparis", { no: display_id, eposta: "baska@ornek.test" }, o.h))
      expect(yanlis?.status).toBe(404)
      const once = (await api.post("/store/iadeler/siparis", { no: display_id, eposta: "M@ornek.test" }, o.h)).data
      expect(once.siparis).toMatchObject({ talep_acilabilir: true, degisim_acilabilir: false, neden: null })
      const [kalem] = once.siparis.kalemler
      const govde = { no: display_id, eposta: "m@ornek.test", tur: "degisim", sebep: "kucuk", kalemler: [{ item_id: kalem.item_id, yeni_numara: "39" }] }
      expect((await hata(api.post("/store/iadeler", govde, o.h)))?.data).toMatchObject({ kod: "iade", alanlar: { no: "teslim_edilmedi" } })

      await teslimEt(id)
      const s = (await api.post("/store/iadeler/siparis", { no: display_id, eposta: "m@ornek.test" }, o.h)).data
      expect(s.siparis.talep_acilabilir).toBe(true)
      expect(s.siparis.kalemler[0]).toMatchObject({ numara: "38", talep_edilebilir_adet: 1 })
      expect(s.siparis.kalemler[0].numaralar.map((n: any) => n.numara)).toEqual(["36", "37", "39", "40"])
      expect(s.kurallar).toMatchObject({ sure_gun: 14, kargo_ucreti: { iade: "magaza", degisim: "magaza" } })

      const kotu = await hata(api.post("/store/iadeler", { ...govde, tur: "takas", sebep: "diger", fotograflar: [1, 2, 3, 4], kalemler: [{ item_id: kalem.item_id, yeni_numara: "38" }] }, o.h))
      expect(kotu?.data.alanlar).toEqual({ tur: "gecersiz", aciklama: "zorunlu", fotograflar: "en_cok_3" })
      const ayniNumara = await hata(api.post("/store/iadeler", { ...govde, kalemler: [{ item_id: kalem.item_id, yeni_numara: "38" }] }, o.h))
      expect(ayniNumara?.data.alanlar).toEqual({ "kalemler.0.yeni_numara": "gecersiz" })

      const { data: { talep } } = await api.post("/store/iadeler", { ...govde, aciklama: "Parmak kısmı sıktı", fotograflar: [{ veri: PNG }] }, o.h)
      expect(talep).toMatchObject({ no: expect.stringMatching(/^İ-\d{4}$/), tur: "degisim", durum: "bekliyor", sebep_adi: "Küçük geldi",
        kalemler: [{ numara: "38", yeni_numara: "39", adet: 1 }] })
      expect(talep.fotograflar).toEqual([expect.stringMatching(/\/static\//)])
      expect((await eposta("m@ornek.test", "iade-alindi")).data).toMatchObject({ talep_no: talep.no, link: expect.stringContaining("/takip?no=") })
      // Aynı ürün için ikinci talep açılamaz.
      expect((await hata(api.post("/store/iadeler", govde, o.h)))?.data.alanlar).toEqual({ "kalemler.0.adet": "talep_var" })

      // Panel
      expect((await hata(api.get("/admin/panel/iadeler")))?.status).toBe(401)
      expect((await api.get("/admin/panel/ozet", yonetici)).data.sayilar.bekleyen_iade).toBe(1)
      const [p] = (await api.get("/admin/panel/iadeler?durum=bekliyor", yonetici)).data.talepler
      expect(p).toMatchObject({ id: talep.id, siparis_no: display_id, eposta: "m@ornek.test" })
      expect((await hata(islem(p.id, { islem: "degisim_kargola", takip_no: "DHL123456" })))?.status).toBe(400)
      const onay = (await islem(p.id, { islem: "onayla" })).data.talep
      expect(onay).toMatchObject({ durum: "onaylandi", kalemler: [expect.objectContaining({ yeni_numara: "39", yeni_numara_stokta: true })] })
      const g = (await api.post("/store/iadeler/siparis", { no: display_id, eposta: "m@ornek.test" }, o.h)).data.talepler[0]
      expect(g.gonderim).toMatchObject({ kargo: "DHL", kod: talep.no, kargo_ucreti: "magaza" })
      expect((await eposta("m@ornek.test", "iade-onaylandi")).data.gonderim.kod).toBe(talep.no)

      const s38 = await stok(c, "BLK-SYH-38"), s39 = await stok(c, "BLK-SYH-39")
      await islem(p.id, { islem: "ulasti", urun_durumu: "sorunsuz" })
      expect((await stok(c, "BLK-SYH-38")).stok).toBe(s38.stok + 1)
      expect((await hata(islem(p.id, { islem: "degisim_kargola", takip_no: "x" })))?.status).toBe(400)
      expect((await hata(islem(p.id, { islem: "para_iadesi" })))?.status).toBe(400)
      const son = (await islem(p.id, { islem: "degisim_kargola", takip_no: "JD0123456789" })).data.talep
      expect(son).toMatchObject({ durum: "tamamlandi", takip_no: "JD0123456789" })
      expect((await stok(c, "BLK-SYH-39")).stok).toBe(s39.stok - 1)
      const m = (await api.post("/store/iadeler/siparis", { no: display_id, eposta: "m@ornek.test" }, o.h)).data.talepler[0]
      expect(m).toMatchObject({ durum: "tamamlandi", kargo: { takip_no: "JD0123456789" }, magaza_fotograflari: [] })
      expect((await eposta("m@ornek.test", "iade-tamamlandi")).data.kargo.takip_no).toBe("JD0123456789")
      expect((await hata(islem(p.id, { islem: "onayla" })))?.status).toBe(400)
    })

    it("üye: Hesabım listesi, talep reddi ve yeniden talep, kullanılmış ürüne kısmi para iadesi; hesaplar ayrı", async () => {
      const a = await uye("a@ornek.test")
      const b = await uye("b@ornek.test")
      const id = await uyeSiparisi(a, "a@ornek.test")
      const { display_id, items: [kalem], total } = await no(id)
      expect((await api.get("/store/hesap/iadeler", a)).data).toMatchObject({
        talepler: [], siparisler: [{ no: display_id, talep_acilabilir: true, degisim_acilabilir: false }],
      })
      await teslimEt(id)
      expect((await api.get("/store/hesap/iadeler", a)).data.siparisler).toEqual([expect.objectContaining({ no: display_id })])
      expect((await api.get("/store/hesap/iadeler", b)).data.siparisler).toEqual([])
      // Başka üye bu siparişe e-postasız erişemez; kendi üye e-postasız açabilir.
      expect((await hata(api.post("/store/iadeler/siparis", { no: display_id }, b)))?.status).toBe(404)
      const govde = { no: display_id, tur: "iade", sebep: "begenmedim", kalemler: [{ item_id: kalem.id }] }
      expect((await hata(api.post("/store/iadeler", govde, b)))?.status).toBe(404)
      const t1 = (await api.post("/store/iadeler", govde, a)).data.talep

      expect((await hata(islem(t1.id, { islem: "reddet", sebep: "x" })))?.status).toBe(400)
      await islem(t1.id, { islem: "reddet", sebep: "Ürün etiketi koparılmış görünüyor" })
      const r = (await api.get("/store/hesap/iadeler", a)).data.talepler[0]
      expect(r).toMatchObject({ durum: "reddedildi", red: { asama: "talep", sebep: "Ürün etiketi koparılmış görünüyor" } })
      expect((await eposta("a@ornek.test", "iade-reddedildi")).data).toMatchObject({ red: { sebep: expect.stringContaining("koparılmış") }, link: expect.stringMatching(/\/hesap$/) })

      // Talep aşamasında reddedilen ürün için yeniden talep açılabilir.
      const t2 = (await api.post("/store/iadeler", govde, a)).data.talep
      await islem(t2.id, { islem: "onayla" })
      const foto = (await api.post("/admin/panel/fotograflar", { dosyalar: [{ veri: PNG }] }, yonetici)).data.gorseller
      const s38 = await stok(c, "BLK-SYH-38")
      await islem(t2.id, { islem: "ulasti", urun_durumu: "kullanilmis", fotograflar: foto })
      expect((await stok(c, "BLK-SYH-38")).stok).toBe(s38.stok) // kullanılmış ürün stoğa dönmez

      const d = (await api.get(`/admin/panel/iadeler/${t2.id}`, yonetici)).data.talep
      // Siparişin tek ürünü iade edildiği için önerilen tutar = ödenen tutarın tamamı (kargo dahil).
      expect(d.odeme).toMatchObject({ odenen: Number(total), iade_edilen: 0, onerilen: Number(total) })
      expect(d).toMatchObject({ urun_durumu: "kullanilmis", magaza_fotograflari: foto })
      expect((await hata(islem(t2.id, { islem: "para_iadesi", tutar: 100 })))?.data.message).toMatch(/Kısmi iade sebebi/)
      expect((await hata(islem(t2.id, { islem: "para_iadesi", tutar: Number(total) + 1 })))?.data.message).toMatch(/en çok/)
      const bitti = (await islem(t2.id, { islem: "para_iadesi", tutar: 100, sebep: "Tabanda belirgin aşınma var" })).data.talep
      expect(bitti).toMatchObject({ durum: "tamamlandi", iade_tutari: 100, kismi_sebep: "Tabanda belirgin aşınma var", odeme: { iade_edilen: 100 } })
      const { data: [od] } = await c.resolve(ContainerRegistrationKeys.QUERY).graph({ entity: "order", fields: ["payment_collections.payments.refunds.amount"], filters: { id } })
      expect(od.payment_collections[0].payments[0].refunds.map((x: any) => Number(x.amount))).toEqual([100])
      const m = (await api.get("/store/hesap/iadeler", a)).data.talepler[0]
      expect(m).toMatchObject({ iade_tutari: 100, kismi_sebep: "Tabanda belirgin aşınma var", magaza_fotograflari: foto })
      expect((await api.get("/store/hesap/iadeler", b)).data.talepler).toEqual([])
      expect((await eposta("a@ornek.test", "iade-tamamlandi")).data).toMatchObject({ iade_tutari: 100, kismi_sebep: expect.any(String) })
      // Kalan adet yok: aynı ürün için yeni talep açılamaz.
      expect((await hata(api.post("/store/iadeler", govde, a)))?.data.alanlar).toEqual({ "kalemler.0.adet": "talep_var" })
    })

    it("cayma bildirimi teslimden önce sebepsiz kaydedilir ve tam siparişin gönderimini durdurur", async () => {
      const a = await uye("cayma@ornek.test")
      const id = await uyeSiparisi(a, "cayma@ornek.test")
      const { display_id, items: [kalem] } = await no(id)
      const g = { no: display_id, tur: "iade", kalemler: [{ item_id: kalem.id }] }
      const { data: { talep } } = await api.post("/store/iadeler", g, a)
      expect(talep).toMatchObject({ durum: "bekliyor", sebep: null, sebep_adi: null, tarih: expect.any(String) })
      expect((await eposta("cayma@ornek.test", "iade-alindi")).data).toMatchObject({ talep_no: talep.no })
      const kargo = await hata(api.post(`/admin/panel/siparisler/${id}`, { islem: "kargola", takip_no: "DHL123456" }, yonetici))
      expect(kargo?.data.message).toContain("cayma bildirimi")
      const d = (await api.get(`/admin/panel/iadeler/${talep.id}`, yonetici)).data.talep
      expect(d).toMatchObject({ teslimden_once: true, caymada_iptal: true })
      const result = (await islem(talep.id, { islem: "caymada_iptal" })).data.talep
      expect(result).toMatchObject({ durum: "tamamlandi" })
      expect((await api.get(`/admin/panel/siparisler/${id}`, yonetici)).data.siparis.asama).toBe("iptal")
    })

    it("ürün reddi fotoğraf ister ve ürünü geri yollar; süre ve ayarlar", async () => {
      const id = await misafirSiparis("r@ornek.test")
      const { display_id, items: [kalem] } = await no(id)
      await teslimEt(id, 20)
      const govde = { no: display_id, eposta: "r@ornek.test", tur: "iade", sebep: "kusurlu", kalemler: [{ item_id: kalem.id }] }
      expect((await hata(api.post("/store/iadeler", govde, o.h)))?.data).toMatchObject({ alanlar: { no: "sure_doldu" } })

      expect((await hata(api.post("/admin/panel/iade-ayarlari", { sure_gun: 13 }, yonetici)))?.status).toBe(400)
      expect((await hata(api.post("/admin/panel/iade-ayarlari", { iade_kargo: "yarisi" }, yonetici)))?.status).toBe(400)
      const ay = (await api.post("/admin/panel/iade-ayarlari", { sure_gun: 30, iade_kargo: "musteri", adres: "Deneme Mah. Depo Sok. No:1", gonderim_notu: "DHL iade kodu: 123" }, yonetici)).data
      expect(ay.ayarlar).toMatchObject({ sure_gun: 30, iade_kargo: "magaza", degisim_kargo: "magaza" })
      expect((await api.get("/admin/panel/iade-ayarlari", yonetici)).data.ayarlar.sure_gun).toBe(30)

      const t = (await api.post("/store/iadeler", govde, o.h)).data.talep
      await islem(t.id, { islem: "onayla" })
      // Kusurlu üründe geri kargo ayardan bağımsız olarak mağazadan.
      const g = (await api.post("/store/iadeler/siparis", { no: display_id, eposta: "r@ornek.test" }, o.h)).data.talepler[0].gonderim
      expect(g).toMatchObject({ adres: "Deneme Mah. Depo Sok. No:1", not: "DHL iade kodu: 123", kargo_ucreti: "magaza" })
      await islem(t.id, { islem: "ulasti", urun_durumu: "kullanilmis" })
      expect((await hata(islem(t.id, { islem: "geri_gonder", sebep: "Ürün giyilmiş", takip_no: "JD000111222" })))?.data.message).toMatch(/fotoğraf/)
      const foto = (await api.post("/admin/panel/fotograflar", { dosyalar: [{ veri: PNG }] }, yonetici)).data.gorseller
      const r = (await islem(t.id, { islem: "geri_gonder", sebep: "Ürün giyilmiş, taban aşınmış", takip_no: "JD000111222", fotograflar: foto })).data.talep
      expect(r).toMatchObject({ durum: "reddedildi", red_asamasi: "urun", takip_no: "JD000111222", magaza_fotograflari: foto, iade_tutari: null })
      const m = (await api.post("/store/iadeler/siparis", { no: display_id, eposta: "r@ornek.test" }, o.h)).data
      expect(m.talepler[0]).toMatchObject({ red: { asama: "urun" }, kargo: { takip_no: "JD000111222" }, magaza_fotograflari: foto })
      // Ürün reddinde aynı ürün yeniden talep edilemez.
      expect(m.siparis.kalemler[0].talep_edilebilir_adet).toBe(0)
      expect((await eposta("r@ornek.test", "iade-reddedildi")).data.kargo.takip_no).toBe("JD000111222")
    })
  },
})
