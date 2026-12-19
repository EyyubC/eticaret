import { NextRequest, NextResponse } from "next/server";
import { GET as settings } from "../ayar/route";

const session = "ww-session";
const routes = {
  giris: "/auth/customer/emailpass",
  kayit: "/store/uyelik/kayit",
  unuttum: "/auth/customer/emailpass/reset-password",
  yenile: "/auth/customer/emailpass/update",
  dogrula: "/store/uyelik/dogrula",
  hesap: "/store/hesap",
  siparisler: "/store/hesap/siparisler",
  iadeler: "/store/hesap/iadeler",
  iadeSiparis: "/store/iadeler/siparis",
  iadeAc: "/store/iadeler",
  gonder: "/store/hesap/dogrulama-gonder",
  bagla: "/store/hesap/siparisleri-bagla",
  profil: "/store/customers/me",
  favoriler: "/store/hesap/favoriler",
  favoriEkle: "/store/hesap/favoriler",
  birlestir: "/store/hesap/favoriler/birlestir",
  adresler: "/store/customers/me/addresses?limit=100",
  adresEkle: "/store/customers/me/addresses",
  yorumlar: "/store/hesap/yorumlar",
  yorumKaydet: "/store/hesap/yorumlar",
};

export async function POST(req: NextRequest) {
  const reply = (data: unknown, status = 200, token?: string) => {
    const res = NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
    if (token !== undefined) res.cookies.set(session, token, {
      path: "/api/hesap", httpOnly: true, sameSite: "lax", secure: req.nextUrl.protocol === "https:",
      ...(token ? {} : { maxAge: 0 }),
    });
    return res;
  };
  if (req.headers.get("x-ww") !== "1" || req.headers.get("sec-fetch-site") === "cross-site") return reply({}, 403);
  const input = await req.json().catch(() => null);
  const op = input?.op;
  if (op === "cikis") return reply({}, 200, "");
  const cookie = req.cookies.get(session)?.value;
  const guest = ["giris", "kayit", "unuttum", "yenile", "dogrula"].includes(op);
  if (!guest && !cookie) return reply({}, 401);
  let path: string;
  if (op === "sepet" && /^cart_[a-zA-Z0-9]+$/.test(input.id)) path = "/store/carts/" + input.id + "/customer";
  else if (op === "favoriSil" && typeof input.id === "string" && /^[\p{L}\p{N}_-]+$/u.test(input.id))
    path = "/store/hesap/favoriler/" + encodeURIComponent(input.id);
  else if (op === "yorumSil" && typeof input.id === "string" && /^[\p{L}\p{N}_-]+$/u.test(input.id))
    path = "/store/hesap/yorumlar/" + encodeURIComponent(input.id);
  else if ((op === "adresSil" || op === "adresDuzenle") && typeof input.id === "string" && /^[a-zA-Z0-9_-]+$/.test(input.id))
    path = "/store/customers/me/addresses/" + input.id;
  else if (typeof op === "string" && Object.hasOwn(routes, op)) path = routes[op as keyof typeof routes];
  else return reply({}, 400);
  const token = op === "yenile" ? input.key : guest ? undefined : cookie;
  const read = ["hesap", "siparisler", "iadeler", "favoriler", "adresler", "yorumlar"].includes(op);
  const remove = ["adresSil", "favoriSil", "yorumSil"].includes(op);
  const body = input.body ?? {};
  try {
    const cfg = await (await settings()).json();
    if (!cfg.publishable_key) return reply({}, 503);
    const result = await fetch(cfg.backend + path, {
      method: read ? "GET" : remove ? "DELETE" : "POST", cache: "no-store",
      signal: AbortSignal.timeout(op === "iadeAc" ? 45000 : 15000),
      headers: { "content-type": "application/json", "x-publishable-api-key": cfg.publishable_key,
        ...(token ? { authorization: "Bearer " + token } : {}) },
      body: read || remove ? undefined : JSON.stringify(op === "profil"
        ? { first_name: body.first_name, last_name: body.last_name, phone: body.phone }
        : op === "sepet" ? {} : body),
    });
    const data = await result.json().catch(() => ({}));
    if (!result.ok) return reply({ alanlar: data.alanlar }, result.status, result.status === 401 && !guest ? "" : undefined);
    if (op === "giris") return data.token ? reply({}, 200, data.token) : reply({}, 502);
    if (op === "yenile") return reply({}, 200, "");
    return reply(["sepet", "profil", "unuttum", "adresEkle", "adresDuzenle", "adresSil"].includes(op) ? {} : data);
  } catch { return reply({}, 502); }
}
