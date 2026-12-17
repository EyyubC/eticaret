import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { Modules } from "@medusajs/framework/utils"
import { mkdtempSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import { DENEME_MUSTERI, Ortam, ekle, hata, ortamKur, siparisler, tamamla, varyant } from "./yardimci"

// Müşteri değerlendirmeleri (CL-029): yalnız teslim almış üye yazar, mağaza onaylayınca görünür,
// hesaplar birbirinin değerlendirmesini göremez/değiştiremez.
jest.setTimeout(240 * 1000)
process.env.EPOSTA_KLASORU = mkdtempSync(path.join(tmpdir(), "epostalar-"))

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let o: Ortam
    let c: any
    let yonetici: { headers: Record<string, string> }

    async function uye(eposta: string, ad = "Ayşe", soyad = "Demir") {
      await api.post("/store/uyelik/kayit", { ad, soyad, eposta, sifre: "gizli-sifre-1", kvkk_onay: true }, o.h)
      const { data } = await api.post("/auth/customer/emailpass", { email: eposta, password: "gizli-sifre-1" })
      return { headers: { ...o.h.headers, authorization: `Bearer ${data.token}` } }
    }
    // Üyenin kendi hesabıyla verdiği sipariş; asama verilirse panel aşaması doğrudan yazılır.
    async function siparisVer(h: any, eposta: string, sku: string, asama?: string) {
      const { data: { cart } } = await api.post("/store/carts", { region_id: o.region_id }, h)
      await api.post(`/store/carts/${cart.id}/customer`, {}, h)
      await api.post(`/store/carts/${cart.id}/musteri`, { ...DENEME_MUSTERI, eposta }, h)
      await ekle(api, o, cart.id, (await varyant(c, sku)).id)
      await tamamla(api, o, cart.id)
      const [id] = await siparisler(c, cart.id)
      if (asama) await (c.resolve(Modules.ORDER) as any).updateOrders([{ id, metadata: { panel: { asama, teslim_tarihi: new Date().toISOString() } } }])
      return id as string
    }

    beforeEach(async () => {
      c = getContainer(); o = await ortamKur(c)
      await api.post("/store/panel-kurulum", { eposta: "sahip@ornek.test", sifre: "gizli-sifre-1" }, o.h)
      const { data } = await api.post("/auth/user/emailpass", { email: "sahip@ornek.test", password: "gizli-sifre-1" })
      yonetici = { headers: { authorization: `Bearer ${data.token}` } }
    })

    it("giriş şart; teslim edilmemiş ya da hiç alınmamış ürün değerlendirilemez", async () => {
      expect((await hata(api.get("/store/hesap/yorumlar", o.h)))?.status).toBe(401)
      expect((await hata(api.post("/store/hesap/yorumlar", { handle: "blok-siyah", puan: 5 }, o.h)))?.status).toBe(401)
      const a = await uye("a@ornek.test")
      expect((await api.get("/store/hesap/yorumlar", a)).data).toEqual({ yorumlanabilir: [], yorumlarim: [] })

      await siparisVer(a, "a@ornek.test", "BLK-SYH-38", "kargoda")
      const r = await hata(api.post("/store/hesap/yorumlar", { handle: "blok-siyah", puan: 5 }, a))
      expect(r?.status).toBe(400)
      expect(r?.data).toMatchObject({ kod: "yorum", alanlar: { handle: "teslim_yok" } })
      expect((await api.get("/store/hesap/yorumlar", a)).data.yorumlanabilir).toEqual([])
    })

    it("teslim sonrası yazılır, onayla yayınlanır, düzenleyince yeniden onaya düşer; ortalama ve özet doğru", async () => {
      const a = await uye("a@ornek.test", "Ayşe", "Demir")
      const sipId = await siparisVer(a, "a@ornek.test", "BLK-SYH-38", "teslim")
      const hak = (await api.get("/store/hesap/yorumlar", a)).data.yorumlanabilir
      expect(hak).toEqual([expect.objectContaining({ handle: "blok-siyah", numara: "38", urun_adi: expect.any(String) })])
      expect(hak[0].siparis_id).toBeUndefined()

      const kotu = await hata(api.post("/store/hesap/yorumlar", { handle: "blok-siyah", puan: 6, metin: "kısa", kalip: "bol" }, a))
      expect(kotu?.data.alanlar).toEqual({ puan: "gecersiz", metin: "kisa", kalip: "gecersiz" })

      const yaz = await api.post("/store/hesap/yorumlar", { handle: "BLOK-SIYAH", puan: 4, metin: "  Çok rahat,   bir numara büyük aldım. ", kalip: "dar" }, a)
      expect(yaz.data.yorum).toMatchObject({ handle: "blok-siyah", puan: 4, metin: "Çok rahat, bir numara büyük aldım.", kalip: "dar", numara: "38", ad: "Ayşe D.", durum: "bekliyor" })
      // Onaylanmadan vitrinde yok.
      expect((await api.get("/store/yorumlar?handle=blok-siyah", o.h)).data).toMatchObject({ toplam: 0, ozet: { adet: 0, ortalama: null } })
      const h = (await api.get("/store/hesap/yorumlar", a)).data
      expect(h.yorumlanabilir).toEqual([])
      expect(h.yorumlarim).toHaveLength(1)

      const oz = (await api.get("/admin/panel/ozet", yonetici)).data
      expect(oz.sayilar.bekleyen_yorum).toBe(1)
      const [py] = (await api.get("/admin/panel/yorumlar?durum=bekliyor", yonetici)).data.yorumlar
      expect(py).toMatchObject({ siparis_id: sipId, urun_handle: "blok-siyah" })
      expect((await hata(api.post(`/admin/panel/yorumlar/${py.id}`, { islem: "yayinla" })))?.status).toBe(401)
      await api.post(`/admin/panel/yorumlar/${py.id}`, { islem: "yayinla", yanit: "Teşekkür ederiz!" }, yonetici)

      const v = (await api.get("/store/yorumlar?handle=blok-siyah", o.h)).data
      expect(v.toplam).toBe(1)
      expect(v.ozet).toEqual({ adet: 1, ortalama: 4, dagilim: { "1": 0, "2": 0, "3": 0, "4": 1, "5": 0 }, kalip: { dar: 1, tam: 0, genis: 0 } })
      expect(v.yorumlar[0]).toMatchObject({ ad: "Ayşe D.", puan: 4, numara: "38", satici_yaniti: "Teşekkür ederiz!" })
      // Vitrin yanıtında müşteri/sipariş kimliği yok.
      expect(Object.keys(v.yorumlar[0]).sort()).toEqual(["ad", "id", "kalip", "metin", "numara", "puan", "satici_yaniti", "tarih", "yanit_tarihi"])

      // İkinci üye: isim gizli, yalnız yıldız.
      const b = await uye("b@ornek.test", "Zeynep", "Kaya")
      await siparisVer(b, "b@ornek.test", "BLK-SYH-39", "teslim")
      const yb = (await api.post("/store/hesap/yorumlar", { handle: "blok-siyah", puan: 5, isim_gizle: true }, b)).data.yorum
      expect(yb).toMatchObject({ ad: "Z*** K***", metin: null, numara: "39" })
      const [pb] = (await api.get("/admin/panel/yorumlar?durum=bekliyor", yonetici)).data.yorumlar
      await api.post(`/admin/panel/yorumlar/${pb.id}`, { islem: "yayinla" }, yonetici)

      let ozet = (await api.get("/store/yorumlar/ozet?handles=blok-siyah,kalp-krem,olmayan", o.h)).data.ozetler
      expect(ozet).toEqual({ "blok-siyah": { ortalama: 4.5, adet: 2 }, "kalp-krem": { ortalama: null, adet: 0 } })
      expect(Object.keys((await api.get("/store/yorumlar/ozet", o.h)).data.ozetler).length).toBeGreaterThan(5)
      expect((await api.get("/store/yorumlar?handle=blok-siyah&siralama=dusuk&limit=1", o.h)).data.yorumlar.map((y: any) => y.puan)).toEqual([4])
      expect((await api.get("/store/yorumlar?handle=blok-siyah&siralama=yorumlu", o.h)).data.yorumlar.map((y: any) => y.puan)).toEqual([4, 5])

      // A düzenler → yeniden onaya düşer, ortalamadan çıkar; mağaza yanıtı korunur.
      const duz = (await api.post("/store/hesap/yorumlar", { handle: "blok-siyah", puan: 2 }, a)).data.yorum
      expect(duz).toMatchObject({ durum: "bekliyor", puan: 2, metin: null, satici_yaniti: "Teşekkür ederiz!" })
      ozet = (await api.get("/store/yorumlar/ozet?handles=blok-siyah", o.h)).data.ozetler
      expect(ozet["blok-siyah"]).toEqual({ ortalama: 5, adet: 1 })
      expect((await c.resolve("urun_yorum").listYorums({ urun_handle: "blok-siyah" })).length).toBe(2)

      // Gizle → vitrinden kalkar ama silinmez.
      await api.post(`/admin/panel/yorumlar/${pb.id}`, { islem: "gizle" }, yonetici)
      expect((await api.get("/store/yorumlar?handle=blok-siyah", o.h)).data.toplam).toBe(0)
      expect((await api.get("/store/hesap/yorumlar", b)).data.yorumlarim[0].durum).toBe("gizli")
      expect((await hata(api.post(`/admin/panel/yorumlar/${pb.id}`, { islem: "sil" }, yonetici)))?.status).toBe(400)
    })

    it("hesaplar arası izolasyon: başkasının değerlendirmesi görünmez, silinmez, üzerine yazılmaz", async () => {
      const a = await uye("a@ornek.test", "Ayşe", "Demir")
      const b = await uye("b@ornek.test", "Zeynep", "Kaya")
      await siparisVer(a, "a@ornek.test", "BLK-SYH-38", "teslim")
      await api.post("/store/hesap/yorumlar", { handle: "blok-siyah", puan: 5, metin: "A'nın değerlendirmesi" }, a)

      // B bu ürünü almadı: yazamaz, listesinde A'nınki yok, silme denemesi A'nınkini etkilemez.
      expect((await hata(api.post("/store/hesap/yorumlar", { handle: "blok-siyah", puan: 1 }, b)))?.data.alanlar).toEqual({ handle: "teslim_yok" })
      expect((await api.get("/store/hesap/yorumlar", b)).data).toEqual({ yorumlanabilir: [], yorumlarim: [] })
      expect((await api.delete("/store/hesap/yorumlar/blok-siyah", b)).data).toEqual({ silinen: 0 })
      expect((await api.get("/store/hesap/yorumlar", a)).data.yorumlarim).toEqual([expect.objectContaining({ puan: 5, metin: "A'nın değerlendirmesi" })])

      // B aynı ürünü alıp yazınca kendi kaydı açılır; A'nınki değişmez.
      await siparisVer(b, "b@ornek.test", "BLK-SYH-40", "teslim")
      await api.post("/store/hesap/yorumlar", { handle: "blok-siyah", puan: 1, metin: "B'nin değerlendirmesi" }, b)
      expect((await api.get("/store/hesap/yorumlar", a)).data.yorumlarim).toEqual([expect.objectContaining({ puan: 5, metin: "A'nın değerlendirmesi" })])
      expect((await api.get("/store/hesap/yorumlar", b)).data.yorumlarim).toEqual([expect.objectContaining({ puan: 1, numara: "40" })])

      // A kendi değerlendirmesini siler, sonra yeniden yazabilir.
      expect((await api.delete("/store/hesap/yorumlar/blok-siyah", a)).data).toEqual({ silinen: 1 })
      expect((await api.get("/store/hesap/yorumlar", a)).data.yorumlanabilir.map((x: any) => x.handle)).toEqual(["blok-siyah"])
      expect((await api.get("/store/hesap/yorumlar", b)).data.yorumlarim).toHaveLength(1)
      const yeniden = await api.post("/store/hesap/yorumlar", { handle: "blok-siyah", puan: 3 }, a)
      expect(yeniden.data.yorum.puan).toBe(3)

      // Mağaza tarafı uçları müşteri anahtarıyla açılmaz.
      expect((await hata(api.get("/admin/panel/yorumlar", a)))?.status).toBe(401)
    })

    it("aynı anda gelen iki gönderim tek kayıt açar", async () => {
      const a = await uye("a@ornek.test")
      await siparisVer(a, "a@ornek.test", "BLK-SYH-38", "teslim")
      const sonuc = await Promise.all([3, 4, 5].map((p) => api.post("/store/hesap/yorumlar", { handle: "blok-siyah", puan: p }, a)))
      expect(sonuc.every((r) => r.status === 200)).toBe(true)
      expect((await api.get("/store/hesap/yorumlar", a)).data.yorumlarim).toHaveLength(1)
    })

    it("yayından kalkan ürün değerlendirilemez ve özetlerde yer almaz", async () => {
      const a = await uye("a@ornek.test")
      await siparisVer(a, "a@ornek.test", "BLK-SYH-38", "teslim")
      const urun = c.resolve(Modules.PRODUCT) as any
      const { product_id } = await varyant(c, "BLK-SYH-38")
      await urun.updateProducts(product_id, { status: "draft" })
      expect((await api.get("/store/hesap/yorumlar", a)).data.yorumlanabilir).toEqual([])
      expect((await hata(api.post("/store/hesap/yorumlar", { handle: "blok-siyah", puan: 5 }, a)))?.data.alanlar).toEqual({ handle: "teslim_yok" })
      expect((await api.get("/store/yorumlar/ozet?handles=blok-siyah", o.h)).data.ozetler).toEqual({})
    })
  },
})
