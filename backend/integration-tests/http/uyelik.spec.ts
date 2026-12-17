import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { Modules } from "@medusajs/framework/utils"
import { mkdtempSync, readdirSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import { DENEME_MUSTERI, Ortam, bekleyin, ekle, hata, ortamKur, sepetAc, siparisler, tamamla, varyant } from "./yardimci"

// Üyelik: kayıt (KVKK onayı), e-posta onayı, misafir siparişlerinin bağlanması, Hesabım siparişleri,
// şifre yenileme ve sipariş/kargo e-postaları. E-postalar geçici klasöre yazılır.
jest.setTimeout(240 * 1000)
const KLASOR = mkdtempSync(path.join(tmpdir(), "epostalar-"))
process.env.EPOSTA_KLASORU = KLASOR

const EPOSTA = "uye@ornek.test"
const SIFRE = "gizli-sifre-1"
const KAYIT = { ad: "Ayşe", soyad: "Deneme", eposta: EPOSTA, sifre: SIFRE, telefon: "0555 000 00 02", kvkk_onay: true }

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let o: Ortam
    let c: any
    beforeEach(async () => { c = getContainer(); o = await ortamKur(c) })

    const epostalar = async (kime: string, sablon: string) =>
      (await (c.resolve(Modules.NOTIFICATION) as any).listNotifications({ to: kime, template: sablon }, { order: { created_at: "DESC" } })) as any[]
    const sonLink = async (kime: string, sablon: string) => {
      const [n] = await bekleyin(() => epostalar(kime, sablon), (x) => x.length > 0)
      return new URL(n.data.link)
    }
    const giris = async (eposta = EPOSTA, sifre = SIFRE) => {
      const { data } = await api.post("/auth/customer/emailpass", { email: eposta, password: sifre })
      return { headers: { ...o.h.headers, authorization: `Bearer ${data.token}` } }
    }
    // Ödemesi alınmış (panelde "hazırlanıyor") misafir siparişi.
    async function misafirSiparis(eposta: string) {
      const cart = await sepetAc(api, o, { ...DENEME_MUSTERI, eposta })
      await ekle(api, o, cart.id, (await varyant(c, "BLK-SYH-38")).id)
      await tamamla(api, o, cart.id)
      const [id] = await siparisler(c, cart.id)
      await (c.resolve(Modules.ORDER) as any).updateOrders([{ id, metadata: { panel: { asama: "hazirlaniyor" } } }])
      return id as string
    }

    it("kayıt KVKK onayı, geçerli şifre ve benzersiz e-posta ister; Medusa'nın doğrudan kayıt ucu kapalı", async () => {
      const r1 = await hata(api.post("/store/uyelik/kayit", { ...KAYIT, kvkk_onay: false, sifre: "kisa" }, o.h))
      expect(r1?.status).toBe(400)
      expect(r1?.data.alanlar).toEqual({ kvkk_onay: "eksik", sifre: "kisa" })
      const r = await api.post("/store/uyelik/kayit", { ...KAYIT, eposta: " Uye@Ornek.Test " }, o.h)
      expect(r.status).toBe(201)
      expect(r.data).toEqual({ eposta: EPOSTA, dogrulama_gonderildi: true })
      const tekrar = await hata(api.post("/store/uyelik/kayit", KAYIT, o.h))
      expect(tekrar?.status).toBe(400)
      expect(tekrar?.data.alanlar.eposta).toBe("kayitli")
      const kayitAnahtari = (await api.post("/auth/customer/emailpass/register", { email: "x@ornek.test", password: SIFRE })).data.token
      const dogrudan = await hata(api.post("/store/customers", { email: "x@ornek.test" }, { headers: { ...o.h.headers, authorization: `Bearer ${kayitAnahtari}` } }))
      expect(dogrudan?.status).toBe(404)
      expect((await hata(api.get("/store/hesap", o.h)))?.status).toBe(401)

      const [m] = await (c.resolve(Modules.CUSTOMER) as any).listCustomers({ email: EPOSTA, has_account: true })
      expect(m.metadata.kvkk.metin_surumu).toBeTruthy()
      expect(m.phone).toBe("05550000002")
      expect(readdirSync(KLASOR).some((f) => f.includes("uyelik-dogrula"))).toBe(true)
    })

    it("misafir siparişleri yalnız e-posta onayından sonra hesaba bağlanır", async () => {
      const eskiId = await misafirSiparis(EPOSTA)
      await misafirSiparis("baskasi@ornek.test")
      await api.post("/store/uyelik/kayit", KAYIT, o.h)
      const uye = await giris()

      let { data } = await api.get("/store/hesap", uye)
      expect(data.hesap).toMatchObject({ ad: "Ayşe", eposta: EPOSTA, eposta_dogrulandi: false, bagli_olmayan_siparis: 0 })
      expect((await api.get("/store/hesap/siparisler", uye)).data.siparisler).toEqual([])
      expect((await hata(api.post("/store/hesap/siparisleri-bagla", {}, uye)))?.status).toBe(400)

      const link = await sonLink(EPOSTA, "uyelik-dogrula")
      expect(link.pathname).toBe("/hesap/dogrula")
      const anahtar = link.searchParams.get("anahtar")!
      // Değiştirilmiş anahtar reddedilir.
      expect((await hata(api.post("/store/uyelik/dogrula", { anahtar: anahtar.slice(0, -2) + "xx" }, o.h)))?.status).toBe(400)
      const d = await api.post("/store/uyelik/dogrula", { anahtar }, o.h)
      expect(d.data).toEqual({ dogrulandi: true, eposta: EPOSTA, baglanan_siparis: 1 })
      // Aynı bağlantı ikinci kez açılınca hata vermez, yeni bağlama yapmaz.
      expect((await api.post("/store/uyelik/dogrula", { anahtar }, o.h)).data.baglanan_siparis).toBe(0)

      ;({ data } = await api.get("/store/hesap", uye))
      expect(data.hesap.eposta_dogrulandi).toBe(true)
      const liste = (await api.get("/store/hesap/siparisler", uye)).data.siparisler
      expect(liste).toHaveLength(1)
      expect(liste[0]).toMatchObject({ asama: "hazirlaniyor", kargo: null, urunler: [{ adet: 1, secenek: expect.any(String) }] })
      const [baglanan] = await (c.resolve(Modules.ORDER) as any).listOrders({ id: eskiId })
      expect(baglanan.customer_id).toBe(data.hesap.id)
      expect((await api.post("/store/hesap/dogrulama-gonder", {}, uye)).data.zaten_dogrulandi).toBe(true)
    })

    it("onay e-postası dakikada bir yeniden gönderilir", async () => {
      await api.post("/store/uyelik/kayit", KAYIT, o.h)
      const uye = await giris()
      expect((await hata(api.post("/store/hesap/dogrulama-gonder", {}, uye)))?.status).toBe(400)
      const musteri = c.resolve(Modules.CUSTOMER) as any
      const [m] = await musteri.listCustomers({ email: EPOSTA, has_account: true })
      await musteri.updateCustomers(m.id, { metadata: { ...m.metadata, dogrulama_gonderim: new Date(Date.now() - 120_000).toISOString() } })
      expect((await api.post("/store/hesap/dogrulama-gonder", {}, uye)).data.gonderildi).toBe(true)
      expect(await epostalar(EPOSTA, "uyelik-dogrula")).toHaveLength(2)
    })

    it("şifremi unuttum: bağlantıyla yeni şifre belirlenir; üyeliği olmayan e-postaya gönderilmez", async () => {
      await api.post("/store/uyelik/kayit", KAYIT, o.h)
      await api.post("/auth/customer/emailpass/reset-password", { identifier: "yok@ornek.test" })
      await api.post("/auth/customer/emailpass/reset-password", { identifier: EPOSTA })
      const link = await sonLink(EPOSTA, "sifre-sifirla")
      expect(link.pathname).toBe("/hesap/sifre-yenile")
      await api.post("/auth/customer/emailpass/update", { password: "yeni-sifre-22" },
        { headers: { authorization: `Bearer ${link.searchParams.get("anahtar")}` } })
      expect((await hata(giris(EPOSTA, SIFRE)))?.status).toBe(401)
      expect((await api.get("/store/hesap", await giris(EPOSTA, "yeni-sifre-22"))).data.hesap.eposta).toBe(EPOSTA)
      expect(await epostalar("yok@ornek.test", "sifre-sifirla")).toHaveLength(0)
    })

    it("üye sepeti hesabın e-postasıyla tamamlanır; sipariş Hesabım'da, alındı, kargo ve teslim e-postaları gider", async () => {
      await api.post("/store/uyelik/kayit", KAYIT, o.h)
      const uye = await giris()
      const { data: { cart } } = await api.post("/store/carts", { region_id: o.region_id }, uye)
      await api.post(`/store/carts/${cart.id}/customer`, {}, uye)
      const farkli = await hata(api.post(`/store/carts/${cart.id}/musteri`, { ...DENEME_MUSTERI, eposta: "baska@ornek.test" }, uye))
      expect(farkli?.data.alanlar).toEqual({ eposta: "hesap_epostasi" })
      await api.post(`/store/carts/${cart.id}/musteri`, { ...DENEME_MUSTERI, eposta: EPOSTA }, uye)
      await ekle(api, o, cart.id, (await varyant(c, "BLK-SYH-38")).id)
      await tamamla(api, o, cart.id)
      const [id] = await siparisler(c, cart.id)

      const alindi = await bekleyin(() => epostalar(EPOSTA, "siparis-alindi"), (x) => x.length > 0)
      expect(alindi).toHaveLength(1)
      expect(alindi[0].data.link).toMatch(/\/hesap$/)

      await (c.resolve(Modules.ORDER) as any).updateOrders([{ id, metadata: { panel: { asama: "hazirlaniyor" } } }])
      expect((await api.get("/store/hesap/siparisler", uye)).data.siparisler).toHaveLength(1)

      await api.post("/store/panel-kurulum", { eposta: "sahip@ornek.test", sifre: "panel-sifre-1" }, o.h)
      const t = (await api.post("/auth/user/emailpass", { email: "sahip@ornek.test", password: "panel-sifre-1" })).data.token
      const yonetici = { headers: { authorization: `Bearer ${t}` } }
      await api.post(`/admin/panel/siparisler/${id}`, { islem: "kargola", takip_no: "1234567890" }, yonetici)
      await api.post(`/admin/panel/siparisler/${id}`, { islem: "kargola", takip_no: "1234567890" }, yonetici) // aynı numara: tekrar gitmez
      const kargo = await epostalar(EPOSTA, "kargoya-verildi")
      expect(kargo).toHaveLength(1)
      expect(kargo[0].data.takip_no).toBe("1234567890")
      const [s] = (await api.get("/store/hesap/siparisler", uye)).data.siparisler
      expect(s).toMatchObject({ asama: "kargoda", kargo: { firma: "DHL", takip_no: "1234567890" } })

      await api.post(`/admin/panel/siparisler/${id}`, { islem: "teslim" }, yonetici)
      const teslim = await epostalar(EPOSTA, "teslim-edildi")
      expect(teslim).toHaveLength(1)
      expect(teslim[0].data).toMatchObject({ uye: true, link: expect.stringMatching(/\/hesap$/) })

      const panelListe = (await api.get("/admin/panel/epostalar", yonetici)).data
      expect(panelListe.yerel).toBe(true)
      expect(panelListe.epostalar.map((e: any) => e.sablon)).toEqual(["teslim-edildi", "kargoya-verildi", "siparis-alindi", "uyelik-dogrula"])
      expect(panelListe.epostalar[0].html).toContain("değerlendirme")
      expect(panelListe.epostalar[1].html).toContain("1234567890")
      expect((await hata(api.get("/admin/panel/epostalar")))?.status).toBe(401)
    })
  },
})
