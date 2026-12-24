# Yayın, yedek ve bakım

[README'ye dön](../README.md)

Azure'da yayına almak için hazır kurulum: [Azure'da yayına alma](../canli/AZURE.md)

## Gerçek kullanıma geçerken

- `ORNEK_VERI=0` ve `ILK_YONETICI_EPOSTA=adres` ile boş bir veritabanında başlat. İlk yöneticinin geçici şifresi terminalde bir kez görünür.
- `SERVIS_ANAHTARI` için en az 24 karakterlik rastgele bir değer ver.
- Siteyi HTTPS arkasına al ve `CEREZ_GUVENLI=1` yap. Ters vekil sunucu `X-Forwarded-For` başlığını kendisi yazmalı.
- `anahtarlar` birimini yedekle. Kaybolursa şifreli TC numaraları geri açılamaz. Yedeği veritabanı yedeğinden ayrı yerde tut.
- `SMTP_ADRESI` ve `POSTA_GONDEREN` değerlerini ya da yönetici panelindeki "Bildirim kanalları" sayfasını üniversitenin posta sunucusuna göre ayarla, `docker-compose.yml` içindeki `posta` servisini kaldır.
- Ancak bundan sonra staj bürosunun adresini yönetici panelinden gerçek adresle değiştir. Listede TC kimlik numaraları gider.

## Yedek

`yedek` servisi her gün veritabanının tamamını (belgeler dahil) proje klasöründeki `yedekler/` içine alır, 14 günden eskileri siler. Klasör depoya girmez; içinde öğrenci bilgileri olduğu için paylaşma.

Yedek ancak `anahtarlar` birimiyle birlikte işe yarar: TC'ler ve belgeler şifrelidir. Anahtarları bir kez, ayrı bir yere yedekle:

```
docker compose cp site:/veri ./anahtar-yedegi
```

Elle yedek almak:

```
docker compose exec yedek bash /yedek.sh bir-kez
```

Geri yüklemek (dosya adını değiştir; şimdiki verilerin yerine geçer):

```
docker compose stop site
docker compose exec yedek pg_restore -h veritabani -U sys -d sys --clean --if-exists --no-owner /yedekler/sys-20270101-030000.dump
docker compose start site
```

## Yeni sürüme geçmek

Proje klasöründe siteyi `Ctrl+C` ile durdur, sonra:

```
git pull
docker compose up --build
```

Veritabanı değişiklikleri açılışta kendiliğinden uygulanır. Hesaplar, başvurular ve belgeler korunur.
Klasörü taşırsan adını `staj-yonetim-sistemi` olarak bırak ve `.env` dosyan varsa onu da taşı; Docker verileri klasörün adına göre bulur.

## Veritabanını değiştirmek

`schema.prisma` dosyasını değiştirdikten sonra `npx prisma migrate dev --name degisiklik_adi` yeni göç dosyasını üretir.
Uygulanmış bir göç dosyasını düzenleme; yenisini ekle.

## Bilinen not

`npm audit`, Prisma'nın komut satırı aracındaki `effect` paketi için uyarı verir. Bu araç yalnızca geliştirmede çalışır, site onu kullanmaz. Önerilen `--force` düzeltmesi Prisma'yı eski sürüme düşürür; uygulama.
