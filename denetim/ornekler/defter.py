"""Uydurma bir staj defteri üretir: python defter.py <sayfa şablonu.pdf> <çıktı.pdf> [--imzasiz 3,7] [--kopya 9] [--vlog adres]"""
import argparse
import datetime
import random
from pathlib import Path

import cv2
import numpy as np
import tara
from PIL import Image, ImageDraw, ImageFont

YAZI = ["/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"]
KONULAR = [
    ("Firma tanıtımı ve ortam kurulumu", "Firmanın yazılım ekibiyle tanıştım ve geliştirme süreci bana anlatıldı. Bilgisayarıma Node.js, Git ve Visual Studio Code kurdum. Projenin deposunu indirip yerelde çalıştırdım. Veritabanı bağlantısı hata verince ortam değişkenlerinin eksik olduğunu gördüm ve örnek dosyadan tamamladım."),
    ("Git dalları ve kod inceleme", "Ekibin kullandığı dal yapısını öğrendim ve ilk birleştirme isteğimi açtım. Kod incelemesinde değişken adlarının anlaşılır olması istendi. Çakışan iki dosyayı elle birleştirdim. Commit iletilerinin neden kısa ve açıklayıcı olması gerektiğini uygulayarak gördüm."),
    ("Veritabanı tasarımı", "Müşteri ve sipariş tablolarının ilişkisini çizdim. Yabancı anahtar kullanmanın silme işlemlerinde nasıl koruma sağladığını denedim. Sık sorgulanan sütunlara indeks ekleyince sorgu süresi iki yüz milisaniyeden on milisaniyeye düştü. Sonuçları tabloya yazıp mentörümle paylaştım."),
    ("REST servisleri", "Sipariş listesini döndüren bir uç nokta yazdım. Geçersiz tarih gelince sunucunun çökmediğini, açıklayıcı bir hata döndürdüğünü test ettim. Sayfalama için sınır ve başlangıç parametreleri ekledim. Postman ile yirmi farklı isteği deneyip kaydettim."),
    ("Kullanıcı arayüzü", "React ile sipariş tablosunu ekrana getirdim. Sütun başlığına basınca sıralama yapan bir bileşen yazdım. Telefonda tablo taştığı için dar ekranda kart görünümüne geçen bir düzen kurdum. Tasarımcının verdiği renkleri ortak bir dosyada topladım."),
    ("Kimlik doğrulama", "Giriş ekranını ve oturum yönetimini inceledim. Şifrelerin düz metin yerine bcrypt ile özetlenerek saklandığını öğrendim. Süresi dolan oturumda kullanıcıyı giriş sayfasına yönlendiren kodu yazdım. Yanlış şifre denemelerine sınır koyan bir kural ekledim."),
    ("Otomatik testler", "Sipariş toplamını hesaplayan fonksiyon için birim testleri yazdım. Sıfır adet ve indirimli ürün durumlarında iki hata buldum ve düzelttim. Testleri her gönderimde çalıştıran bir iş akışı hazırladım. Test kapsamı yüzde kırktan yüzde yetmişe çıktı."),
    ("Hata ayıklama", "Canlı sistemden gelen bir hata kaydını inceledim. Boş adres gelince sayfanın açılmadığını yerelde tekrar ürettim. Sorunu boş değer denetimi ekleyerek çözdüm ve aynı hatayı yakalayan bir test yazdım. Çözümü ekip toplantısında anlattım."),
    ("Docker ile dağıtım", "Uygulama için bir Dockerfile hazırladım. İlk imaj bir gigabayttan büyüktü; çok aşamalı derleme ile iki yüz megabayta indirdim. Veritabanı ve uygulamayı birlikte başlatan compose dosyasını yazdım. Sunucuda sağlık kontrolünün nasıl çalıştığını gözlemledim."),
    ("Raporlama modülü", "Aylık satış raporunu Excel olarak indiren bir ekran geliştirdim. Büyük raporlarda bellek kullanımının arttığını görünce satırları parça parça yazan yönteme geçtim. Tarih aralığı seçimini ekledim. Raporun doğruluğunu muhasebedeki örnek dosyayla karşılaştırdım."),
]
EKLER = ["Öğleden sonra mentörümle yaptıklarımı gözden geçirdik ve ertesi günün planını çıkardık.", "Takıldığım yerde resmî belgeleri okuyup küçük bir deneme projesi hazırladım.", "Günün sonunda değişiklikleri gönderdim ve görev panosunu güncelledim.",
         "Bu konuda derste gördüğümüz yazılım mühendisliği ilkelerinin karşılığını gördüm.", "Yaptığım işi kısa bir belgeyle ekibe aktardım.", "Performansı ölçmek için aynı işlemi yüz kez tekrarlayıp ortalamasını aldım."]


def yazi(boy):
    return ImageFont.truetype(next(y for y in YAZI if Path(y).exists()), boy)


def sar(d, metin, f, en):
    satir, sonuc = "", []
    for w in metin.split():
        if d.textlength(f"{satir} {w}", font=f) > en:
            sonuc.append(satir)
            satir = w
        else:
            satir = f"{satir} {w}".strip()
    return sonuc + [satir]


def uret(sablon: Path, hedef: Path, gun=20, imzasiz=(), kopya=(), vlog=None, bas=datetime.date(2026, 11, 9), tohum=3):
    r, sayfalar, onceki = random.Random(tohum), [], None
    kapak = Image.new("RGB", (1700, 2200), "white")
    d = ImageDraw.Draw(kapak)
    d.text((560, 600), "STAJ DEFTERİ", font=yazi(80), fill="black")
    d.text((400, 1100), "Adı Soyadı: Zeynep Defterli\nÖğrenci No: 202313709907", font=yazi(40), fill="black")
    sayfalar.append(kapak)
    t = bas
    for n in range(1, gun + 1):
        s, img = tara.sayfa(sablon)
        konu, govde = KONULAR[(n - 1) % len(KONULAR)]
        ek = r.sample(EKLER, 4)
        metin = [f"{govde} {ek[0]}", f"{'Önceki hafta başladığım işi genişlettim. ' if n > 10 else ''}{ek[1]} {ek[2]}", f"{n}. günün sonunda {konu.lower()} konusunda kendi başıma ilerleyebilecek duruma geldim. {ek[3]}"]
        if n in kopya and onceki:
            konu, metin = onceki
        onceki = konu, metin
        p = Image.fromarray(cv2.cvtColor(img, cv2.COLOR_BGR2RGB))
        d, f, y = ImageDraw.Draw(p), yazi(33), 190
        for par in metin:
            for st in sar(d, par, f, 1300):
                d.text((200, y), st, font=f, fill="black")
                y += 52
            y += 34
        k = {m: tara.konumlar(s, m)[0] for m in ("Tarih:", "Konu:", "(Kaşe ve İmza)", "(Sayfa No)")}
        d.text((k["Tarih:"][2] + 14, k["Tarih:"][1] - 4), t.strftime("%d.%m.%Y"), font=yazi(30), fill="black")
        d.text((k["Konu:"][2] + 14, k["Konu:"][1] - 4), konu, font=yazi(30), fill="black")
        d.text((k["(Sayfa No)"][0] + 30, k["(Sayfa No)"][1] - 70), str(n), font=yazi(34), fill="black")
        img = cv2.cvtColor(np.array(p), cv2.COLOR_RGB2BGR)
        if n not in imzasiz:
            x, y = k["(Kaşe ve İmza)"][0] - 90, k["(Kaşe ve İmza)"][1] - 135
            tara.bas(img, tara.MAVI, cv2.resize(tara.kase(r, "Örnek Yazılım"), None, fx=.85, fy=.85, interpolation=cv2.INTER_AREA), x + r.randint(0, 50), y)
            tara.bas(img, r.choice([tara.MAVI, tara.SIYAH]), tara.imza(r, r.randint(160, 230), 90), x + r.randint(0, 90), y + 15)
        sayfalar.append(Image.fromarray(cv2.cvtColor(tara.kusur(img, r, "tarama"), cv2.COLOR_BGR2RGB)))
        t += datetime.timedelta(days=3 if t.weekday() == 4 else 1)
    if vlog:
        son = Image.new("RGB", (1700, 2200), "white")
        q = cv2.resize(cv2.QRCodeEncoder.create().encode(vlog), (500, 500), interpolation=cv2.INTER_NEAREST)
        son.paste(Image.fromarray(q), (600, 600))
        ImageDraw.Draw(son).text((400, 1200), f"Staj vlogu: {vlog}", font=yazi(36), fill="black")
        sayfalar.append(son)
    sayfalar[0].save(hedef, save_all=True, append_images=sayfalar[1:], resolution=200, quality=60)


if __name__ == "__main__":
    a = argparse.ArgumentParser()
    a.add_argument("sablon", type=Path)
    a.add_argument("hedef", type=Path)
    a.add_argument("--gun", type=int, default=20)
    a.add_argument("--imzasiz", default="")
    a.add_argument("--kopya", default="")
    a.add_argument("--vlog")
    p = a.parse_args()
    sayilar = lambda s: [int(x) for x in s.split(",") if x]
    uret(p.sablon, p.hedef, p.gun, sayilar(p.imzasiz), sayilar(p.kopya), p.vlog)
