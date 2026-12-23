# Staj Yönetim Sistemi (SYS): Faz 1-7

Balıkesir Üniversitesi Bilgisayar Mühendisliği staj başvuru ve takip sistemi.

## Kurulum

1. [Docker Desktop](https://www.docker.com/products/docker-desktop/) kur ve aç.
2. Bu klasörde bir terminal açıp şunu çalıştır:

   ```
   docker compose up --build
   ```

3. İlk kurulum birkaç dakika sürer. Terminalde `Ready` yazınca <http://localhost:3000> adresini aç.

Durdurmak için `Ctrl+C`. Yeniden açmak için `docker compose up`. Veriler silinmez.
`docker compose down -v` bütün hesapları ve belgeleri siler; bilerek sıfırlamıyorsan çalıştırma.

### Yapay zekâ modelini kurmak (Windows)

Model bu bilgisayarda çalışır; öğrenci bilgileri ve belgeler dışarı çıkmaz. İnternet yalnızca indirirken gerekir.

1. [Ollama](https://ollama.com/download)'yı indirip kur.
2. Başlat menüsünden PowerShell'i aç, şunu yaz (yaklaşık 3,4 GB iner):

   ```
   ollama pull qwen3-vl:4b-instruct
   ```

3. Siteyi `docker compose up --build` ile başlat. Yönetici panelindeki "Belge denetimi" sayfasında modelin durumu yazar.

Ekran kartı yoksa bir form bir iki dakika sürebilir. Model kapalıysa başvurular durmaz, belge "elle kontrol gerekli" diye işaretlenir.
Başka model denemek için `.env` dosyasına `GORSEL_MODELI=...` ve `LLM_MODELI=...` yaz. Kapatmak için ikisinin adresini `kapali` yap: `GORSEL_ADRESI=kapali`, `LLM_ADRESI=kapali`.

### Eski sürümden geçmek

1. Eski siteyi `Ctrl+C` ile durdur.
2. Yeni zip'i çıkar, yeni klasörde `docker compose up --build` çalıştır. `.env` dosyan varsa onu da yeni klasöre kopyala.

Klasörün adı `staj-yonetim-sistemi` kaldığı sürece hesaplar, başvurular ve belgeler korunur. `docker compose down -v` çalıştırma; verileri siler.

## Baştan sona deneme

1. Öğrenci (`ogrenci5`) başvurur, imzalı taramayı yükler ve gönderir.
2. Komisyon başvuruda "İncelemeye Al" der, belgeyi görüp onaylar, "Büroya gönder" sayfasından listeyi yollar.
3. Posta <http://localhost:8025> adresine düşer.
4. Staj bürosu SGK girişini işaretler; öğrenci bildirim alır.

## Deneme hesapları

Hepsinin şifresi `SysDeneme2026`. Kişiler, firmalar ve TC numaraları uydurmadır.

| Rol | E-posta |
|---|---|
| Öğrenci, iki başvurusu var | ogrenci@ornek.test |
| Öğrenci, başvurusu yok (Faz 2 için bunu dene) | ogrenci5@ornek.test |
| Öğrenci, başvurusu düzeltmeye dönmüş | ogrenci3@ornek.test |
| Öğrenci, stajı bitmiş, defter teslim edecek | ogrenci7@ornek.test |
| Komisyon | komisyon@ornek.test |
| Danışman | danisman@ornek.test |
| Staj bürosu | buro@ornek.test |
| Yönetici | yonetici@ornek.test |

## Faz 2'yi denemek

1. `ogrenci5@ornek.test` ile gir, Staj-I için "Başvuruya başla" de.
2. Dönem içi stajı ve **en az 10 gün sonrasından bir pazartesiyi** seç. Yaz başvurusu 1 Haziran'dan önce gönderilemez, ama taslağı hazırlanabilir.
3. Altı adımı doldur, dolu formu indir. Ders programı ve transkript yerine herhangi bir PDF yükleyebilirsin. Yazdır, uydurma bir imza ve kaşe ekle, tarayıp ya da fotoğrafını çekip yükle. İmzasız yüklersen sistemin belgeyi geri çevirdiğini görürsün.
4. "Komisyona gönder" de. Denetim modelin hızına göre birkaç dakika sürebilir. Sonra `komisyon@ornek.test` ile girip başvuruyu aç.

Öğrenci EK-1 ya da EK-1A'yı, ücretli stajda ayrıca EK-2'yi yükler. EK-3'ü sistem hazırlar.

## Faz 1'de neler var

- Ana sayfa: staj planlayıcı, 17 adım, formlar
- Öğrenci numarası ya da e-posta ve şifreyle giriş (JWT), 5 rol, her role ayrı panel
- Yönetici: kullanıcılar, staj kuralları, akademik takvim, denetim kuralları, erişim kaydı
- Sonraki fazların tabloları da hazır; ekranları henüz yok

## Faz 2'de neler var

- Başvuru formu: yarım bırakılabilen taslak, canlı staj takvimi, eksik ve hata listesi
- Resmî Word ve Excel formlarının başvuru bilgileriyle doldurulması
- İmzalı taramaların (PDF, PNG, JPG, en çok 10 MB) şifreli saklanması; bilgi değişirse eski tarama geçersiz olur
- Komisyon için başvuru ayrıntısı, belgeler ve geçmiş

## Faz 3'te neler var

- `denetim/`: taranmış formu okuyan Python servisi (FastAPI, Tesseract, OpenCV). İnternete çıkmaz, dosya saklamaz.
- 25 maddelik denetim. Maddeler ve numaraları hocanın "EK-1 Denetim Kuralları" belgesindendir (17.10.2026, sürüm 1); 101 ve sonrası ek kontrollerdir. Dönem içi formda (EK-1A) da aynı maddelere bakılır. Açık eksikte başvuru nedeniyle birlikte öğrenciye döner; kararsız durum komisyona uyarı olur.
- Öğrenci denetimin yanıldığını düşünürse "Belgem doğru, komisyon incelesin" diyebilir.
- Servis çalışmıyorsa başvuru üç denemeden sonra denetimsiz komisyona geçer.

## Faz 4'te neler var

- Komisyon: onay, düzeltme isteme, ret; denetimden geçenleri toplu onay; arama
- "Büroya gönder": seçilen öğrencilerin EK-3 listesi Excel ekiyle staj bürosuna postalanır. Gönderilemezse öğrenciler listede kalır.
- Staj bürosu: gelen listeler, SGK girişi yapılanları işaretleme
- Onaylı kabul formunun taranıp öğrenciye iletilmesi, uygulama içi bildirimler
- Yeni arayüz: yan menü, karşılama afişi, kartlar

Denemelerde postalar gerçek adreslere gitmez; <http://localhost:8025> adresindeki sahte posta kutusunda görünür.

## Faz 5'te neler var

- Tarihi gelen staj kendiliğinden ilerler: SGK tamam, sürüyor, teslim bekleniyor
- Öğrenci defterini tek PDF olarak ve vlog bağlantısını teslim eder
- Sistem defteri okur: günlük sayfası sayısı, imzasız ve tarihsiz sayfalar, birbirinin kopyası sayfalar, vlog karekodu, bir sayfalık özet, puan
- Komisyon sicil fişini tarayıp arşivler; arşivde ada, numaraya, firmaya ve yıla göre arar
- Komisyon stajı kabul eder, defteri geri çevirir ya da stajı reddeder
- Danışman başarılı stajların listesini Excel indirir, OBS'ye girdiklerini işaretler

Dil modeli bağlı değilse özet defterin kendi cümlelerinden seçilir ve puan yalnızca defterin **biçimini** ölçer.
Model bağlıysa özeti ve içerik puanını o verir; metindeki adlar, numaralar ve adresler gönderilmeden önce gizlenir.
Gizleme bilinen adlara dayanır: mentör gibi başka kişilerin adları metinde kalabilir. Bu yüzden bulut yerine yerel model önerilir.
El yazısı defterler okunamaz; sistem bunu söyler, özet ve puan vermez.

Kısmi kabul (örneğin 20 günün 15'i) kaydedilir, ama kalan günler için ayrı başvuru akışı henüz yoktur.

## Faz 6'da neler var

- Ana sayfada ve öğrenci panelinde "Staj asistanı" penceresi; giriş yapmadan da sorulabilir
- Yanıtlar yönergeden, formlardan ve bölümün staj sayfasından derlenmiş bilgi tabanından gelir, kaynağı altında yazar. Sayılar ve tarihler yönetici ayarlarından alınır
- Emin olamadığında uydurmaz: en yakın üç konuyu önerir, hiçbiri değilse soruyu komisyona iletir
- Komisyon yanıtı öğrenciye bildirim olarak gider; istenirse aynı yanıt chatbota öğretilir
- "Başvurum ne durumda?" sorusunu öğrencinin kendi kaydından yanıtlar
- Sorudaki TC ve telefon numaraları ile öğrencinin adı saklanmadan önce gizlenir

### Chatbotun başarısı

Ölçüm dil modeli olmadan, geliştirirken yazılmış sorularla yapıldı; gerçek öğrenci sorularıyla henüz yapılmadı.

| Soru seti | Doğrudan doğru | İlk üç öneride | Komisyona yönlendi | Yanlış |
|---|---|---|---|---|
| Son sınama, 54 soru | 28 | 19 | 3 | 4 |

Eşik bu sete bakılarak bir kez sıkılaştırıldı, bu yüzden sonuç biraz iyimser olabilir. Doğrudan yanıt oranı %52, şartnamedeki %95 hedefinin altında.
Dil modeli ve anlam modeli bunu artırabilir, ama gerçek modellerle henüz ölçülmedi. Ölçüm soruları `src/lib/chatbot/olcum.ts` dosyasında.

## Faz 7'de neler var

- Her bildirim sitede görünür; kişi isterse e-posta, Telegram ve cihaz bildirimi olarak da gelir. Açıp kapatma "Bildirimler" sayfasında
- Gönderilemeyen bildirim 1, 5, 30 ve 120 dakika sonra yeniden denenir. Posta sunucusu çökse de başvuru işlemleri durmaz
- Yaklaşan tarihler hatırlatılır: onay gelmediyse, düzeltme bekliyorsa, SGK girişi yoksa, defter teslimine 7 gün kaldıysa
- Telegram botu staj sorularını da yanıtlar; `/durum` başvurunun durumunu söyler
- Site uygulama gibi kurulabilir. Cihazda yalnızca "İnternet yok" sayfası saklanır, kişisel sayfalar saklanmaz
- Komisyonun ve büronun Telegram ve cihaz bildirimlerine öğrenci adı yazılmaz

### Telegram botunu bağlamak

1. Telegram'da `@BotFather` ile sohbet aç, `/newbot` yaz, adını ve kullanıcı adını ver.
2. Verdiği jetonu yönetici hesabıyla "Bildirim kanalları" sayfasına yapıştır. Jetonu kimseyle paylaşma, koda yazma.
3. Her kullanıcı kendi "Bildirimler" sayfasından "Telegram'ı bağla" der.

Aynı jetonu aynı anda iki ayrı kurulumda kullanma; Telegram mesajları yalnızca birine verir.

### Gerçek e-posta göndermek

Yönetici "Bildirim kanalları" sayfasından posta sunucusunu girer. O ana kadar postalar <http://localhost:8025> adresindeki sahte kutuya düşer.
Gerçek sunucu bağlıyken `.test` ile biten örnek adreslere posta gönderilmez.

### Telefona kurmak

Bilgisayarda `localhost` üzerinden kurulum ve bildirim çalışır. Telefonda ikisi de sitenin HTTPS ile yayında olmasını ister.
Yayına alınca "Bildirim kanalları" sayfasından site adresini de değiştir.

### Microsoft Teams bildirimi

Teams'te bir akış kurmak gerekir; okul bunu kapatmış olabilir, o zaman bilgi işlemden izin istenir.

1. Teams'te komisyonun kanalını aç, kanal adının yanındaki üç noktadan **Workflows (İş Akışları)** seç.
2. "When a Teams webhook request is received" (Teams web kancası isteği alındığında) şablonunu seç, kanala yazacak biçimde kaydet.
3. Verdiği adresi yönetici panelindeki "Bildirim kanalları" sayfasında Microsoft Teams bölümüne yapıştır. Sistem bir deneme iletisi yollar; ulaşamazsa kaydetmez.

"Kişilere" seçeneğinde akış, gelen verideki `alici` alanındaki e-postaya yazacak biçimde kurulmalı. Teams'e giden iletide görevliler için öğrenci adı yazmaz.

### Microsoft hesabıyla giriş

Okulun bilgi işlemi Microsoft Entra'da bir uygulama kaydı açmalı; izin gelene kadar numara ve şifreyle giriş çalışır.

1. Bilgi işlemden isteyeceğin: "Yalnızca bu kuruluşun hesapları" için bir **web** uygulaması kaydı. Yönlendirme adresini panel gösterir (`<site adresi>/api/giris/microsoft/geri`).
2. Sana üç değer verirler: Directory (tenant) ID, Application (client) ID, client secret. Bunları panele kendin yaz, kimseyle paylaşma.
3. Site HTTPS ile yayında olmalı; Microsoft yalnızca `localhost` için `http` kabul eder.

## Üyelik

Öğrenci `/kayit` sayfasından numarası ve okul e-postasıyla üye olur, postadaki bağlantıyı açınca hesabı etkinleşir. Kabul edilen alan `.env` içinde `KAYIT_EPOSTA_ALANI` (varsayılan `balikesir.edu.tr`, alt alanlar dahil).
Denemede doğrulama postası <http://localhost:8025> kutusuna düşer. Görevlilerin hesabını yönetici açar.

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

## Belge denetiminin sınırları

Eşikler yalnızca **bilgisayarda üretilmiş** imza, kaşe ve taramalarla ayarlandı. Gerçek taramalarla ölçülmeden başarım oranı verilmemeli.
Ölçümü tekrarlamak için (LibreOffice gerekir):

```
npx tsx denetim/ornekler/formlar.ts ornek-formlar
cd ornek-formlar && soffice --headless --convert-to pdf *.docx && cd ..
python denetim/ornekler/tara.py ornek-formlar ornek-taramalar 120
python denetim/ornekler/olc.py ornek-taramalar
```

Faz 5'i denemek için uydurma bir defter üretmek (Docker gerekmez, Python paketleri gerekir):

```
soffice --headless --convert-to pdf public/belgeler/staj-defteri-sayfasi.docx
python denetim/ornekler/defter.py staj-defteri-sayfasi.pdf ornek-defter.pdf --imzasiz 5,12 --kopya 16 --vlog https://ornek.test/vlog
```

Servis imzanın **kime ait olduğunu** ya da ıslak olup olmadığını kanıtlayamaz; yalnızca yerinde imza ve kaşe olup olmadığına bakar.

## Dil modelinin kullanıldığı yerler

- **Form ön kontrolü:** öğrenci imzası, yetkili imzası ve kaşe için var, yok ya da emin değilim der. Tek başına başvuru reddetmez.
- **Soru cevap:** önce komisyonun onayladığı benzer soruya, sonra hazır yanıtlara bakılır. Yetmezse model yalnızca bölümün belgelerinden yanıtlar; yanıt "yapay zekâ" diye işaretlenir ve komisyona kontrole düşer.
- **Defter özeti ve firma alanı:** komisyona yardımcı bilgi; kişisel bilgiler metinden önce gizlenir.

Farklı cümlelerle sorulan soruları daha iyi bulmak için isteğe bağlı bir anlam modeli eklenebilir: `ollama pull bge-m3`, `.env` içine `GOMME_MODELI=bge-m3`.
Komut metinleri yönetici panelindeki "Belge denetimi" sayfasından değişir.

## Klasörler

| Yer | İçerik |
|---|---|
| `prisma/schema.prisma` | Veritabanı tabloları |
| `prisma/veriler.ts` | Başlangıç kuralları, takvim, denetim kuralları (kaynaklarıyla) |
| `src/lib/isgunu.ts` | İşgünü ve başvuru tarihi hesabı |
| `src/lib/oturum.ts`, `src/proxy.ts` | Oturum ve rol yetkisi |
| `src/lib/sifreleme.ts` | TC, IBAN ve dosya şifreleme (AES-256-GCM) |
| `src/lib/basvuru.ts` | Eksik alan, tarih ve belge kuralları |
| `src/lib/belge/`, `sablonlar/` | Formların doldurulması ve resmî şablonlar. Form revizyonu değişirse dosyayı burada ve `public/belgeler/` içinde yenile, `npm test` çalıştır |
| `src/app/` | Sayfalar |

## Docker'sız geliştirme

Node.js 22 ve PostgreSQL 16 gerekir. `.env.example` dosyasını `.env` adıyla kopyalayıp doldur, sonra:

```
npm install
npx prisma generate
npm run db:uygula
npm run db:ornek
npm run dev
```

Belge denetimi için ayrı bir terminalde (Python 3.12+ ve Türkçe dil paketiyle Tesseract gerekir):

```
cd denetim
pip install -r requirements.txt
SERVIS_ANAHTARI=yalnizca-deneme-icin-anahtar uvicorn denetim.uygulama:uygulama --port 8000
```

Testler: `npm test`

## Veritabanını değiştirmek

`schema.prisma` dosyasını değiştirdikten sonra `npx prisma migrate dev --name degisiklik_adi` yeni göç dosyasını üretir.
Uygulanmış bir göç dosyasını düzenleme; yenisini ekle.

## Gerçek kullanıma geçerken

- `ORNEK_VERI=0` ve `ILK_YONETICI_EPOSTA=adres` ile boş bir veritabanında başlat. İlk yöneticinin geçici şifresi terminalde bir kez görünür.
- `SERVIS_ANAHTARI` için en az 24 karakterlik rastgele bir değer ver.
- Siteyi HTTPS arkasına al ve `CEREZ_GUVENLI=1` yap. Ters vekil sunucu `X-Forwarded-For` başlığını kendisi yazmalı.
- `anahtarlar` birimini yedekle. Kaybolursa şifreli TC numaraları geri açılamaz. Yedeği veritabanı yedeğinden ayrı yerde tut.
- `SMTP_ADRESI` ve `POSTA_GONDEREN` değerlerini ya da yönetici panelindeki "Bildirim kanalları" sayfasını üniversitenin posta sunucusuna göre ayarla, `docker-compose.yml` içindeki `posta` servisini kaldır.
- Ancak bundan sonra staj bürosunun adresini yönetici panelinden gerçek adresle değiştir. Listede TC kimlik numaraları gider.

## Bilinen not

`npm audit`, Prisma'nın komut satırı aracındaki `effect` paketi için uyarı verir. Bu araç yalnızca geliştirmede çalışır, site onu kullanmaz. Önerilen `--force` düzeltmesi Prisma'yı eski sürüme düşürür; uygulama.
