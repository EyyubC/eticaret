process.env.MEDUSA_DISABLE_TELEMETRY = "true"
const { MetadataStorage } = require("@medusajs/framework/mikro-orm/core")

MetadataStorage.clear()
// Testlerin e-postaları geçici klasöre yazılır; mağazanın private/giden-epostalar klasörüne karışmaz.
if (!process.env.EPOSTA_KLASORU) {
  const { mkdtempSync } = require("node:fs")
  process.env.EPOSTA_KLASORU = mkdtempSync(require("node:path").join(require("node:os").tmpdir(), "epostalar-"))
}
