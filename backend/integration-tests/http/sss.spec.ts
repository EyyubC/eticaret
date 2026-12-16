import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { BLOK, ISILTILI, SSS, enIyiEslesme } from "../../src/lib/sss"
import { Ortam, hata, ortamKur, stokAyarla } from "./yardimci"

// T-CL-009: yapay zekâsız SSS yanıtlayıcı. Tüm sorular sentetik.
jest.setTimeout(240 * 1000)

const konu = (soru: string, handle?: string) => enIyiEslesme(soru, SSS, { handle }).map((e) => e.kayit.konu)

describe("SSS eşleştirme (birim)", () => {
  it("listedeki soruların hepsi kendi ürününde kendi cevabını bulur", () => {
    for (const k of SSS) {
      const handle = k.urunler?.[0]
      for (const s of k.sorular) expect([s, konu(s, handle)]).toEqual([s, expect.arrayContaining([k.konu])])
    }
  })

  it("farklı yazımlar da eşleşir", () => {
    expect(konu("kalıbı dar mı acaba", "blok-siyah")).toEqual(["kalip"])
    expect(konu("kargo ücreti ne kadar")).toEqual(["kargo-ucret"])
    expect(konu("kac gunde kargoya verilir")).toEqual(["kargo-sure"])
    expect(konu("topuk kaç santim", "gumus-takim")).toEqual(["topuk"])
    expect(konu("çanta dahil mi", "siyah-stiletto-takim")).toEqual(["canta-dahil"])
    expect(konu("39 numara var mı", "kalp-krem")).toEqual(["stok"])
  })

  it("bir modelin bilgisi başka modelin sayfasında kullanılmaz", () => {
    expect(konu("Topuk boyu kaç cm?", "kalp-krem")).toEqual([])
    expect(konu("Ayakkabının malzemesi nedir?", "blok-krem")).toEqual([])
    expect(konu("Ayakkabı tam kalıp mı?", "sivri-kahve")).toEqual([])
    expect(konu("Çantanın ölçüleri nedir?", "sampanya-takim")).toEqual([])
    expect(konu("Çanta ürüne dahil mi?", "blok-siyah")).toEqual([])
    expect(konu("36 numara kaç cm?", "blok-krem")).toEqual([])
  })

  it("ürün sayfası dışında modele göre değişen bilgi modeller adıyla birlikte döner", () => {
    const e = enIyiEslesme("Ayakkabı tam kalıp mı?", SSS, {})
    expect(e.map((x) => x.kayit.urunler)).toEqual(expect.arrayContaining([BLOK, ISILTILI]))
  })

  it("numara ölçüsü yalnız kesin kayıtla: 36 ve 40 var, 38 yok", () => {
    expect(konu("36 numara kaç cm?", "blok-siyah")).toEqual(["cm-36"])
    expect(konu("40 numara kaç cm", "blok-siyah")).toEqual(["cm-40"])
    expect(konu("38 numara kaç cm?", "blok-siyah")).not.toContain("cm-36")
    expect(konu("38 numara kaç cm?", "blok-siyah")).not.toContain("cm-40")
  })

  it("ilgisiz soru eşleşmez", () => {
    expect(konu("Kapıda ödeme var mı?")).toEqual([])
    expect(konu("Faturalı satış yapıyor musunuz?", "blok-siyah")).toEqual([])
  })
})

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let o: Ortam
    let c: any
    let yonetici: any
    beforeEach(async () => {
      c = getContainer(); o = await ortamKur(c)
      await api.post("/store/panel-kurulum", { eposta: "sahip@ornek.test", sifre: "gizli-sifre-1" }, o.h)
      const { data } = await api.post("/auth/user/emailpass", { email: "sahip@ornek.test", password: "gizli-sifre-1" })
      yonetici = { headers: { authorization: `Bearer ${data.token}` } }
    })
    const sor = async (soru: string, handle?: string) => (await api.post("/store/sss", { soru, handle }, o.h)).data
    const bekleyen = async () => (await api.get("/admin/panel/sorular?durum=bekliyor", yonetici)).data.sorular

    it("bulduğu soruda cevap verir, panele düşürmez", async () => {
      const r = await sor("Kalıbı dar mı?", "blok-siyah")
      expect(r).toEqual({ bulundu: true, cevaplar: [{ konu: "kalip", cevap: "Klasik blok topuklu modelimiz hafif geniş kalıptır." }] })
      expect(await bekleyen()).toHaveLength(0)
    })

    it("kargo bilgisi güncel değerden", async () => {
      expect((await sor("Kargo ücreti ne kadar?")).cevaplar[0].cevap).toBe("Kargo ücretimiz 49 TL'dir.")
      expect((await sor("Siparişim ne zaman kargoya verilir?")).cevaplar[0].cevap).toMatch(/3 iş günü/)
    })

    it("stok sorusu o ürünün güncel stoğuyla cevaplanır", async () => {
      await stokAyarla(c, "BLK-SYH-39", 0)
      expect((await sor("39 numara var mı?", "blok-siyah")).cevaplar[0].cevap).toMatch(/39 numarası şu an tükendi/)
      expect((await sor("40 numara stokta var mı?", "blok-siyah")).cevaplar[0].cevap).toMatch(/40 numarası stokta var/)
      expect((await sor("Stokta var mı?", "blok-siyah")).cevaplar[0].cevap).not.toMatch(/\b39\b/)
    })

    it("başka modelin bilgisi gerekiyorsa ve 38 cm sorusunda cevap yok, soru panele düşer", async () => {
      expect(await sor("Topuk boyu kaç cm?", "kalp-krem")).toEqual({ bulundu: false, iletildi: true })
      expect(await sor("38 numara kaç cm?", "blok-siyah")).toEqual({ bulundu: false, iletildi: true })
      expect(await sor("38 numara kaç cm?", "blok-siyah")).toEqual({ bulundu: false, iletildi: true }) // ikinci kez kayıt açmaz
      const b = await bekleyen()
      expect(b.map((s: any) => [s.urun_handle, s.soru]).sort()).toEqual([
        ["blok-siyah", "38 numara kaç cm?"], ["kalp-krem", "Topuk boyu kaç cm?"],
      ])
    })

    it("ürün sayfası dışındaki bilinmeyen soru 'Genel soru' olarak panele düşer", async () => {
      expect(await sor("Kapıda ödeme var mı?")).toEqual({ bulundu: false, iletildi: true })
      expect((await bekleyen())[0]).toMatchObject({ urun_handle: "genel", urun_adi: "Genel soru" })
    })

    it("panelde 'otomatik yanıtlara ekle' denilen cevap yalnız o üründe kullanılır", async () => {
      await sor("Kalp tokası metal mi?", "kalp-krem")
      const [s] = await bekleyen()
      expect((await hata(api.post(`/admin/panel/sorular/${s.id}`, { sss: true }, yonetici)))?.status).toBe(400) // cevapsız eklenemez
      await api.post(`/admin/panel/sorular/${s.id}`, { cevap: "Evet, toka metaldir.", sss: true }, yonetici)
      expect(await sor("Tokası metal mi?", "kalp-krem")).toMatchObject({ bulundu: true, cevaplar: [{ cevap: "Evet, toka metaldir." }] })
      expect((await sor("Tokası metal mi?", "kalp-siyah")).bulundu).toBe(false)
      // Gizlenen soru otomatik yanıttan da çıkar.
      await api.post(`/admin/panel/sorular/${s.id}`, { gizle: true }, yonetici)
      expect((await sor("Tokası metal mi?", "kalp-krem")).bulundu).toBe(false)
    })

    it("geçersiz istekler", async () => {
      expect((await hata(api.post("/store/sss", { soru: "a" }, o.h)))?.status).toBe(400)
      expect((await hata(api.post("/store/sss", { soru: "Kalıbı nasıl?", handle: "yok-boyle-urun" }, o.h)))?.status).toBe(404)
    })
  },
})
