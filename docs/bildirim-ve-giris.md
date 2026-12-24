# Bildirimler, üyelik ve giriş

Bu ayarların çoğu yönetici panelindeki "Bildirim kanalları" sayfasından yapılır. [README'ye dön](../README.md)

## Telegram botunu bağlamak

1. Telegram'da `@BotFather` ile sohbet aç, `/newbot` yaz, adını ve kullanıcı adını ver.
2. Verdiği jetonu yönetici hesabıyla "Bildirim kanalları" sayfasına yapıştır. Jetonu kimseyle paylaşma, koda yazma.
3. Her kullanıcı kendi "Bildirimler" sayfasından "Telegram'ı bağla" der.

Aynı jetonu aynı anda iki ayrı kurulumda kullanma; Telegram mesajları yalnızca birine verir.

## Gerçek e-posta göndermek

Yönetici "Bildirim kanalları" sayfasından posta sunucusunu girer. O ana kadar postalar <http://localhost:8025> adresindeki sahte kutuya düşer.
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

## Üyelik

Öğrenci `/kayit` sayfasından numarası ve okul e-postasıyla üye olur, postadaki bağlantıyı açınca hesabı etkinleşir. Kabul edilen alan `.env` içinde `KAYIT_EPOSTA_ALANI` (varsayılan `balikesir.edu.tr`, alt alanlar dahil).
Denemede doğrulama postası <http://localhost:8025> kutusuna düşer. Görevlilerin hesabını yönetici açar.

