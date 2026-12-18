// Satıcı (şirket) bilgileri: panelde ⚙ → Şirket bilgileri ekranından girilir. Boş alanlar gösterilmez.
const ALANLAR: [string, string][] = [["unvan", "Unvan"], ["adres", "Adres"], ["telefon", "Telefon"], ["eposta", "E-posta"],
  ["kep", "KEP adresi"], ["mersis_no", "MERSİS no"], ["ticaret_sicil", "Ticaret sicil no"], ["vergi", "Vergi dairesi ve no"]];

export function SaticiBilgileri({ satici }: { satici: Record<string, string | null> }) {
  const dolu = ALANLAR.filter(([k]) => satici[k]);
  if (!dolu.length) return null;
  return <section>
    <h2>Satıcı bilgileri</h2>
    {dolu.map(([k, ad]) => <p key={k}><strong>{ad}:</strong> {k === "eposta"
      ? <a href={"mailto:" + satici[k]}>{satici[k]}</a> : satici[k]}</p>)}
  </section>;
}
