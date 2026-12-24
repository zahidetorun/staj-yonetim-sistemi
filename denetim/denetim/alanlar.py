"""Formdaki imza, kaşe ve tarih yerlerini bulma, içlerindeki mürekkebi ölçme."""
from dataclasses import dataclass

import cv2
import numpy as np
from rapidfuzz import fuzz

from .okuma import Sayfa, sade

Kutu = tuple[int, int, int, int]  # x0, y0, x1, y1

# İmza yerlerinin yakınında basılı olan sözcükler; mürekkep sayılmaz.
BASILI = [
    sade(s)
    for s in "İmza Kaşe İmza: Tarih: Tarih Adı: Adı Soyadı: Soyadı Öğrenci Ad Soyad Firma Yetkili Stajyer üniversitem fakültem adına iyi bir çalışma "
    "sergileyeceğimi arz ederim bulunmayacağıma sıfatına yakışmayan hiçbir eylem fiilde onayı öğrencinin komisyon yetkilisi bölüm staj "
    "Kaşe–Yetkili bildirir yapacağım firmanın kurallarına uyacağımı öğrencilik NOT: Görev Unvanı Telefon No".split()
]


def _basili_mi(metin: str) -> bool:
    m = sade(metin)
    return len(m) >= 3 and any(abs(len(m) - len(b)) <= 2 and fuzz.ratio(m, b) >= 74 for b in BASILI)


def kirp(k: Kutu, g: int, b: int) -> Kutu:
    x0, y0, x1, y1 = (int(v) for v in k)
    return max(0, x0), max(0, y0), min(g, x1), min(b, y1)


def yerleri_bul(s: Sayfa, ek2: bool) -> dict[str, list[Kutu]]:
    """İmza yerleri. Bulunamayan yer sözlükte olmaz; kural o zaman karar vermez."""
    b, g = s.gri.shape
    yer: dict[str, list[Kutu]] = {}

    def ekle(ad, *k):
        k = kirp(k, g, b)
        if k[2] - k[0] > 40 and k[3] - k[1] > 20:
            yer.setdefault(ad, []).append(k)

    if ek2:
        for ad, etiket, boy, yari in [
            ("ogrenci_imza", "Öğrenci Ad Soyad İmza", 68, 230), ("firma", "Firma Kaşe–Yetkili Ad Soyad İmza", 112, 235),
            ("ogrenci_imza", "Stajyer Öğrenci Adı Soyadı İmza", 92, 225), ("firma", "Firma Kaşe İmza Tarih", 92, 235),
        ]:
            e = s.bul(etiket, 82)
            if e:
                _, x0, _, x1, y1 = e[0]
                m = (x0 + x1) // 2
                ekle(ad, m - yari, y1 + 1, m + yari, y1 + boy)
        return yer

    onay = next((e for e in s.bul("ÖĞRENCİNİN ONAYI") if e[1] < g * 0.3), None)
    if onay:
        sag = next((e[1] - 10 for e in s.bul("BÖLÜM STAJ KOMİSYON") if e[1] > g * 0.35), int(g * 0.5))
        alt = onay[2] + 90
        imza = [e for e in s.bul("İmza:", 75) if e[1] < sag - 60 and e[2] > alt]
        tarih = [e for e in s.bul("Tarih:", 75) if e[1] < g * 0.25 and e[2] > alt]
        i = max(imza, key=lambda e: e[2]) if imza else None
        t = max(tarih, key=lambda e: e[2]) if tarih else None
        if i is None and t:  # imza, etiketin üstüne taşmışsa yeri tarihe göre hesapla
            i = (0, t[1] + int(g * 0.16), t[2], t[1] + int(g * 0.195), t[4])
        if i and i[3] - i[1] > g * 0.045:  # OCR imzayı etiketin devamı sanmış: etiketin kendi genişliği kadarını al
            y0, y1 = (t[2], t[4]) if t else (i[4] - int(g * 0.015), i[4])
            i = (i[0], i[1], y0, i[1] + int(g * 0.037), y1)
        if i:
            ekle("ogrenci_imza", i[3] + 3, i[2] - 52, sag, i[4] + 14)
            if t:
                ekle("ogrenci_tarih", t[3] + 3, t[2] - 14, i[1] - 6, t[4] + 12)

    gorev = next((e for e in s.bul("Görev Unvanı", 75) if e[1] < g * 0.3), None)
    if gorev:
        ust = gorev[2] - 8
        tel = [e for e in s.bul("Telefon No") if e[1] < g * 0.25 and 50 < e[2] - gorev[2] < 170]
        dip = (tel[0][4] if tel else gorev[4] + 78) + 8
        kase = [e for e in s.bul("İmza / Kaşe", 70) if e[1] > g * 0.5 and ust - 20 < e[2] < dip]
        sol = kase[0][1] - 6 if kase else gorev[1] + int(g * 0.585)
        ekle("firma", sol, ust, sol + int(g * 0.30), dip)
    return yer


@dataclass
class Murekkep:
    miktar: int  # mürekkepli piksel
    harf: int  # harf boyunda parça sayısı
    hat: float  # en büyük elle çizilmiş hattın boyu (piksel)
    diger: int  # en büyük hat dışında kalan mürekkep


def maske(s: Sayfa, k: Kutu) -> np.ndarray:
    """Kutudaki mürekkep: basılı sözcükler ve tablo çizgileri çıkarılmış ikili görüntü"""
    x0, y0, x1, y1 = k
    _, m = cv2.threshold(s.gri[y0:y1, x0:x1], 178, 255, cv2.THRESH_BINARY_INV)
    c = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((1, max(120, (x1 - x0) // 2)), np.uint8))
    d = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((max(50, int((y1 - y0) * 0.8)), 1), np.uint8))
    m[cv2.dilate(c | d, np.ones((3, 3), np.uint8)) > 0] = 0
    for w in s.sozcukler:
        if w.x < x1 and w.sag > x0 and w.y < y1 and w.alt > y0 and w.guven >= 45 and w.b < 45 and _basili_mi(w.metin):
            m[max(0, w.y - y0 - 2):max(0, w.alt - y0 + 2), max(0, w.x - x0 - 2):max(0, w.sag - x0 + 2)] = 0
    return m


def olc(m: np.ndarray) -> Murekkep:
    n, et, ist, _ = cv2.connectedComponentsWithStats(m, connectivity=8)
    harf, hat, miktar, buyuk = 0, 0.0, 0, 0
    for i in range(1, n):
        x, y, g, b, alan = ist[i]
        if alan < 10:
            continue
        miktar += int(alan)
        if 7 <= b <= 24 and 3 <= g <= 26:
            harf += 1
            continue
        if max(g, b) < 34:
            continue
        parca = (et[y:y + b, x:x + g] == i).astype(np.uint8) * 255
        boy = hat_boyu(cerceveyi_ayir(parca))
        if boy > hat:
            hat, buyuk = boy, int(alan)
    return Murekkep(miktar, harf, hat, miktar - buyuk)


def cerceveyi_ayir(p: np.ndarray) -> np.ndarray:
    """Kaşenin düz kenarlarını ve dairesini hattan çıkarır; geriye varsa imza kalır."""
    p = cv2.copyMakeBorder(p, 4, 4, 4, 4, cv2.BORDER_CONSTANT)
    c = cv2.HoughLinesP(p, 1, np.pi / 360, 60, minLineLength=75, maxLineGap=5)
    if c is not None:
        for x0, y0, x1, y1 in c.reshape(-1, 4):
            cv2.line(p, (int(x0), int(y0)), (int(x1), int(y1)), 0, 6)
    ys, xs = np.nonzero(p)
    if len(xs) > 150:
        # Daire: noktaların çoğu aynı merkeze eşit uzaklıktaysa
        A = np.stack([xs, ys, np.ones_like(xs)], 1).astype(np.float64)
        cz, *_ = np.linalg.lstsq(A, (xs.astype(np.float64) ** 2 + ys.astype(np.float64) ** 2), rcond=None)
        mx, my = cz[0] / 2, cz[1] / 2
        r = np.sqrt(max(cz[2] + mx * mx + my * my, 0))
        fark = np.abs(np.hypot(xs - mx, ys - my) - r)
        if 60 < r < 180 and (fark < 5).mean() > 0.5:
            yak = fark < 7
            p[ys[yak], xs[yak]] = 0
    return p


def hat_boyu(p: np.ndarray) -> float:
    """Parçalardan imza hattına benzeyen en büyüğünün köşegeni"""
    n, _, ist, _ = cv2.connectedComponentsWithStats(p, connectivity=8)
    return max((float(np.hypot(g, b)) for x, y, g, b, a in ist[1:] if b >= 26 and g >= 26 and a >= 120), default=0.0)


def yama_var(s: Sayfa, k: Kutu) -> bool:
    """İmza yerinde, zemini kâğıttan farklı bir dikdörtgen var mı? (Sonradan yapıştırılmış görüntü belirtisi)"""
    b, g = s.gri.shape
    x0, y0, x1, y1 = kirp((k[0] - 40, k[1] - 40, k[2] + 10, k[3] + 40), g, b)
    z = cv2.medianBlur(s.img[y0:y1, x0:x1], 7).astype(np.float32)
    yazi = cv2.dilate((s.gri[y0:y1, x0:x1] < 205).astype(np.uint8), np.ones((7, 7), np.uint8)) > 0
    bos = ~yazi
    if bos.sum() < 2000:
        return False
    # Işık yavaş değişir: kâğıdı düzlemle modelle, düzlemden keskin ayrılan bölgeyi ara.
    yy, xx = np.mgrid[0:z.shape[0], 0:z.shape[1]]
    A = np.stack([xx[bos], yy[bos], np.ones(int(bos.sum()))], 1).astype(np.float64)
    fark = np.zeros(z.shape[:2], np.float32)
    for c in range(3):
        v, sec = z[..., c][bos].astype(np.float64), np.ones(len(A), bool)
        for _ in range(4):
            kts, *_ = np.linalg.lstsq(A[sec], v[sec], rcond=None)
            kalan = v - A @ kts
            sec = np.abs(kalan - np.median(kalan)) < max(3.0, 1.2 * np.median(np.abs(kalan)))
            if sec.sum() < 500:
                return False
        tam = kts[0] * xx + kts[1] * yy + kts[2]
        fark = np.maximum(fark, np.abs(z[..., c] - tam))
    m = ((fark > 9) & bos).astype(np.uint8) * 255
    m = cv2.morphologyEx(cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((19, 19), np.uint8)), cv2.MORPH_OPEN, np.ones((25, 25), np.uint8))
    for kt in cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)[0]:
        alan, (_, (en, boy), _) = cv2.contourArea(kt), cv2.minAreaRect(kt)
        if alan > 5000 and min(en, boy) > 45 and alan / (en * boy) > 0.8:
            return True
    return False
