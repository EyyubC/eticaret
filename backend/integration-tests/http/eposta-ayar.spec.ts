import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { mkdtempSync, statSync } from "node:fs"
import http from "node:http"
import { tmpdir } from "node:os"
import path from "node:path"
import { Ortam, ortamKur } from "./yardimci"

// Gerçek e-posta gönderimi (T-CL-023): panelden Resend ayarı, anahtarın gizli kalması, deneme e-postası ve
// müşteri e-postalarının Resend'e gitmesi. Resend yerine yerel bir sahte sunucu kullanılır.
jest.setTimeout(240 * 1000)
const DIZIN = mkdtempSync(path.join(tmpdir(), "eposta-ayar-"))
process.env.EPOSTA_AYAR_DOSYASI = path.join(DIZIN, "eposta-ayarlari.json")
const PORT = 9617
process.env.RESEND_API_URL = `http://127.0.0.1:${PORT}`
const ANAHTAR = "re_deneme1234567890abcd"

type Gelen = { yetki: string | undefined; govde: any }
const gelenler: Gelen[] = []
let reddet: { durum: number; mesaj: string } | null = null
const sahteResend = http.createServer((req, res) => {
  let v = ""
  req.on("data", (p) => (v += p))
  req.on("end", () => {
    gelenler.push({ yetki: req.headers.authorization, govde: JSON.parse(v || "{}") })
    res.setHeader("content-type", "application/json")
    if (reddet) { res.statusCode = reddet.durum; res.end(JSON.stringify({ message: reddet.mesaj })); return }
    res.end(JSON.stringify({ id: `resend-${gelenler.length}` }))
  })
})

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let o: Ortam
    let yonetici: { headers: Record<string, string> }

    beforeAll(async () => { await new Promise<void>((r) => sahteResend.listen(PORT, "127.0.0.1", () => r())) })
    afterAll(async () => { await new Promise((r) => sahteResend.close(r)) })
    beforeEach(async () => {
      o = await ortamKur(getContainer())
      gelenler.length = 0; reddet = null
      await api.post("/store/panel-kurulum", { eposta: "sahip@ornek.test", sifre: "gizli-sifre-1" }, o.h)
      const { data } = await api.post("/auth/user/emailpass", { email: "sahip@ornek.test", password: "gizli-sifre-1" })
      yonetici = { headers: { authorization: `Bearer ${data.token}` } }
      await api.post("/admin/panel/eposta-ayarlari", { anahtari_sil: true, gonderen_adres: "", yanit_adresi: "" }, yonetici)
    })

    it("ayar yalnız yöneticiye açık; anahtar geri gönderilmez, dosya yalnız sunucu kullanıcısına açık", async () => {
      await expect(api.get("/admin/panel/eposta-ayarlari")).rejects.toMatchObject({ response: { status: 401 } })
      expect((await api.get("/admin/panel/eposta-ayarlari", yonetici)).data.bagli).toBe(false)

      await expect(api.post("/admin/panel/eposta-ayarlari", { resend_anahtar: "yanlis" }, yonetici))
        .rejects.toMatchObject({ response: { status: 400 } })
      await expect(api.post("/admin/panel/eposta-ayarlari", { gonderen_adres: "adres-degil" }, yonetici))
        .rejects.toMatchObject({ response: { status: 400 } })

      const { data } = await api.post("/admin/panel/eposta-ayarlari", {
        resend_anahtar: ` ${ANAHTAR} `, gonderen_adres: "Siparis@Walkwomen.com", gonderen_ad: "Walk Women", yanit_adresi: "sahip@ornek.test",
      }, yonetici)
      expect(data).toEqual({ bagli: true, anahtar_var: true, anahtar_sonu: "abcd", gonderen_adres: "siparis@walkwomen.com",
        gonderen_ad: "Walk Women", yanit_adresi: "sahip@ornek.test" })
      expect(JSON.stringify((await api.get("/admin/panel/eposta-ayarlari", yonetici)).data)).not.toContain(ANAHTAR)
      if (process.platform !== "win32") expect(statSync(process.env.EPOSTA_AYAR_DOSYASI!).mode & 0o077).toBe(0)

      // Boş anahtar eskisini korur; silince gönderim kapanır.
      expect((await api.post("/admin/panel/eposta-ayarlari", { resend_anahtar: "", gonderen_ad: "WW" }, yonetici)).data.bagli).toBe(true)
      expect((await api.post("/admin/panel/eposta-ayarlari", { anahtari_sil: true }, yonetici)).data).toMatchObject({ bagli: false, anahtar_var: false })
    })

    it("deneme e-postası Resend'e gider; Resend hatası panelde anlaşılır görünür", async () => {
      await expect(api.post("/admin/panel/eposta-ayarlari/deneme", { kime: "ben@ornek.test" }, yonetici))
        .rejects.toMatchObject({ response: { status: 400 } })
      await api.post("/admin/panel/eposta-ayarlari", { resend_anahtar: ANAHTAR, gonderen_adres: "siparis@walkwomen.com", gonderen_ad: "Walk Women", yanit_adresi: "sahip@ornek.test" }, yonetici)

      const { data } = await api.post("/admin/panel/eposta-ayarlari/deneme", { kime: "ben@ornek.test" }, yonetici)
      expect(data).toEqual({ gonderildi: true, id: "resend-1" })
      expect(gelenler[0].yetki).toBe(`Bearer ${ANAHTAR}`)
      expect(gelenler[0].govde).toMatchObject({ from: "Walk Women <siparis@walkwomen.com>", to: ["ben@ornek.test"], reply_to: "sahip@ornek.test" })

      reddet = { durum: 403, mesaj: "The walkwomen.com domain is not verified." }
      const r = (await api.post("/admin/panel/eposta-ayarlari/deneme", { kime: "ben@ornek.test" }, yonetici)).data
      expect(r.gonderildi).toBe(false)
      expect(r.hata).toContain("doğrulanmadı")
    })

    it("bağlıyken müşteri e-postaları (şifre yenileme) Resend ile gider ve panel içeriği gizler", async () => {
      await api.post("/store/uyelik/kayit", { ad: "Ayşe", soyad: "Deneme", eposta: "uye@ornek.test", sifre: "gizli-sifre-1", telefon: "0555 000 00 02", kvkk_onay: true }, o.h)
      expect((await api.get("/admin/panel/epostalar", yonetici)).data.yerel).toBe(true)
      expect(gelenler).toHaveLength(0)

      await api.post("/admin/panel/eposta-ayarlari", { resend_anahtar: ANAHTAR, gonderen_adres: "siparis@walkwomen.com" }, yonetici)
      await api.post("/auth/customer/emailpass/reset-password", { identifier: "uye@ornek.test" })
      for (let i = 0; i < 50 && gelenler.length === 0; i++) await new Promise((r) => setTimeout(r, 100))
      expect(gelenler).toHaveLength(1)
      expect(gelenler[0].govde).toMatchObject({ to: ["uye@ornek.test"], subject: expect.stringContaining("şifre yenileme") })
      expect(gelenler[0].govde.html).toContain("/hesap/sifre-yenile")

      const liste = (await api.get("/admin/panel/epostalar", yonetici)).data
      expect(liste.yerel).toBe(false)
      expect(liste.epostalar[0]).not.toHaveProperty("html")
    })
  },
})
