# Staj Yönetim Sistemi

Balıkesir Üniversitesi Bilgisayar Mühendisliği için zorunlu staj başvuru ve takip sistemi. Öğrencinin başvurusundan staj defterinin değerlendirilmesine kadar bütün süreci tek yerde toplar.

![Ana sayfa](docs/ekranlar/ana-sayfa.png)

## Neler yapar

- **Tarihi hesaplar:** resmî tatilleri ve arifeleri çıkarır, 20 işgününü takvime yerleştirir, stajın biteceği günü gösterir.
- **Formları doldurur:** EK-1, EK-1A, EK-2 ve EK-3 başvuru bilgileriyle hazır iner.
- **Belgeyi denetler:** imzalı taramayı okur ve komisyonun 25 maddelik kural listesine göre kontrol eder. Kesin eksiği öğrenciye bildirir, emin olamadığını komisyona bırakır.
- **Yapay zekâyı yerelde çalıştırır:** imza ve kaşe kontrolü, defter özeti ve soru yanıtlama için kullanılan model aynı bilgisayardadır. Belgeler yapay zekâ için başka bir sunucuya gönderilmez.
- **Soruları yanıtlar:** staj asistanı bölümün belgelerinden yanıt verir, bilemediğini komisyona iletir.
- **E-postaya kod yollar:** üyelikte ve gerçek posta sunucusu bağlıyken girişte 6 haneli kod sorar.
- **Haber verir:** site içi bildirim, e-posta, Telegram, Microsoft Teams ve cihaz bildirimi.

## Kim ne yapar

| Rol | Yapabildikleri |
|---|---|
| Öğrenci | Stajını planlar, altı adımda başvurur, belgelerini yükler, başvurusunu izler. İnceleme başlamadan başvurusunu geri çekebilir, onaydan sonra iptal ya da tarih değişikliği isteyebilir. Defterini ve vlog bağlantısını teslim eder. |
| Staj komisyonu | Başvuruyu incelemeye alır, onaylar, düzeltme ister ya da reddeder. Onaylananları büroya gönderir, defteri ve sicil fişini değerlendirir, soruları yanıtlar. |
| Staj bürosu | Gelen listeleri görür, SGK girişi yapılanları işaretler. |
| Danışman | Öğrencilerinin başarılı stajlarını Excel olarak indirir, OBS'ye işlediklerini işaretler. |
| Yönetici | Kullanıcıları, staj kurallarını, takvimi, denetim maddelerini, hazır soruları ve bildirim kanallarını yönetir, erişim kaydını görür. |

| Öğrenci paneli | Komisyon paneli |
|---|---|
| ![Öğrenci paneli](docs/ekranlar/ogrenci.png) | ![Komisyon paneli](docs/ekranlar/komisyon.png) |

![Yönetici panelinde belge denetimi maddeleri](docs/ekranlar/yonetim.png)

Ekranlardaki kişiler, firmalar ve numaralar uydurmadır.

## Bir başvurunun yolu

```mermaid
flowchart LR
  A[Taslak] --> B[Belge denetimi]
  B -->|eksik var| D[Düzeltme]
  B --> C[Komisyon incelemesi]
  D --> B
  C -->|düzeltme istenir| D
  C --> E[Onay]
  E --> F[Büro ve SGK girişi]
  F --> G[Staj]
  G --> H[Defter teslimi]
  H --> I[Değerlendirme]
  I --> J[Kabul ve OBS]
```

Komisyon başvuruyu ya da stajı reddedebilir.

## Kurulum

[Docker Desktop](https://www.docker.com/products/docker-desktop/) ve [Git](https://git-scm.com/downloads) kurulu ve Docker açık olmalı. PowerShell'de:

```
git clone https://github.com/zahidetorun/staj-yonetim-sistemi.git
cd staj-yonetim-sistemi
docker compose up --build
```

İlk kurulum birkaç dakika sürer. Ekranda `Ready` yazınca:

- Site: <http://localhost:3000>
- Deneme posta kutusu: <http://localhost:8025>. Sistem ilk kurulumda gerçek adreslere posta göndermez, hepsi buraya düşer.

Durdurmak için `Ctrl+C`, yeniden açmak için `docker compose up`. Veriler silinmez.
**`docker compose down -v` bütün hesapları ve belgeleri siler**; bilerek sıfırlamıyorsan çalıştırma.

### Yapay zekâ modeli (isteğe bağlı)

[Ollama](https://ollama.com/download)'yı kur, sonra PowerShell'de modeli indir (yaklaşık 3,4 GB):

```
ollama pull qwen3-vl:4b-instruct
```

Modelin durumu yönetici panelindeki "Belge denetimi" sayfasında yazar. Ekran kartı yoksa bir form birkaç dakika sürebilir. Model yokken de başvurular durmaz; belge "elle kontrol gerekli" diye işaretlenir.

Kapatmak için proje klasöründeki `.env` dosyasına `GORSEL_ADRESI=kapali` ve `LLM_ADRESI=kapali` yaz. Başka model denemek için `GORSEL_MODELI` ve `LLM_MODELI` değerlerini değiştir.

### Staj asistanı için Gemini (isteğe bağlı)

[Google AI Studio](https://aistudio.google.com/apikey)'dan anahtar al, proje klasöründeki `.env` dosyasına `GEMINI_ANAHTARI=...` satırını ekle ve `docker compose up -d` çalıştır. Anahtarı GitHub'a yükleme; `.env` zaten yüklenmez.

Yalnızca asistana yazılan ve hazır yanıtın yetmediği sorular Google'a gider. Defterler ve belgeler gitmez. Ayrıntılar: [belge denetimi ve yapay zekâ](docs/belge-denetimi.md).

## Denemek

İlk açılışta örnek hesaplar eklenir. Hepsinin şifresi `SysDeneme2026`.

| Rol | E-posta |
|---|---|
| Öğrenci, başvurusu yok | ogrenci5@ornek.test |
| Öğrenci, iki başvurusu var | ogrenci@ornek.test |
| Öğrenci, başvurusu düzeltmeye dönmüş | ogrenci3@ornek.test |
| Öğrenci, defter teslim edecek | ogrenci7@ornek.test |
| Staj komisyonu | komisyon@ornek.test |
| Komisyon başkanı | baskan@ornek.test |
| Danışman | danisman@ornek.test |
| Staj bürosu | buro@ornek.test |
| Yönetici | yonetici@ornek.test |

Komisyon başkanı, üyelerin yaptıklarına ek olarak staj kurallarını değiştirir ve süre esnetmelerini görür. Var olan kurulumda örnek başkan hesabı eklenmez; yönetici Kullanıcılar sayfasında bir komisyon üyesine "Başkan yap" der.

1. `ogrenci5` ile gir, Staj-I için "Başvuruya başla" de. Dönem içi stajı ve en az 10 gün sonrasından bir pazartesiyi seç. Yaz başvurusu 1 Haziran'dan önce gönderilemez.
2. Adımları doldur, formu indir, imza ve kaşe ekleyip tara ya da fotoğrafını çek, yükle ve gönder.
3. `komisyon` ile gir, "İncelemeye Al" de, belgeyi görüp onayla, "Büroya gönder" sayfasından listeyi yolla. Posta deneme kutusuna düşer.
4. `buro` ile girip SGK girişini işaretle. Öğrenciye bildirim gider.

**Bu hesapların şifresi herkese açıktır.** İnternete açılan kurulumda `ORNEK_VERI=0` ile boş bir veritabanından başla; ayrıntısı [yayın belgesinde](docs/yayin-ve-bakim.md).

## Nasıl kurulu

| Parça | Teknoloji | Görevi |
|---|---|---|
| `site` | Next.js 16, React 19, TypeScript, Tailwind CSS 4 | Sayfalar, iş kuralları, bildirimler |
| `veritabani` | PostgreSQL 16, pgvector, Prisma 7 | Bütün kayıtlar ve şifreli belgeler |
| `denetim` | Python, FastAPI, Tesseract, OpenCV | Taranmış formu ve defteri okuma |
| `posta` | Mailpit | Deneme posta kutusu |
| `yedek` | `pg_dump` | Günlük veritabanı yedeği, 14 gün saklanır |
| Ollama (Docker dışında) | `qwen3-vl:4b-instruct` | Görsel kontrol, özet ve soru yanıtlama |

TC kimlik numaraları, IBAN'lar ve yüklenen belgeler AES-256-GCM ile şifreli saklanır. Şifreleme anahtarları ilk açılışta üretilir ve veritabanından ayrı tutulur; ikisini de yedeklemek gerekir.

| Klasör | İçerik |
|---|---|
| `src/app/` | Sayfalar ve API adresleri |
| `src/components/` | Ortak arayüz parçaları |
| `src/lib/` | İş kuralları: işgünü hesabı, başvuru, denetim, oturum, şifreleme |
| `src/lib/belge/`, `sablonlar/` | Formların doldurulması ve resmî şablonlar |
| `prisma/` | Tablolar, göç dosyaları, başlangıç kuralları ve takvim |
| `denetim/` | Belge okuma servisi |
| `public/belgeler/` | Öğrencinin indirdiği boş formlar |

Bir formun revizyonu değişirse dosyayı hem `sablonlar/` hem `public/belgeler/` içinde yenile ve testleri çalıştır.

## Geliştirme

Node.js 22 ve [pgvector](https://github.com/pgvector/pgvector) eklentili PostgreSQL 16 gerekir. `.env.example` dosyasını `.env` adıyla kopyala, içindeki üç anahtarı üret, sonra:

```
npm install
npx prisma generate
npm run db:uygula
npm run db:ornek
npm run dev
```

Belge okuma servisi ayrı bir terminalde çalışır. Python 3.12 ya da üstü ve Türkçe dil paketiyle Tesseract gerekir. PowerShell'de:

```
cd denetim
pip install -r requirements.txt
$env:SERVIS_ANAHTARI="yalnizca-deneme-icin-anahtar"
uvicorn denetim.uygulama:uygulama --port 8000
```

Testler `npm test`, tip denetimi `npm run tip` ile çalışır.

## Bilinen sınırlar

- Belge denetimi yalnızca bilgisayarda üretilmiş örnek taramalarla ayarlandı; gerçek taramalarla başarısı ölçülmedi.
- Denetim yerinde imza ve kaşe olup olmadığına bakar; imzanın kime ait olduğunu kanıtlayamaz.
- El yazısı staj defterleri okunamaz.
- Kısmi kabul (örneğin 20 günün 15'i) kaydedilir, ama kalan günler için ayrı başvuru akışı yoktur.
- Microsoft ile giriş, okulun bilgi işleminin açacağı uygulama kaydını bekler. O zamana kadar numara ya da e-posta, şifre ve e-postaya gelen kodla girilir.

## Ayrıntılı belgeler

- [Yayın, yedek ve bakım](docs/yayin-ve-bakim.md)
- [Bildirimler, üyelik ve giriş](docs/bildirim-ve-giris.md)
- [Belge denetimi ve yapay zekâ](docs/belge-denetimi.md)
