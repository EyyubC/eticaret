process.env.MEDUSA_DISABLE_TELEMETRY = "true"
const { MetadataStorage } = require("@medusajs/framework/mikro-orm/core")

MetadataStorage.clear()
// Testlerin e-postaları geçici klasöre yazılır; mağazanın private/giden-epostalar klasörüne karışmaz.
if (!process.env.EPOSTA_KLASORU) {
  const { mkdtempSync } = require("node:fs")
  process.env.EPOSTA_KLASORU = mkdtempSync(require("node:path").join(require("node:os").tmpdir(), "epostalar-"))
}
// Geliştiricinin gerçek Resend ayarı (private/eposta-ayarlari.json) testlerde kullanılmaz: testler gerçek e-posta göndermez.
if (!process.env.EPOSTA_AYAR_DOSYASI) {
  process.env.EPOSTA_AYAR_DOSYASI = require("node:path").join(process.env.EPOSTA_KLASORU, "eposta-ayarlari.json")
}
// Geliştiricinin gerçek PayTR ayarı (private/paytr-ayarlari.json) testlerde kullanılmaz: testler deneme ödemesiyle çalışır.
if (!process.env.PAYTR_AYAR_DOSYASI) {
  process.env.PAYTR_AYAR_DOSYASI = require("node:path").join(process.env.EPOSTA_KLASORU, "paytr-ayarlari.json")
}
