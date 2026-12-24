#!/usr/bin/env bash
# Günlük veritabanı yedeği. İlk yedek açılışta, sonrakiler 24 saatte bir alınır.
# Geri yükleme docs/yayin-ve-bakim.md dosyasında anlatılır. Yedekte öğrenci bilgileri vardır; paylaşma.
set -u
: "${YEDEK_KLASORU:=/yedekler}" "${YEDEK_GUNU:=14}" "${PGHOST:=veritabani}" "${PGUSER:=sys}" "${PGDATABASE:=sys}"
export PGHOST PGUSER PGDATABASE
umask 077

yedekle() {
  local ad="$YEDEK_KLASORU/sys-$(date +%Y%m%d-%H%M%S).dump"
  # Yarım kalan dosya yedek sanılmasın: önce geçici ada yazılır, okunabildiği görülünce adı değişir.
  if pg_dump --format=custom --file="$ad.yarim" && pg_restore --list "$ad.yarim" >/dev/null && mv "$ad.yarim" "$ad"; then
    echo "Yedek alındı: $ad"
    find "$YEDEK_KLASORU" -maxdepth 1 -name 'sys-*.dump' -mtime "+$YEDEK_GUNU" -delete
  else
    rm -f "$ad.yarim"
    echo "Yedek alınamadı." >&2
    return 1
  fi
}

[ "${1:-}" = "bir-kez" ] && { yedekle; exit; }
while true; do
  if yedekle; then sleep 86400; else sleep 900; fi
done
