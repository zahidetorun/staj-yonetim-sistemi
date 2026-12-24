# Azure'da yayına alma

Site tek bir Ubuntu sunucusunda, bilgisayardaki Docker kurulumuyla aynı biçimde çalışır. HTTPS sertifikasını Caddy kendisi alır ve yeniler. Alan adı satın almak gerekmez; adres `staj-yonetim-xxxxx.<bölge>.cloudapp.azure.com` olur.

## Önce karar: deneme mi, gerçek kullanım mı

- **deneme:** Uydurma hesaplarla açılır. README'deki deneme şifresi canlıda geçmez, yerine rastgele bir şifre üretilir. Gerçek öğrenci bilgisi girilmemeli.
- **gercek:** Boş veritabanıyla açılır, yalnızca ilk yöneticinin hesabı vardır. TC kimlik numaraları ve belgeler şifreli olarak yurt dışındaki bir Azure sunucusunda durur; şifrenin anahtarı da aynı sunucudadır. Bu yüzden önce okulun yazılı onayı alınmalı.

## Ücret

Sürekli açık kalırsa ayda yaklaşık 37-44 dolar, vergi hariç (24 Aralık 2026 liste fiyatı; bölgeye göre değişir): 4 GB bellekli `Standard_B2als_v2` sunucu 28-36, 64 GB disk 4,80, sabit IP 3,65 dolar. Öğrenci hesabının 100 dolarlık kredisi yaklaşık iki üç ay yeter.

## Kurulum

1. <https://shell.azure.com> adresini aç, Azure hesabınla gir, **Bash** seç. Bilgisayara bir şey kurmak gerekmez.
2. Şunu yapıştır:

   ```
   curl -fsSL https://raw.githubusercontent.com/zahidetorun/staj-yonetim-sistemi/main/canli/azure-kur.sh -o kur.sh && bash kur.sh
   ```

3. Sorulara yanıt ver. Betik hesabının izin verdiği bölgeyi bulur, adresi gösterir ve sunucuyu açmadan önce onay ister.
4. Yaklaşık 10 dakika sonra verdiği adresi aç.

## Şifreyi öğrenmek

Aşağıdaki komutların hepsi Cloud Shell'de çalışır. Sunucuya dışarıdan SSH kapalıdır.

Deneme hesaplarının şifresi:

```
az vm run-command invoke -g staj-yonetim -n staj-sunucu --command-id RunShellScript --query "value[0].message" -o tsv --scripts "grep ORNEK_SIFRE /opt/staj-yonetim-sistemi/.env"
```

Gerçek kullanımda ilk yöneticinin geçici şifresi (ilk girişte değiştirilir):

```
az vm run-command invoke -g staj-yonetim -n staj-sunucu --command-id RunShellScript --query "value[0].message" -o tsv --scripts "docker logs staj-yonetim-sistemi-site-1 2>&1 | grep 'Geçici şifre'"
```

## Yeni sürümü yayına almak

```
az vm run-command invoke -g staj-yonetim -n staj-sunucu --command-id RunShellScript --query "value[0].message" -o tsv --scripts "cd /opt/staj-yonetim-sistemi && git pull && bash canli/sunucu-kur.sh"
```

## Durdurmak ve silmek

Sunucu kapalıyken işlemci ücreti durur, disk ve IP adresi ücreti sürer:

```
az vm deallocate -g staj-yonetim -n staj-sunucu
az vm start -g staj-yonetim -n staj-sunucu
```

Her şeyi, hesaplar ve belgeler dahil, geri dönüşsüz silmek:

```
az group delete -n staj-yonetim
```

## Bilinmesi gerekenler

- **Yapay zekâ kapalıdır.** Sunucuda ekran kartı yoktur; belgeler "elle kontrol gerekli" diye işaretlenir.
- **Gerçek posta gitmez.** Posta sunucusu yönetici panelindeki "Bildirim kanalları" sayfasından girilene kadar postalar sunucunun içinde kalır. O zamana kadar öğrenci `/kayit` sayfasından üye olamaz, çünkü doğrulama postası ulaşmaz.
- **Yedekler aynı sunucudadır.** Gerçek kullanımda yedekleri ve anahtarları ayrı bir yere de almak gerekir ([Yayın, yedek ve bakım](../docs/yayin-ve-bakim.md)).
- **Öğrenci hesabının kredisi bitince** Azure aboneliği kapatır, site de kapanır.
