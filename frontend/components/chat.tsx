"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Send } from "lucide-react";
import { sssSor, type Oneri } from "../lib/musteri";
import { useShop } from "./context";
import { OneriKarti } from "./sorular";

type Message = { customer?: boolean; text: string; size?: number; cards?: Oneri[] };

export function Chat({ visible }: { visible: boolean }) {
  const path = usePathname();
  const { products, open } = useShop();
  const product = products.find(p => path === "/urun/" + p.handle);
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const log = useRef<HTMLDivElement>(null);
  const limit = question ? 499 - question.length : 500;

  useEffect(() => {
    if (visible && log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [visible, messages, busy]);

  async function send(value: string) {
    const text = value.trim();
    if (busy || !text) return;
    const query = question ? question + " " + text : text;
    if (query.length < 5 || query.length > 500) {
      setError("Sorunu 5 ile 500 karakter arasında yaz.");
      return;
    }
    setBusy(true);
    setError("");
    setDraft("");
    setMessages(old => [...old, { customer: true, text }]);
    try {
      const reply = await sssSor(product?.handle ?? "", query, "");
      const follow = reply.bulundu && reply.tur === "soru";
      setQuestion(follow && query.length <= 490 ? query : "");
      const answer = reply.bulundu ? reply.cevaplar.map(c => c.cevap).join("\n")
        : reply.iletildi ? "Otomatik yanıt bulamadım. Sorunu mağazaya ilettim." : "Yanıt bulunamadı.";
      setMessages(old => [...old, {
        text: answer + (follow && query.length > 490 ? " Tercihlerini daha kısa bir soruda birleştirebilir misin?" : ""),
        size: reply.bulundu && reply.numara ? Number(reply.numara) : undefined,
        cards: reply.bulundu ? reply.oneriler : undefined,
      }]);
    } catch {
      setMessages(old => old.slice(0, -1));
      setDraft(text);
      setError("Yanıt alınamadı. Sorunu kontrol edip tekrar deneyebilirsin.");
    } finally { setBusy(false); }
  }

  const examples = product
    ? ["Kalıbı nasıl?", "Topuk boyu kaç cm?", "38 numara var mı?"]
    : ["Model önerir misiniz?", "Kargo ücreti ne kadar?", "Davet için çantalı takım arıyorum"];
  return <div className="chat-body">
    <div className="chat-log" ref={log} role="log" aria-label="Sohbet geçmişi">
      <p className="chat-bubble">{product
        ? product.name + " · " + product.color + " hakkında ne öğrenmek istersin?"
        : "Merhaba! Nasıl bir ayakkabı arıyorsun? Numaranı, bütçeni ve nerede giyeceğini yazabilirsin."}</p>
      {messages.map((message, i) => <div key={i}>
        <p className={message.customer ? "chat-bubble mine" : "chat-bubble"}>
          <strong>{message.customer ? "Sen" : "Asistan"}</strong>{message.text}
        </p>
        {!!message.cards?.length && <ul className="sss-oneriler">
          {message.cards.map(card => <OneriKarti key={card.handle} oneri={card} numara={message.size ?? null} onVisit={() => open(null)} />)}
        </ul>}
      </div>)}
      {busy && <p role="status">Yanıt hazırlanıyor…</p>}
    </div>
    {error && <p role="alert" className="warning">{error}</p>}
    <p className="hint">Yanıtlanamayan sorular mağazaya iletilir ve yayımlanabilir. Kişisel bilgi paylaşma.</p>
    {!messages.length && !draft && <div className="chat-prompts">
      {examples.map(q => <button key={q} onClick={() => send(q)}>{q}</button>)}
    </div>}
    {question && !busy && <button className="under" onClick={() => {
      setQuestion(""); setDraft(""); setError("");
    }}>Yeni soru sor</button>}
    <form onSubmit={e => { e.preventDefault(); void send(draft); }}>
      <input aria-label="Mesajın" placeholder={question ? "Yanıtını yaz…" : "Mesajını yaz…"}
        value={draft} onChange={e => setDraft(e.target.value)} maxLength={limit} readOnly={busy} />
      <button aria-label="Gönder" disabled={busy || !draft.trim()}><Send /></button>
    </form>
  </div>;
}
