import crypto from "node:crypto"

// Yerel sağlayıcı taklidine (sim/sim-bank.mjs) istek atar. Gerçek iyzico entegrasyonunda
// bu dosyanın yerini resmi iyzipay istemcisi alır; sağlayıcı sınıflarının arayüzü aynı kalır.
export async function simCall(baseUrl: string, path: string, body: Record<string, unknown>) {
  const r = await fetch(`${baseUrl}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  })
  if (!r.ok) throw new Error(`sim ${path} HTTP ${r.status}`)
  return (await r.json()) as Record<string, any>
}

export function verifySignature(secret: string, raw: unknown, signature: unknown): boolean {
  if (typeof signature !== "string") return false
  const body = Buffer.isBuffer(raw) ? raw : Buffer.from(String(raw ?? ""))
  const expected = crypto.createHmac("sha256", secret).update(body).digest("hex")
  return expected.length === signature.length &&
    crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature))
}

// Tutarları kuruş cinsinden tam sayıya çevirerek karşılaştırır.
export const toKurus = (v: unknown) => Math.round(Number(v) * 100)
