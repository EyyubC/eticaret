import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { ekle, hata, ortamKur, sepetAc, type Ortam } from "./yardimci"

// Panelden yeni ürün ekleme, fotoğraf yükleme, bilgi düzenleme ve arşiv (T-CL-014).
jest.setTimeout(240 * 1000)

const WEBP = "data:image/webp;base64,UklGRhoAAABXRUJQVlA4TA0AAAAvAAAAEAcQERGIiP4HAA=="
const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let o: Ortam
    let y: { headers: Record<string, string> }

    beforeEach(async () => {
      o = await ortamKur(getContainer())
      await api.post("/store/panel-kurulum", { eposta: "sahip@ornek.test", sifre: "gizli-sifre-1" }, o.h)
      const { data } = await api.post("/auth/user/emailpass", { email: "sahip@ornek.test", password: "gizli-sifre-1" })
      y = { headers: { authorization: `Bearer ${data.token}` } }
    })

    const yukle = async (...veri: string[]) =>
      (await api.post("/admin/panel/fotograflar", { dosyalar: veri.map((v) => ({ veri: v })) }, y)).data.gorseller as string[]
    const yeni = async (g: any = {}) => (await api.post("/admin/panel/urunler", {
      ad: "Fiyonklu Stiletto", renk: "Bordo", fiyat: "1.899", kategori: "stiletto", topuk_tipi: "ince", topuk_cm: "8,5",
      seckiler: ["ofis", "davet"], aciklama: "Önde saten fiyonk.", kalip: "normal", malzeme: "Saten", ...g,
    }, y)).data.urun
    const kart = async (handle: string) => (await api.get(`/store/katalog?handle=${handle}`, o.h)).data.urunler[0]

    it("girişsiz ürün eklenemez, fotoğraf yüklenemez", async () => {
      expect((await hata(api.post("/admin/panel/urunler", { ad: "x" })))?.status).toBe(401)
      expect((await hata(api.post("/admin/panel/fotograflar", { dosyalar: [{ veri: WEBP }] })))?.status).toBe(401)
    })

    it("fotoğraf yükle, ürün ekle: sitede fotoğraflar sırasıyla, 36-40 numara, stok 1000, sepete eklenir", async () => {
      const gorseller = await yukle(WEBP, PNG)
      expect(gorseller).toHaveLength(2)
      expect(gorseller[0]).toMatch(/\/static\/[0-9]+-urun-[0-9a-f]+\.webp$/)
      const dosya = await api.get(new URL(gorseller[0]).pathname)
      expect(dosya.status).toBe(200)

      const u = await yeni({ gorseller: [gorseller[1], gorseller[0]] })
      expect(u).toMatchObject({ ad: "Fiyonklu Stiletto · Bordo", handle: "fiyonklu-stiletto-bordo", durum: "satista", fiyat: 1899,
        gorsel: gorseller[1], gorseller: [gorseller[1], gorseller[0]], kategori: "stiletto", seckiler: expect.arrayContaining(["ofis", "davet"]),
        topuk_cm: 8.5, kalip: "normal", malzeme: "Saten" })
      expect(u.numaralar.map((n: any) => [n.numara, n.stok, n.acik])).toEqual([36, 37, 38, 39, 40].map((n) => [String(n), 1000, true]))

      const k = await kart("fiyonklu-stiletto-bordo")
      expect(k).toMatchObject({ ad: "Fiyonklu Stiletto", kategori: "stiletto", topuk_tipi: "ince", topuk_cm: 8.5, icerik: "ayakkabi",
        aciklama: "Önde saten fiyonk.", gorsel: gorseller[1], gorseller: [gorseller[1], gorseller[0]], renk: { ad: "Bordo", slug: "bordo" },
        stokta_numaralar: ["36", "37", "38", "39", "40"] })
      expect(k.fiyat.en_az).toBe(1899)

      const cart = await sepetAc(api, o)
      const son = await ekle(api, o, cart.id, k.varyantlar.find((v: any) => v.numara === "38").id)
      expect(Number(son.items[0].unit_price)).toBe(1899)
    })

    it("aynı ad ve renk: adres çakışmaz; aynı adlı ürün aynı modele bağlanır; kapalı numara satılmaz; taslak sitede görünmez", async () => {
      const a = await yeni()
      const b = await yeni({ yayinda: false })
      expect(b.handle).toBe("fiyonklu-stiletto-bordo-2")
      expect(b.durum).toBe("taslak")
      expect(await kart(b.handle)).toBeUndefined()

      const siyah = await yeni({ renk: "Siyah", numaralar: ["37", "38"] })
      expect(siyah.model).toBe(a.model)
      expect(siyah.numaralar.filter((n: any) => n.acik).map((n: any) => n.numara)).toEqual(["37", "38"])
      const k = await kart(siyah.handle)
      expect(k.stokta_numaralar).toEqual(["37", "38"])
      expect(k.diger_renkler.map((r: any) => r.handle)).toContain(a.handle)

      // Takım: mevcut "takim" modeline bağlanır, içerik ayakkabı + çanta
      const takim = await yeni({ ad: "Yeni Takım", renk: "Lacivert", kategori: "takim", topuk_tipi: "blok", model: "takim" })
      expect((await kart(takim.handle)).icerik).toBe("ayakkabi+canta")
      expect((await kart("gumus-takim")).diger_renkler.map((r: any) => r.handle)).toContain(takim.handle)
    })

    it("hatalı bilgiler reddedilir", async () => {
      const red = async (g: any) => (await hata(api.post("/admin/panel/urunler", {
        ad: "Deneme", renk: "Siyah", fiyat: 1000, kategori: "klasik", topuk_tipi: "blok", ...g }, y)))?.data?.message
      expect(await red({ ad: "" })).toMatch(/Ürün adı/)
      expect(await red({ fiyat: 0 })).toMatch(/Fiyat/)
      expect(await red({ kategori: "terlik" })).toMatch(/Kategori/)
      expect(await red({ topuk_tipi: undefined })).toMatch(/Topuk tipi/)
      expect(await red({ numaralar: ["35"] })).toMatch(/Numaralar/)
      expect(await red({ numaralar: [] })).toMatch(/En az bir/)
      expect(await red({ topuk_cm: 40 })).toMatch(/Topuk boyu/)
      expect(await red({ model: "olmayan" })).toMatch(/model/)
      expect(await red({ gorseller: ["https://baska-site.test/a.jpg"] })).toMatch(/Fotoğraf/)
      const foto = async (veri: string) => (await hata(api.post("/admin/panel/fotograflar", { dosyalar: [{ veri }] }, y)))?.data?.message
      expect(await foto("data:image/gif;base64,R0lGODlhAQABAAAAACw=")).toMatch(/JPG, PNG veya WEBP/)
      expect(await foto("data:image/webp;base64,aGVsbG8gd29ybGQ=")).toMatch(/okunamadı/)
    })

    it("mevcut ürünün bilgisi ve fotoğrafları düzenlenir; adres ve renk değişmez", async () => {
      const { data: { urunler } } = await api.get("/admin/panel/urunler", y)
      const blok = urunler.find((u: any) => u.handle === "blok-siyah")
      expect(blok.gorseller).toEqual([]) // eski ürünlerin fotoğrafları vitrinde
      const [g1] = await yukle(WEBP)
      const { data: { urun } } = await api.post(`/admin/panel/urunler/${blok.id}`, { bilgi: {
        ad: "Klasik Blok Topuklu Ayakkabı", aciklama: "Yeni açıklama", topuk_cm: 5, seckiler: ["gunluk"], gorseller: [g1] } }, y)
      expect(urun).toMatchObject({ handle: "blok-siyah", renk: "Siyah", baslik: "Klasik Blok Topuklu Ayakkabı", aciklama: "Yeni açıklama",
        topuk_cm: 5, seckiler: ["gunluk"], gorseller: [g1], model: "blok", kategori: "klasik" })
      const k = await kart("blok-siyah")
      expect(k).toMatchObject({ ad: "Klasik Blok Topuklu Ayakkabı", topuk_cm: 5, seckiler: ["gunluk"], gorseller: [g1], model: "blok" })
    })

    it("arşiv: sitede görünmez, satılmaz, arşivden çıkınca yayında değil olur", async () => {
      const u = await yeni()
      const arsiv = (await api.post(`/admin/panel/urunler/${u.id}`, { arsiv: true }, y)).data.urun
      expect(arsiv).toMatchObject({ durum: "arsiv", yayinda: false })
      expect(await kart(u.handle)).toBeUndefined()
      expect((await hata(api.post(`/admin/panel/urunler/${u.id}`, { yayinda: true }, y)))?.status).toBe(400)
      const geri = (await api.post(`/admin/panel/urunler/${u.id}`, { arsiv: false }, y)).data.urun
      expect(geri).toMatchObject({ durum: "taslak", yayinda: false })
      const acik = (await api.post(`/admin/panel/urunler/${u.id}`, { yayinda: true }, y)).data.urun
      expect(acik.durum).toBe("satista")
      expect(await kart(u.handle)).toBeDefined()
    })
  },
})
