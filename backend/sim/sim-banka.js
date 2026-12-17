// Yerel ödeme benzetimi: iyzico Checkout Form ve otomatik havale/EFT davranışını kaba hatlarıyla taklit eder.
// GERÇEK iyzico veya banka DEĞİLDİR. Gerçek kart, IBAN veya müşteri verisi kullanmaz.
// Doğrudan çalıştırma: node sim/sim-banka.js   (port 9500, durum sim/durum.json dosyasında)
// Testler simBankaKur() ile kendi örneğini bellek içi durumla açar.
const http = require("node:http")
const crypto = require("node:crypto")
const fs = require("node:fs")
const path = require("node:path")

function simBankaKur({ port = 9500, secret = "yalnizca-yerel-imza", medusaUrl = "http://127.0.0.1:9000", durumDosyasi = null, sayfaUrl = null } = {}) {
  // Tarayıcının açtığı deneme ödeme sayfalarının adresi. Yayında https://deneme-odeme.<alan adı> olur.
  const sayfaKok = (sayfaUrl || `http://127.0.0.1:${port}`).replace(/\/+$/, "")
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
      return { status: "success", token, paymentPageUrl: `${sayfaKok}/cf/page/${token}` }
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
      return { status: "success", ...db.havale[reference], pageUrl: `${sayfaKok}/havale/page/${reference}` }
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

  // Tarayıcıdan deneme için basit sayfalar: kart doğrulama ve havale gönderme. Yalnız yerel test.
  const kacis = (x) => String(x ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c])
  const sayfa = (baslik, govde) => `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${kacis(baslik)}</title>
<style>body{font-family:system-ui,sans-serif;max-width:28rem;margin:3rem auto;padding:0 1rem;color:#222}.not{background:#fff4d6;padding:.6rem .8rem;border-radius:6px;font-size:.9rem}button{font:inherit;padding:.7rem 1.1rem;margin:.3rem .3rem 0 0;border-radius:6px;border:1px solid #222;background:#222;color:#fff;cursor:pointer}button.ikinci{background:#fff;color:#222}dl{display:grid;grid-template-columns:auto 1fr;gap:.3rem .8rem}dt{color:#666}</style></head>
<body><p class="not">Deneme bankası. Gerçek ödeme değildir, kart bilgisi istenmez.</p>${govde}</body></html>`
  const sayfalar = {
    "cf": async (method, anahtar, form) => {
      const p = db.cf[anahtar]
      if (!p) return sayfa("Bulunamadı", "<h1>Ödeme bulunamadı</h1>")
      if (method === "POST" && p.status === "INIT") await routes["POST /cf/pay"]({ token: p.token, outcome: form.get("sonuc") === "red" ? "fail" : "ok" })
      if (p.status === "SUCCESS") return sayfa("Ödeme alındı", "<h1>Ödeme onaylandı</h1><p>Bu sekmeyi kapatıp mağazaya dönebilirsin. Sipariş birkaç saniye içinde orada görünür.</p>")
      if (p.status === "FAILURE") return sayfa("Ödeme reddedildi", "<h1>Ödeme reddedildi</h1><p>Mağazaya dönüp yeniden deneyebilirsin.</p>")
      return sayfa("Kart doğrulama", `<h1>Kart doğrulama (deneme)</h1><dl><dt>Tutar</dt><dd>${kacis(p.paidPrice)} TL</dd></dl>
<form method="post"><button name="sonuc" value="onay">Ödemeyi onayla</button><button class="ikinci" name="sonuc" value="red">Reddet</button></form>`)
    },
    "havale": async (method, anahtar, form) => {
      const h = db.havale[anahtar]
      if (!h) return sayfa("Bulunamadı", "<h1>Havale kaydı bulunamadı</h1>")
      if (method === "POST") await routes["POST /havale/transfer"]({ reference: h.reference, amount: form.get("tutar") || h.amount })
      const gonderilen = h.transfers.map((t) => `<li>${kacis(t.amount)} TL · ${kacis(t.at)}</li>`).join("")
      return sayfa("Havale gönder", `<h1>Havale / EFT gönder (deneme)</h1><dl><dt>Alıcı</dt><dd>${kacis(h.receiver)}</dd><dt>IBAN</dt><dd>${kacis(h.iban)}</dd><dt>Açıklama</dt><dd>${kacis(h.reference)}</dd><dt>Tutar</dt><dd>${kacis(h.amount)} TL</dd></dl>
${gonderilen ? `<p>Gönderilen:</p><ul>${gonderilen}</ul><p>Mağazaya dönebilirsin.</p>` : ""}
<form method="post"><input type="hidden" name="tutar" value="${kacis(h.amount)}"><button>Havaleyi gönder</button></form>`)
    },
  }

  const server = http.createServer(async (req, res) => {
    let raw = ""
    for await (const c of req) raw += c
    const s = /^\/(cf|havale)\/page\/([A-Za-z0-9_]+)$/.exec(req.url)
    if (s && (req.method === "GET" || req.method === "POST")) {
      try {
        const html = await sayfalar[s[1]](req.method, s[2], new URLSearchParams(raw))
        res.writeHead(200, { "content-type": "text/html; charset=utf-8" }); return res.end(html)
      } catch (e) { res.writeHead(500); return res.end(String(e)) }
    }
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
    medusaUrl: process.env.MEDUSA_URL || "http://127.0.0.1:9000",
    durumDosyasi: path.join(__dirname, "durum.json"),
    sayfaUrl: process.env.SIM_SAYFA_URL || null,
  })
  s.dinle().then(() => console.log(`sim-banka :${process.env.SIM_PORT || 9500}`))
}
