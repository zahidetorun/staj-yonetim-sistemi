"""Uydurma imza, kaşe ve tarama kusurları ekleyerek etiketli örnek taramalar üretir.

Önce formlar.ts ile formları üret, LibreOffice ile PDF'e çevir, sonra:
    python tara.py <form klasörü> <çıktı klasörü> [adet]
İmzalar rastgele eğrilerdir; hiçbiri gerçek bir kişiye ait değildir.
"""
import json
import random
import sys
from pathlib import Path

import cv2
import numpy as np
import pypdfium2 as pdfium
from PIL import Image, ImageDraw, ImageFont

DPI = 200
YAZI = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"


def sayfa(pdf: Path, no=0):
    s = pdfium.PdfDocument(pdf)[no]
    img = cv2.cvtColor(np.array(s.render(scale=DPI / 72).to_pil().convert("RGB")), cv2.COLOR_RGB2BGR)
    return s, img


def konumlar(s, metin):
    """Metnin sayfadaki piksel kutuları (PDF'in kendi metninden; OCR kullanılmaz)."""
    tp, o, h = s.get_textpage(), DPI / 72, s.get_height()
    ara, sonuc = tp.search(metin, match_case=True), []
    while (b := ara.get_next()) is not None:
        k = [tp.get_charbox(b[0] + i) for i in range(b[1])]
        x0, y0, x1, y1 = min(c[0] for c in k), min(c[1] for c in k), max(c[2] for c in k), max(c[3] for c in k)
        sonuc.append((int(x0 * o), int((h - y1) * o), int(x1 * o), int((h - y0) * o)))
    return sonuc


def bas(img, katman, alfa, x, y):
    """Mürekkebi kâğıda çarpma yöntemiyle basar."""
    h, w = alfa.shape
    x, y = max(0, x), max(0, y)
    h, w = min(h, img.shape[0] - y), min(w, img.shape[1] - x)
    if h <= 0 or w <= 0:
        return
    b = img[y:y + h, x:x + w].astype(np.float32)
    a = alfa[:h, :w, None]
    img[y:y + h, x:x + w] = (b * (1 - a) + b * np.array(katman, np.float32) / 255 * a).astype(np.uint8)


def imza(r, gen, yuk):
    """Rastgele, kesintisiz bir karalama"""
    n = r.randint(8, 15)
    xs = np.linspace(0.05, 0.95, n) + np.array([r.uniform(-.09, .09) for _ in range(n)])
    ys = np.array([0.5 + (-1) ** i * r.uniform(.1, .43) for i in range(n)])
    p = np.stack([xs * gen, ys * yuk], 1)
    nokta = []
    for i in range(n - 1):  # Catmull-Rom
        p0, p1, p2, p3 = p[max(i - 1, 0)], p[i], p[i + 1], p[min(i + 2, n - 1)]
        for t in np.linspace(0, 1, 14):
            nokta.append(.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t**2 + (3 * p1 - p0 - 3 * p2 + p3) * t**3))
    a = np.zeros((yuk, gen), np.uint8)
    k = r.choice([2, 3, 3, 4])
    for u, v in zip(nokta, nokta[1:]):
        cv2.line(a, tuple(int(c) for c in u), tuple(int(c) for c in v), 255, max(1, k + r.choice([-1, 0, 0, 1])), cv2.LINE_AA)
    return a.astype(np.float32) / 255 * r.uniform(.75, .97)


def kase(r, ad):
    yuvarlak = r.random() < .3
    b = 200 if yuvarlak else r.randint(230, 330)
    h = 200 if yuvarlak else r.randint(90, 125)
    im = Image.new("L", (b, h))
    d = ImageDraw.Draw(im)
    if yuvarlak:
        d.ellipse((4, 4, b - 5, h - 5), outline=255, width=4)
        d.ellipse((22, 22, b - 23, h - 23), outline=255, width=2)
    elif r.random() < .6:
        d.rectangle((3, 3, b - 4, h - 4), outline=255, width=3)
    satir = [ad[:22].upper(), "Deneme Mah. No: 5", "Kurtdereli V.D.", "0123456789"]
    boy = 14 if yuvarlak else r.randint(15, 19)
    f = ImageFont.truetype(YAZI, boy)
    for i, s in enumerate(satir):
        s = s[:15] if yuvarlak else s
        w = d.textlength(s, font=f)
        d.text(((b - w) / 2, h / 2 + (i - 2) * (boy + 4)), s, fill=255, font=f)
    a = np.array(im.rotate(r.uniform(-12, 12), expand=True, resample=Image.BICUBIC)).astype(np.float32) / 255
    leke = cv2.resize(np.random.default_rng(r.randint(0, 1 << 30)).uniform(.55, 1, (12, 24)).astype(np.float32), a.shape[::-1])
    return a * leke * r.uniform(.6, .95)


MAVI, SIYAH, MOR, KIRMIZI = (150, 50, 25), (30, 30, 30), (140, 40, 90), (40, 30, 190)


def el_yazisi(img, metin, x, y, renk, r):
    cv2.putText(img, metin, (x, y), r.choice([cv2.FONT_HERSHEY_SCRIPT_SIMPLEX, cv2.FONT_HERSHEY_SIMPLEX]), r.uniform(.7, .95), renk, 2, cv2.LINE_AA)


def kusur(img, r, tur):
    h, w = img.shape[:2]
    if tur == "foto":  # masa üstünde telefonla çekim
        m = int(w * .06)
        masa = np.full((h + 2 * m, w + 2 * m, 3), r.choice([(60, 80, 110), (90, 90, 90), (50, 60, 60)]), np.uint8)
        kay = lambda: r.uniform(-.6, .6) * m
        k = np.float32([[0, 0], [w, 0], [w, h], [0, h]])
        hedef = np.float32([[m + kay(), m + kay()], [w + m + kay(), m + kay()], [w + m + kay(), h + m + kay()], [m + kay(), h + m + kay()]])
        M = cv2.getPerspectiveTransform(k, hedef)
        cv2.warpPerspective(img, M, (w + 2 * m, h + 2 * m), masa, borderMode=cv2.BORDER_TRANSPARENT)
        img = masa
        g = np.linspace(r.uniform(.62, .85), 1, img.shape[1], dtype=np.float32)[None, :, None] * np.linspace(1, r.uniform(.8, 1), img.shape[0], dtype=np.float32)[:, None, None]
        img = (img * g).astype(np.uint8)
    else:
        M = cv2.getRotationMatrix2D((w / 2, h / 2), r.uniform(-2.2, 2.2), 1)
        img = cv2.warpAffine(img, M, (w, h), borderValue=(250, 250, 250))
    if tur == "bulanik":
        return cv2.GaussianBlur(img, (0, 0), 6)
    img = cv2.GaussianBlur(img, (0, 0), r.uniform(.3, .9))
    g = cv2.randn(np.zeros(img.shape, np.int16), 0, r.uniform(2, 7))
    img = np.clip(img + g, 0, 255).astype(np.uint8)
    if tur == "siyahbeyaz":
        _, t = cv2.threshold(cv2.cvtColor(img, cv2.COLOR_BGR2GRAY), 165, 255, cv2.THRESH_BINARY)
        return cv2.cvtColor(t, cv2.COLOR_GRAY2BGR)
    if tur == "gri":
        img = cv2.cvtColor(cv2.cvtColor(img, cv2.COLOR_BGR2GRAY), cv2.COLOR_GRAY2BGR)
    return cv2.imdecode(cv2.imencode(".jpg", img, [cv2.IMWRITE_JPEG_QUALITY, r.randint(55, 92)])[1], 1)


def imzala(img, s, r, ek2, ad, eksik, yapistir=False):
    """Formun imza yerlerini doldurur. `eksik`: doldurulmayacaklar."""
    if ek2:
        o = konumlar(s, "Öğrenci Ad Soyad İmza")[0], konumlar(s, "Stajyer Öğrenci Adı Soyadı İmza")[0]
        f = konumlar(s, "Firma Kaşe–Yetkili Ad Soyad İmza")[0], konumlar(s, "Firma Kaşe İmza Tarih")[0]
        ogr = [((a[0] + a[2]) // 2 - 110, a[3] + 2, 60) for a in o]
        fir = [((a[0] + a[2]) // 2 - 130, a[3] + 4, 80) for a in f]
    else:
        # "İmza:" iki kez geçer: solda öğrenci, sağda komisyon (boş kalır)
        a = min(konumlar(s, "İmza:"), key=lambda k: k[0])
        ogr = [(a[2] + 10, a[1] - 45, 75)]
        k = konumlar(s, "İmza / Kaşe")[0]
        fir = [(k[0] + 10, k[1] - 45, 105)]
        if "ogrenci_tarih" not in eksik:
            t = min(konumlar(s, "Tarih:"), key=lambda k: k[0])
            el_yazisi(img, r.choice(["12.01.2027", "5/1/27", "03.06.2027"]), t[2] + 8, t[3], r.choice([MAVI, SIYAH]), r)
    for x, y, h in ogr:
        if "ogrenci_imza" not in eksik:
            bas(img, r.choice([MAVI, SIYAH]), imza(r, r.randint(150, 230), h), x + r.randint(-5, 25), y)
    for x, y, h in fir:
        if "firma_kase" not in eksik:
            k = kase(r, ad)
            if ek2:
                k = cv2.resize(k, None, fx=.75, fy=.75, interpolation=cv2.INTER_AREA)
            bas(img, r.choice([MAVI, MAVI, MOR, KIRMIZI, SIYAH]), k, x + r.randint(0, 110), y - r.randint(0, 12))
        if "firma_imza" not in eksik:
            a = imza(r, r.randint(170, 300), h)
            ix = x + r.randint(0, 130)
            if yapistir:  # kesilmiş fotoğraf: arka planı kâğıttan farklı bir dikdörtgen
                img[max(0, y - 4):y + h + 4, ix - 6:ix + a.shape[1] + 6] = r.choice([(222, 226, 228), (232, 226, 218), (205, 208, 210)])
            bas(img, r.choice([MAVI, SIYAH]), a, ix, y)


EKSIKLER = ["ogrenci_imza", "ogrenci_tarih", "firma_imza", "firma_kase"]


def uret(kaynak: Path, hedef: Path, adet: int, tohum=7):
    hedef.mkdir(parents=True, exist_ok=True)
    veri = json.loads((kaynak / "veri.json").read_text())
    r, etiket = random.Random(tohum), []
    for n in range(adet):
        np.random.seed(tohum * 1000 + n)
        cv2.setRNGSeed(tohum * 1000 + n)
        i, ek2 = r.randrange(len(veri)), r.random() < .3
        s, img = sayfa(kaynak / (f"ek2_{i}.pdf" if ek2 else f"kabul{i}.pdf"))
        durum = r.choices(["tam", "eksik", "bulanik", "kesik", "yapistirma"], [45, 40, 5, 5, 5])[0]
        eksik = []
        if durum == "eksik":
            eksik = r.sample([e for e in EKSIKLER if not (ek2 and e == "ogrenci_tarih")], r.choice([1, 1, 2]))
        v = veri[i]
        imzala(img, s, r, ek2, v["veri"]["firma"]["ad"], eksik, durum == "yapistirma")
        if durum == "kesik":
            img = img[:int(img.shape[0] * r.uniform(.55, .68))]
        tarama = "bulanik" if durum == "bulanik" else r.choices(["tarama", "gri", "siyahbeyaz", "foto"], [45, 15, 15, 25])[0]
        ad = f"{n:03d}.jpg"
        cv2.imwrite(str(hedef / ad), kusur(img, r, tarama), [cv2.IMWRITE_JPEG_QUALITY, 90])
        etiket.append({"dosya": ad, "kisi": i, "tur": "EK2" if ek2 else ("EK1A" if v["veri"]["donem"] == "DONEM_ICI" else "EK1"), "durum": durum, "tarama": tarama, "eksik": eksik})
    (hedef / "etiketler.json").write_text(json.dumps({"veri": veri, "ornekler": etiket}, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    uret(Path(sys.argv[1]), Path(sys.argv[2]), int(sys.argv[3]) if len(sys.argv) > 3 else 60)
