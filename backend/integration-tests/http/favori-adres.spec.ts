import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { Modules } from "@medusajs/framework/utils"
import { mkdtempSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import { DENEME_MUSTERI, Ortam, hata, ortamKur, varyant } from "./yardimci"

// Hesaba bağlı favoriler (CL-027) ve kayıtlı adresler; iki hesap arasında veri izolasyonu.
jest.setTimeout(240 * 1000)
process.env.EPOSTA_KLASORU = mkdtempSync(path.join(tmpdir(), "epostalar-"))

const ADRES = {
  first_name: "Ayşe", last_name: "Deneme", phone: "0555 000 00 02", address_1: "Deneme Mah. Test Sok. No:1 D:2",
  city: "Kadıköy", province: "istanbul", postal_code: "34710", country_code: "tr", address_name: "Ev",
}

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let o: Ortam
    let c: any
    let a: { headers: Record<string, string> }
    let b: { headers: Record<string, string> }

    async function uye(eposta: string) {
      await api.post("/store/uyelik/kayit", { ad: "Deneme", soyad: "Üye", eposta, sifre: "gizli-sifre-1", kvkk_onay: true }, o.h)
      const { data } = await api.post("/auth/customer/emailpass", { email: eposta, password: "gizli-sifre-1" })
      return { headers: { ...o.h.headers, authorization: `Bearer ${data.token}` } }
    }
    const handles = (r: any) => r.data.favoriler.map((f: any) => f.handle)

    beforeEach(async () => {
      c = getContainer(); o = await ortamKur(c)
      a = await uye("a@ornek.test"); b = await uye("b@ornek.test")
    })

    it("favori ekle, tekrar ekle, sil; bilinmeyen ürün reddedilir; giriş şart", async () => {
      expect((await hata(api.get("/store/hesap/favoriler", o.h)))?.status).toBe(401)
      expect(handles(await api.get("/store/hesap/favoriler", a))).toEqual([])
      await api.post("/store/hesap/favoriler", { handle: "kalp-krem" }, a)
      const ilk = (await api.get("/store/hesap/favoriler", a)).data.favoriler[0]
      expect(handles(await api.post("/store/hesap/favoriler", { handle: "blok-siyah" }, a))).toEqual(["blok-siyah", "kalp-krem"])
      const tekrar = await api.post("/store/hesap/favoriler", { handle: "KALP-KREM" }, a)
      expect(handles(tekrar)).toEqual(["blok-siyah", "kalp-krem"])
      expect(tekrar.data.favoriler[1].eklenme_tarihi).toBe(ilk.eklenme_tarihi)

      const yok = await hata(api.post("/store/hesap/favoriler", { handle: "olmayan-urun" }, a))
      expect(yok?.status).toBe(400)
      expect(yok?.data).toMatchObject({ kod: "favori", alanlar: { handle: "gecersiz" } })

      expect(handles(await api.delete("/store/hesap/favoriler/kalp-krem", a))).toEqual(["blok-siyah"])
      expect(handles(await api.delete("/store/hesap/favoriler/kalp-krem", a))).toEqual(["blok-siyah"])
    })

    it("yayından kalkan ürün listede görünmez, geri gelince yeniden görünür", async () => {
      await api.post("/store/hesap/favoriler", { handle: "kalp-krem" }, a)
      const urun = c.resolve(Modules.PRODUCT) as any
      const { product_id } = await varyant(c, "KLP-KRM-38").catch(async () => {
        const [p] = await urun.listProducts({ handle: "kalp-krem" }); return { product_id: p.id }
      })
      await urun.updateProducts(product_id, { status: "draft" })
      expect(handles(await api.get("/store/hesap/favoriler", a))).toEqual([])
      expect((await hata(api.post("/store/hesap/favoriler", { handle: "kalp-krem" }, a)))?.status).toBe(400)
      await urun.updateProducts(product_id, { status: "published" })
      expect(handles(await api.get("/store/hesap/favoriler", a))).toEqual(["kalp-krem"])
    })

    it("misafir favorileri tekrarsız birleşir; bilinmeyenler yok sayılır", async () => {
      await api.post("/store/hesap/favoriler", { handle: "kalp-krem" }, a)
      const r = await api.post("/store/hesap/favoriler/birlestir", { handles: ["blok-siyah", "kalp-krem", "olmayan", "blok-siyah", "sivri-kahve"] }, a)
      expect(r.data.eklenen).toBe(2)
      expect(r.data.yok_sayilan).toEqual(["olmayan"])
      expect(handles(r)).toEqual(["blok-siyah", "sivri-kahve", "kalp-krem"])
      // Aynı liste yeniden gönderilirse değişmez.
      const r2 = await api.post("/store/hesap/favoriler/birlestir", { handles: ["blok-siyah", "sivri-kahve"] }, a)
      expect(r2.data.eklenen).toBe(0)
      expect(handles(r2)).toEqual(["blok-siyah", "sivri-kahve", "kalp-krem"])
      expect((await hata(api.post("/store/hesap/favoriler/birlestir", { handles: "kalp-krem" }, a)))?.data.kod).toBe("favori")
    })

    it("aynı anda gelen eklemeler birbirini silmez", async () => {
      await Promise.all(["kalp-krem", "blok-siyah", "sivri-kahve", "blok-krem"].map((h) => api.post("/store/hesap/favoriler", { handle: h }, a)))
      expect(handles(await api.get("/store/hesap/favoriler", a)).sort()).toEqual(["blok-krem", "blok-siyah", "kalp-krem", "sivri-kahve"])
    })

    it("hesaplar birbirinin favorisini ve adresini göremez, değiştiremez", async () => {
      await api.post("/store/hesap/favoriler", { handle: "kalp-krem" }, a)
      await api.post("/store/hesap/favoriler/birlestir", { handles: ["blok-siyah"] }, b)
      expect(handles(await api.get("/store/hesap/favoriler", a))).toEqual(["kalp-krem"])
      expect(handles(await api.get("/store/hesap/favoriler", b))).toEqual(["blok-siyah"])
      await api.delete("/store/hesap/favoriler/kalp-krem", b)
      expect(handles(await api.get("/store/hesap/favoriler", a))).toEqual(["kalp-krem"])

      await api.post("/store/customers/me/addresses", ADRES, a)
      const [adresA] = (await api.get("/store/customers/me/addresses", a)).data.addresses
      expect((await api.get("/store/customers/me/addresses", b)).data.addresses).toEqual([])
      expect((await hata(api.get(`/store/customers/me/addresses/${adresA.id}`, b)))?.status).toBeGreaterThanOrEqual(400)
      expect((await hata(api.post(`/store/customers/me/addresses/${adresA.id}`, { ...ADRES, address_1: "Başkası Mah. Değişti Sok. 5" }, b)))?.status).toBeGreaterThanOrEqual(400)
      expect((await hata(api.delete(`/store/customers/me/addresses/${adresA.id}`, b)))?.status).toBeGreaterThanOrEqual(400)
      const [sonra] = (await api.get("/store/customers/me/addresses", a)).data.addresses
      expect(sonra.address_1).toBe(ADRES.address_1)

      // Müşteri metadata alanını (e-posta onayı, favoriler) kendisi yazamaz.
      const sahte = await hata(api.post("/store/customers/me", { metadata: { eposta_dogrulama: { eposta: "a@ornek.test", tarih: "2026-01-01" } } }, a))
      expect(sahte?.status).toBe(400)
      expect((await api.get("/store/hesap", a)).data.hesap.eposta_dogrulandi).toBe(false)
      expect((await api.post("/store/customers/me", { first_name: "Yeni" }, a)).data.customer.first_name).toBe("Yeni")
    })

    it("kayıtlı adres: ödeme formu kurallarıyla doğrulanır, düzenlenir, silinir, varsayılan tektir", async () => {
      const kotu = await hata(api.post("/store/customers/me/addresses", { ...ADRES, phone: "123", province: "Atlantis" }, a))
      expect(kotu?.status).toBe(400)
      expect(kotu?.data).toMatchObject({ kod: "adres", alanlar: { phone: "gecersiz", province: "gecersiz" } })

      await api.post("/store/customers/me/addresses", { ...ADRES, is_default_shipping: true }, a)
      await api.post("/store/customers/me/addresses", { ...ADRES, address_name: "İş", address_1: "İş Mah. Ofis Cad. No:10 K:3", is_default_shipping: true }, a)
      let liste = (await api.get("/store/customers/me/addresses", a)).data.addresses
      expect(liste).toHaveLength(2)
      const ev = liste.find((x: any) => x.address_name === "Ev")
      const is = liste.find((x: any) => x.address_name === "İş")
      expect(ev).toMatchObject({ phone: "05550000002", province: "İstanbul", is_default_shipping: false })
      expect(is.is_default_shipping).toBe(true)

      // Yalnız varsayılan seçimi: adres alanı göndermeden.
      await api.post(`/store/customers/me/addresses/${ev.id}`, { is_default_shipping: true }, a)
      liste = (await api.get("/store/customers/me/addresses", a)).data.addresses
      expect(liste.filter((x: any) => x.is_default_shipping).map((x: any) => x.id)).toEqual([ev.id])

      await api.post(`/store/customers/me/addresses/${is.id}`, { ...ADRES, address_name: "İş", address_1: "Yeni İş Mah. Cad. No:12" }, a)
      expect((await hata(api.post(`/store/customers/me/addresses/${is.id}`, { phone: "0555 000 00 03" }, a)))?.data.kod).toBe("adres")
      await api.delete(`/store/customers/me/addresses/${is.id}`, a)
      liste = (await api.get("/store/customers/me/addresses", a)).data.addresses
      expect(liste.map((x: any) => x.address_name)).toEqual(["Ev"])

      // Kayıtlı adres ödeme formuna aynen verilebilir.
      const { data: { cart } } = await api.post("/store/carts", { region_id: o.region_id }, a)
      const r = await api.post(`/store/carts/${cart.id}/musteri`, {
        ad: ev.first_name, soyad: ev.last_name, telefon: ev.phone, eposta: "a@ornek.test",
        il: ev.province, ilce: ev.city, acik_adres: ev.address_1, posta_kodu: ev.postal_code,
      }, a)
      expect(r.status).toBe(200)
      void DENEME_MUSTERI
    })
  },
})
