# Bildirimler, üyelik ve giriş

Bu ayarların çoğu yönetici panelindeki "Bildirim kanalları" sayfasından yapılır. [README'ye dön](../README.md)

## Telegram botunu bağlamak

1. Telegram'da `@BotFather` ile sohbet aç, `/newbot` yaz, adını ve kullanıcı adını ver.
2. Verdiği jetonu yönetici hesabıyla "Bildirim kanalları" sayfasına yapıştır. Jetonu kimseyle paylaşma, koda yazma.
3. Her kullanıcı kendi "Bildirimler" sayfasından "Telegram'ı bağla" der.

Aynı jetonu aynı anda iki ayrı kurulumda kullanma; Telegram mesajları yalnızca birine verir.

## Gerçek e-posta göndermek

Yönetici "Bildirim kanalları" sayfasından posta sunucusunu girer. O ana kadar postalar <http://localhost:8025> adresindeki sahte kutuya düşer. Kaydederken sunucuya bağlanılıp oturum açılır; olmazsa ayar kaydedilmez.

Kişisel Gmail ile: sunucu `smtp.gmail.com`, port `587`, kullanıcı adı ve gönderen adresi Gmail adresin, şifre ise hesap şifresi değil [uygulama şifresi](https://myaccount.google.com/apppasswords) (2 Adımlı Doğrulama açık olmalı). Kişisel Gmail günde en çok [500 posta](https://support.google.com/mail/answer/22839?hl=tr) gönderir; sınır dolarsa kod da gitmez. Gerçek kullanımda okulun bilgi işleminden bir posta hesabı istemek daha doğrudur.

Gerçek sunucu bağlıyken `.test` ile biten örnek adreslere posta gönderilmez.

## Telefona kurmak

Bilgisayarda `localhost` üzerinden kurulum ve bildirim çalışır. Telefonda ikisi de sitenin HTTPS ile yayında olmasını ister.
Yayına alınca "Bildirim kanalları" sayfasından site adresini de değiştir.

## Microsoft Teams bildirimi

Teams'te bir akış kurmak gerekir; okul bunu kapatmış olabilir, o zaman bilgi işlemden izin istenir.

1. Teams'te komisyonun kanalını aç, kanal adının yanındaki üç noktadan **Workflows (İş Akışları)** seç.
2. "When a Teams webhook request is received" (Teams web kancası isteği alındığında) şablonunu seç, kanala yazacak biçimde kaydet.
3. Verdiği adresi yönetici panelindeki "Bildirim kanalları" sayfasında Microsoft Teams bölümüne yapıştır. Sistem bir deneme iletisi yollar; ulaşamazsa kaydetmez.

"Kişilere" seçeneğinde akış, gelen verideki `alici` alanındaki e-postaya yazacak biçimde kurulmalı. Teams'e giden iletide görevliler için öğrenci adı yazmaz.

## Microsoft hesabıyla giriş

Okulun bilgi işlemi Microsoft Entra'da bir uygulama kaydı açmalı; izin gelene kadar numara ve şifreyle giriş çalışır.

1. Bilgi işlemden isteyeceğin: "Yalnızca bu kuruluşun hesapları" için bir **web** uygulaması kaydı. Yönlendirme adresini panel gösterir (`<site adresi>/api/giris/microsoft/geri`).
2. Sana üç değer verirler: Directory (tenant) ID, Application (client) ID, client secret. Bunları panele kendin yaz, kimseyle paylaşma.
3. Site HTTPS ile yayında olmalı; Microsoft yalnızca `localhost` için `http` kabul eder.

## Girişte e-posta kodu

Gerçek posta sunucusu bağlanınca kendiliğinden açılır: şifre doğruysa hesabın e-postasına 6 haneli kod gider.

- Kod 10 dakika geçerlidir, 5 yanlış denemede geçersiz olur, yalnızca isteyen tarayıcıda çalışır. 15 dakikada en çok 5 kod istenebilir.
- "Bu cihazda 30 gün kod sorma" işaretlenirse o cihaz hatırlanır; şifre değişince unutulur.
- `.test` ile biten örnek hesaplara posta gitmediği için kod sorulmaz. Microsoft ile girişte de sorulmaz.
- Posta sunucusu bozulup kimse giremezse `.env` dosyasına `GIRIS_KODU=kapali` yaz ve `docker compose up -d` çalıştır. Düzelince satırı sil.

## Üyelik

Öğrenci `/kayit` sayfasından numarası ve okul e-postasıyla üye olur, postayla gelen 6 haneli kodu yazınca hesabı açılır. Kabul edilen alan `.env` içinde `KAYIT_EPOSTA_ALANI` (varsayılan `balikesir.edu.tr`, alt alanlar dahil).
Gerçek posta sunucusu yokken kod postası <http://localhost:8025> kutusuna düşer. Görevlilerin hesabını yönetici açar.

