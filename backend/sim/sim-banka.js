// Yerel ödeme benzetimi: iyzico Checkout Form ve otomatik havale/EFT davranışını kaba hatlarıyla taklit eder.
// GERÇEK iyzico veya banka DEĞİLDİR. Gerçek kart, IBAN veya müşteri verisi kullanmaz.
// Doğrudan çalıştırma: node sim/sim-banka.js   (port 9500, durum sim/durum.json dosyasında)
// Testler simBankaKur() ile kendi örneğini bellek içi durumla açar.
const http = require("node:http")
const crypto = require("node:crypto")
const fs = require("node:fs")
const path = require("node:path")

function simBankaKur({ port = 9500, secret = "yalnizca-yerel-imza", medusaUrl = "http://localhost:9000", durumDosyasi = null } = {}) {
  let db = { cf: {}, havale: {}, eslesmeyen: [], olaylar: [] }
  if (durumDosyasi && fs.existsSync(durumDosyasi)) db = JSON.parse(fs.readFileSync(durumDosyasi, "utf8"))
  const save = () => { if (durumDosyasi) fs.writeFileSync(durumDosyasi, JSON.stringify(db, null, 2)) }
  const log = (e) => { db.olaylar.push({ at: new Date().toISOString(), ...e }); save() }
  const sign = (body) => crypto.createHmac("sha256", secret).update(body).digest("hex")
  const ayar = { medusaUrl }

  async function bildirimGonder(provider, payload, kez = 1, imza = null) {
    const body = JSON.stringify(payload)
    const sonuc = []
    for (let i = 0; i < kez; i++) {
      const r = await fetch(`${ayar.medusaUrl}/hooks/payment/${provider}`, {
        method: "POST", headers: { "content-type": "application/json", "x-sim-signature": imza ?? sign(body) }, body,
      }).then((r) => r.status).catch((e) => "HATA " + e.message)
      sonuc.push(r)
    }
    log({ tur: "bildirim", provider, payload, sonuc })
    return sonuc
  }

  const routes = {
    // --- Kart (iyzico CF benzeri) ---
    "POST /cf/init": (b) => {
      const token = "cf_" + crypto.randomBytes(8).toString("hex")
      db.cf[token] = { token, conversationId: b.conversationId, paidPrice: b.paidPrice, currency: b.currency, status: "INIT", paymentId: null, refunds: [], cancelled: false }
      log({ tur: "cf_init", token })
      return { status: "success", token, paymentPageUrl: `http://localhost:${port}/cf/page/${token}` }
    },
    "POST /cf/retrieve": (b) => {
      const p = db.cf[b.token]
      if (!p) return { status: "failure", errorMessage: "token bulunamadı" }
      return { status: "success", token: p.token, conversationId: p.conversationId, paymentStatus: p.status, paymentId: p.paymentId, paidPrice: p.paidPrice, currency: p.currency, cancelled: p.cancelled, refunds: p.refunds }
    },
    // Test denetimi: müşterinin 3DS ekranında ödemeyi bitirmesi. webhook: kaç bildirim (0 = hiç, kayıp bildirim).
    "POST /cf/pay": async (b) => {
      const p = db.cf[b.token]
      if (!p) return { status: "failure" }
      p.status = b.outcome === "fail" ? "FAILURE" : "SUCCESS"
      if (p.status === "SUCCESS") p.paymentId = "pay_" + crypto.randomBytes(6).toString("hex")
      if (b.paidPrice) p.paidPrice = b.paidPrice // yanlış tutar senaryosu
      log({ tur: "cf_odendi", token: p.token, status: p.status })
      const kez = b.webhook ?? 1
      const sonuc = kez > 0
        ? await bildirimGonder("iyzico-sim_iyzico-sim", { iyziEventType: "CHECKOUT_FORM_AUTH", token: p.token, paymentConversationId: p.conversationId, status: p.status, paymentId: p.paymentId }, kez)
        : []
      return { status: "success", paymentStatus: p.status, bildirimSonuclari: sonuc }
    },
    "POST /cf/cancel": (b) => {
      const p = Object.values(db.cf).find((x) => x.paymentId === b.paymentId)
      if (!p) return { status: "failure", errorMessage: "ödeme yok" }
      if (p.cancelled) return { status: "failure", errorMessage: "zaten iptal edildi" }
      p.cancelled = true; log({ tur: "cf_iptal", paymentId: b.paymentId })
      return { status: "success" }
    },
    "POST /cf/refund": (b) => {
      const p = Object.values(db.cf).find((x) => x.paymentId === b.paymentId)
      if (!p) return { status: "failure", errorMessage: "ödeme yok" }
      p.refunds.push({ amount: b.amount, at: new Date().toISOString() }); log({ tur: "cf_iade", paymentId: b.paymentId, amount: b.amount })
      return { status: "success" }
    },
    // --- Havale/EFT ---
    "POST /havale/init": (b) => {
      const reference = "EFT" + crypto.randomBytes(3).toString("hex").toUpperCase()
      db.havale[reference] = { reference, conversationId: b.conversationId, amount: b.amount, iban: "TR00 0000 0000 0000 0000 0000 00", receiver: "ÖRNEK MAĞAZA (test)", deadline: b.deadline, transfers: [], refunds: [] }
      log({ tur: "havale_init", reference })
      return { status: "success", ...db.havale[reference] }
    },
    "POST /havale/retrieve": (b) => {
      const h = db.havale[b.reference]
      if (!h) return { status: "failure" }
      return { status: "success", ...h }
    },
    // Test denetimi: müşterinin bankadan transfer yapması.
    "POST /havale/transfer": async (b) => {
      const h = db.havale[b.reference]
      const transfer = { id: "trf_" + crypto.randomBytes(5).toString("hex"), amount: String(b.amount), reference: b.reference, at: b.at || new Date().toISOString() }
      if (h) h.transfers.push(transfer)
      else db.eslesmeyen.push(transfer)
      log({ tur: "havale_transfer", transfer, eslesti: !!h })
      const kez = b.webhook ?? 1
      const sonuc = kez > 0 && h
        ? await bildirimGonder("havale-sim_havale-sim", { eventType: "TRANSFER_RECEIVED", reference: b.reference, conversationId: h.conversationId, transferId: transfer.id, amount: transfer.amount }, kez)
        : []
      return { status: "success", eslesti: !!h, transfer, bildirimSonuclari: sonuc }
    },
    "POST /havale/refund": (b) => {
      const h = db.havale[b.reference]
      if (!h) return { status: "failure" }
      h.refunds.push({ amount: b.amount, transferId: b.transferId ?? null, at: new Date().toISOString() }); log({ tur: "havale_iade", b })
      return { status: "success" }
    },
    "POST /havale/eslesmeyen": () => ({ status: "success", transfers: db.eslesmeyen }),
    // Test denetimi: imzası bozuk bildirim.
    "POST /test/sahte-bildirim": async (b) => ({ sonuc: await bildirimGonder(b.provider, b.payload, 1, "sahte-imza") }),
    "GET /state": () => db,
    "POST /reset": () => { db = { cf: {}, havale: {}, eslesmeyen: [], olaylar: [] }; save(); return { ok: true } },
  }

  const server = http.createServer(async (req, res) => {
    let raw = ""
    for await (const c of req) raw += c
    const h = routes[`${req.method} ${req.url}`]
    if (!h) { res.writeHead(404); return res.end() }
    try {
      const out = await h(raw ? JSON.parse(raw) : {})
      res.writeHead(200, { "content-type": "application/json" }); res.end(JSON.stringify(out))
    } catch (e) { res.writeHead(500); res.end(String(e)) }
  })

  return {
    server, ayar,
    durum: () => db,
    dinle: () => new Promise((ok) => server.listen(port, "127.0.0.1", () => ok())), // yalnız bu bilgisayar
    kapat: () => new Promise((ok) => server.close(() => ok())),
  }
}

module.exports = { simBankaKur }

if (require.main === module) {
  const s = simBankaKur({
    port: Number(process.env.SIM_PORT || 9500),
    secret: process.env.SIM_WEBHOOK_SECRET || "yalnizca-yerel-imza",
    medusaUrl: process.env.MEDUSA_URL || "http://localhost:9000",
    durumDosyasi: path.join(__dirname, "durum.json"),
  })
  s.dinle().then(() => console.log(`sim-banka :${process.env.SIM_PORT || 9500}`))
}
