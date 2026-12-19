#!/usr/bin/env bash
# Mağazanın yedeğini sunucuda alır (T-CL-025): veritabanı (siparişler, müşteriler, ürünler, panel ayarları),
# backend/private (PayTR/e-posta ayarları, giden e-postalar), backend/static (panelden yüklenen fotoğraflar)
# ve /etc/magaza (veritabanı şifresi ve gizli anahtarlar; geri yüklemede gerekir).
#
# Kullanım (root):
#   magaza-yedek            günlük yedek (zamanlayıcı her gece 03:30 TSİ çalıştırır), son 14 tanesi saklanır
#   magaza-yedek guncelleme güncelleme öncesi yedek (magaza-guncelle çağırır), son 5 tanesi saklanır
#   magaza-yedek kur        komutu ve günlük zamanlayıcıyı kurar (tekrar çalıştırmak zararsızdır)
#   magaza-yedek liste      yedekleri listeler
# Geri yükleme: bash /opt/magaza/yayin/geri-yukle.sh <yedek klasörü>
#
# Yedekler aynı sunucuda durur: hatalı güncellemeye ve yanlışlıkla silmeye karşı korur, sunucunun
# tamamen kaybına karşı korumaz. Onun için Hetzner panelinde sunucunun "Backups" özelliği açılmalı.
set -euo pipefail
KOK=/opt/magaza
YER=/var/backups/magaza
TUR="${1:-gunluk}"

kur() {
  install -m 755 "$KOK/yayin/yedek.sh" /usr/local/bin/magaza-yedek
  cat > /etc/systemd/system/magaza-yedek.service <<UNIT
[Unit]
Description=Walk Women: günlük yedek
After=postgresql.service
[Service]
Type=oneshot
ExecStart=/usr/local/bin/magaza-yedek gunluk
UNIT
  cat > /etc/systemd/system/magaza-yedek.timer <<UNIT
[Unit]
Description=Walk Women: her gece yedek (03:30 Türkiye saati)
[Timer]
OnCalendar=*-*-* 03:30:00 Europe/Istanbul
Persistent=true
[Install]
WantedBy=timers.target
UNIT
  systemctl daemon-reload
  systemctl enable --now magaza-yedek.timer
  echo "Yedek zamanlayıcısı kuruldu: $(systemctl list-timers magaza-yedek.timer --no-legend | head -1)"
}

case "$TUR" in
  kur) kur; exit 0 ;;
  liste) ls -1 "$YER" 2>/dev/null; du -sh "$YER" 2>/dev/null || true; exit 0 ;;
  gunluk) SAKLA=14 ;;
  guncelleme) SAKLA=5 ;;
  *) echo "Bilinmeyen kullanım: $TUR (gunluk | guncelleme | kur | liste)" >&2; exit 2 ;;
esac

umask 077
mkdir -p "$YER" && chmod 700 "$YER"
# Diskte 2 GB'tan az yer kaldıysa yedek almadan çık; sunucuyu doldurmayalım.
BOS=$(df --output=avail -k "$YER" | tail -1)
if [ "$BOS" -lt 2097152 ]; then echo "Yedek alınmadı: diskte 2 GB'tan az yer var" >&2; exit 1; fi

AD="$TUR-$(date +%Y-%m-%d-%H%M%S)"
while [ -e "$YER/$AD" ]; do AD="$AD-2"; done
GECICI="$YER/.$AD"
rm -rf "$GECICI" && mkdir -p "$GECICI"
trap 'rm -rf "$GECICI"' EXIT

# Tek tutarlı anlık görüntü; mağaza çalışırken alınabilir.
sudo -u postgres pg_dump --format=custom --no-owner magaza > "$GECICI/veritabani.dump"
# Dökümün okunabildiğini doğrula (boş ya da bozuk yedek saklanmasın).
pg_restore --list "$GECICI/veritabani.dump" > /dev/null

KLASORLER=()
for k in backend/private backend/static backend/.yerel.json; do [ -e "$KOK/$k" ] && KLASORLER+=("$k"); done
tar -czf "$GECICI/dosyalar.tar.gz" -C "$KOK" "${KLASORLER[@]}"
tar -czf "$GECICI/ayarlar.tar.gz" -C / etc/magaza
git -C "$KOK" rev-parse HEAD > "$GECICI/surum.txt"

mv "$GECICI" "$YER/$AD"
trap - EXIT
echo "Yedek alındı: $YER/$AD ($(du -sh "$YER/$AD" | cut -f1))"

# Eskileri sil: bu türden yalnız son $SAKLA yedek kalır.
ls -1d "$YER/$TUR-"* 2>/dev/null | sort | head -n -"$SAKLA" | xargs -r rm -rf
