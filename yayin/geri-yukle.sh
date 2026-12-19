#!/usr/bin/env bash
# Bir yedeği geri yükler (T-CL-025). Mağazanın şu anki verisinin üzerine yazar; önce kendisi
# "geri-yukleme-oncesi" yedeği alır, böylece bu işlem de geri alınabilir.
# Kullanım (root): bash /opt/magaza/yayin/geri-yukle.sh /var/backups/magaza/gunluk-2026-12-20-0330
# Yedekleri görmek için: magaza-yedek liste
set -euo pipefail
KOK=/opt/magaza
Y="${1:-}"
[ -n "$Y" ] || { echo "Kullanım: geri-yukle.sh <yedek klasörü>   (yedekler: magaza-yedek liste)" >&2; exit 2; }
case "$Y" in /*) ;; *) Y="/var/backups/magaza/$Y" ;; esac
[ -f "$Y/veritabani.dump" ] && [ -f "$Y/dosyalar.tar.gz" ] || { echo "Geçerli yedek değil: $Y" >&2; exit 1; }
pg_restore --list "$Y/veritabani.dump" > /dev/null

echo "Bu yedek geri yüklenecek: $Y"
echo "Mağazadaki şu anki veriler bu yedekteki hâliyle değişecek."
if [ "${EVET:-}" != "1" ]; then read -r -p "Devam için EVET yazın: " c; [ "$c" = "EVET" ] || exit 1; fi

# Geri dönüş yolu: şu anki hâlin yedeği. Bu yedek alınamazsa geri yükleme yapılmaz.
YER=/var/backups/magaza; umask 077
O="$YER/geri-yukleme-oncesi-$(date +%Y-%m-%d-%H%M%S)"; mkdir -p "$O"
sudo -u postgres pg_dump --format=custom --no-owner magaza > "$O/veritabani.dump"
pg_restore --list "$O/veritabani.dump" > /dev/null
K=(); for k in backend/private backend/static backend/.yerel.json; do [ -e "$KOK/$k" ] && K+=("$k"); done
tar -czf "$O/dosyalar.tar.gz" -C "$KOK" "${K[@]}"
tar -czf "$O/ayarlar.tar.gz" -C / etc/magaza
echo "Şu anki hâl yedeklendi: $O"

systemctl stop magaza-guncelle.timer magaza-vitrin magaza-sunucu magaza-banka
trap 'systemctl start magaza-banka magaza-sunucu magaza-vitrin magaza-guncelle.timer' EXIT

# Önce ayrı bir veritabanına açılır; ancak sorunsuz açılırsa asıl veritabanıyla yer değiştirir.
# Böylece yarıda kalan bir geri yükleme mağazanın verisini silmez.
sudo -u postgres dropdb --if-exists magaza_geri
sudo -u postgres createdb -O magaza magaza_geri
# Dosyayı root açar (yedek klasörü yalnız root'a açık), postgres stdin'den okur.
sudo -u postgres pg_restore --no-owner --role=magaza --exit-on-error -d magaza_geri < "$Y/veritabani.dump"
sudo -u postgres psql -q -c "select pg_terminate_backend(pid) from pg_stat_activity where datname='magaza' and pid<>pg_backend_pid()" > /dev/null
sudo -u postgres dropdb magaza
sudo -u postgres psql -q -c "alter database magaza_geri rename to magaza"

rm -rf "$KOK/backend/private" "$KOK/backend/static"
tar -xzf "$Y/dosyalar.tar.gz" -C "$KOK"
chown -R magaza:magaza "$KOK/backend"
# /etc/magaza (şifreler) yalnız sunucu yeniden kurulduysa gerekir; şu ankiyle çakışmasın diye ayrı açılır.
mkdir -p /root/geri-yuklenen-ayarlar && tar -xzf "$Y/ayarlar.tar.gz" -C /root/geri-yuklenen-ayarlar

# Veritabanı bu sürümün tablolarına getirilir.
sudo -u magaza -H bash -c "cd '$KOK/backend' && npx medusa db:migrate"
echo "Geri yükleme tamam: $Y"
echo "Eski sunucunun şifreleri /root/geri-yuklenen-ayarlar/etc/magaza içinde (yeni sunucuya taşınırken gerekir)."
