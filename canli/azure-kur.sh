#!/usr/bin/env bash
# Azure Cloud Shell'de (Bash) çalışır: sunucuyu açar ve siteyi kurdurur.
# Yeniden çalıştırılırsa var olan sunucuya dokunmaz.
set -euo pipefail
GRUP="${GRUP:-staj-yonetim}" SUNUCU="${SUNUCU:-staj-sunucu}" BOY="${BOY:-Standard_B2als_v2}" DAL="${DAL:-main}"
DEPO="https://github.com/zahidetorun/staj-yonetim-sistemi"
ABONELIK="$(az account show --query id -o tsv)"
AD="${AD:-staj-yonetim-$(printf %s "$ABONELIK" | md5sum | cut -c1-5)}"

if az vm show -g "$GRUP" -n "$SUNUCU" >/dev/null 2>&1; then
  echo "Sunucu zaten var: https://$(az vm show -d -g "$GRUP" -n "$SUNUCU" --query fqdns -o tsv)"
  exit 0
fi

echo "Hesap: $(az account show --query name -o tsv)"
read -rp "Site deneme için mi (uydurma hesaplarla), gerçek kullanım için mi? [deneme/gercek]: " MOD
case "$MOD" in
  deneme) YONETICI="" ;;
  gercek)
    read -rp "İlk yöneticinin e-posta adresi: " YONETICI
    [[ "$YONETICI" =~ ^[A-Za-z0-9._+-]+@[A-Za-z0-9.-]+$ ]] || { echo "E-posta adresi geçersiz." >&2; exit 1; } ;;
  *) echo "deneme ya da gercek yazmalısın." >&2; exit 1 ;;
esac

echo "Azure hizmetleri açılıyor..."
for h in Microsoft.Compute Microsoft.Network Microsoft.Storage; do az provider register -n "$h" --wait; done

# Öğrenci hesapları yalnızca birkaç bölgeye izin verir; izin verilenler ilkeden okunur.
mapfile -t BOLGELER < <(az policy assignment list --query "[].parameters.listOfAllowedLocations.value[]" -o tsv 2>/dev/null | sort -u)
[ -n "${BOLGE:-}" ] && BOLGELER=("$BOLGE")
[ "${#BOLGELER[@]}" -gt 0 ] || BOLGELER=(swedencentral northeurope italynorth polandcentral germanywestcentral westeurope)

UYGUN=""
for b in "${BOLGELER[@]}"; do
  echo "Bölge deneniyor: $b"
  if [ -n "$(az vm list-skus -l "$b" --size "$BOY" --query "[?name=='$BOY' && length(restrictions)==\`0\`].name" -o tsv 2>/dev/null)" ]; then UYGUN="$b"; break; fi
done
[ -n "$UYGUN" ] || { echo "$BOY bu bölgelerde açılamıyor: ${BOLGELER[*]}. Bu çıktıyı bana gönder." >&2; exit 1; }

ALAN="$AD.$UYGUN.cloudapp.azure.com"
echo "Kurulacak: $BOY, $UYGUN, https://$ALAN"
read -rp "Sunucu açık kaldıkça ücret işler. Devam? [e/h]: " ONAY
[ "$ONAY" = e ] || { echo "Vazgeçildi, sunucu açılmadı."; exit 0; }

ILK="$(mktemp)"
cat > "$ILK" <<ILKACILIS
#!/bin/bash
set -e
git clone --branch "$DAL" "$DEPO" /opt/staj-yonetim-sistemi
bash /opt/staj-yonetim-sistemi/canli/sunucu-kur.sh "$ALAN" "$MOD" "$YONETICI"
ILKACILIS

az group create -n "$GRUP" -l "$UYGUN" -o none
# SSH dışarıya kapalıdır; sunucuya "az vm run-command" ile ulaşılır.
az vm create -g "$GRUP" -n "$SUNUCU" -l "$UYGUN" --image Ubuntu2404 --size "$BOY" \
  --os-disk-size-gb 64 --storage-sku StandardSSD_LRS \
  --admin-username yonetici --generate-ssh-keys --nsg-rule NONE \
  --public-ip-sku Standard --public-ip-address-dns-name "$AD" --custom-data "$ILK" -o none
rm -f "$ILK"
az vm open-port -g "$GRUP" -n "$SUNUCU" --port 80,443 --priority 900 -o none

echo "Sunucu açıldı. Site yaklaşık 10 dakika içinde hazır olur: https://$ALAN"
