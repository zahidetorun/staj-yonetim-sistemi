"""Staj defterinin okunması: sayfa sayısı, sayfa imzaları, tarihler, vlog karekodu, özet ve doluluk puanı."""
import re
from collections import Counter

import cv2
import numpy as np
import pypdfium2 as pdfium
from rapidfuzz import fuzz

from . import alanlar, goruntu, okuma
from .goruntu import OkunamayanDosya
from .okuma import Sayfa, sade

EN_FAZLA_SAYFA = 90
# Sayfa altındaki basılı satırlar; özete karışmasın.
SABLON = [sade(s) for s in (
    "Staj Defteri dönemin başlamasından itibaren 1 ay içinde Bilgisayar Mühendisliği Bölüm Sekreterliğine teslim edilecektir.",
    "Mezun olan öğrenciler ise staj tarihlerinin son gününden itibaren 1 ay içinde teslim etmelidir.", "Kaşe ve İmza", "Sayfa No", "Tarih:", "Konu:")]


def sayfa_oku(img: np.ndarray) -> dict:
    img = goruntu.duzelt(img)
    gri = goruntu.isigi_esitle(cv2.cvtColor(img, cv2.COLOR_BGR2GRAY))
    s = Sayfa(img, gri, okuma.ocr(okuma.cizgileri_sil(gri), 4))
    b, g = gri.shape
    etiket = next((e for e in s.bul("Kaşe ve İmza", 75) if e[2] > b * 0.6), None)
    if etiket is None:  # imza etiketin üstüne gelmişse sayfanın altını ayrıca, dağınık yazı kabul ederek oku
        ust = int(b * 0.8)
        alt = okuma.ocr(okuma.cizgileri_sil(gri)[ust:], 11)
        for w in alt:
            w.y += ust
        ek = Sayfa(img, gri, alt)
        etiket = next(iter(ek.bul("Kaşe ve İmza", 70)), None)
        if etiket is None and (n := next(iter(ek.bul("Sayfa No", 75)), None)):
            etiket = (0, n[1] - 320, n[2] - 10, n[1] - 190, n[4] - 10)  # şablonda iki etiketin arası sabittir
    imza = None
    if etiket:
        _, x0, y0, x1, _ = etiket
        m = (x0 + x1) // 2
        k = alanlar.kirp((m - 200, y0 - 160, m + 225, y0 - 2), g, b)
        o = alanlar.olc(alanlar.maske(s, k))
        imza = True if o.miktar >= 700 and (o.hat > 60 or o.harf >= 8) else False if o.miktar < 250 else None

    # Alttaki tablo (tarih, konu, onay) günlük metninden yerine göre ayrılır.
    tablo = etiket[2] - 172 if etiket else b
    sinir = etiket[1] - 135 if etiket else g
    govde_satirlari = _satirlar([w for w in s.sozcukler if w.y + w.b / 2 < tablo])
    tablo_satirlari = _satirlar([w for w in s.sozcukler if w.y + w.b / 2 >= tablo and w.sag < sinir])
    tarih = None
    for t in tablo_satirlari + govde_satirlari:
        if e := re.search(r"\b([0-3]?\d)[./-]([01]?\d)[./-](20\d\d)\b", t):
            tarih = f"{int(e[3]):04d}-{int(e[2]):02d}-{int(e[1]):02d}"
            if sade(t).startswith("tarih"):
                break
    konu = next((k[1].strip(" .:|") for t in tablo_satirlari + govde_satirlari if (k := re.match(r"\W*Konu\s*[:.;]?\s*(.{4,90})$", t))), None)
    govde = [t for t in govde_satirlari if len(t) > 3 and not _sablon_mu(t)]
    guven = [w.guven for w in s.sozcukler if len(w.metin) > 2]
    return {
        "metin": "\n".join(govde), "konu": konu, "imza": imza, "tarih": tarih, "sablon": etiket is not None,
        "sozcuk": len(re.findall(r"[^\W\d_]{3,}", " ".join(govde))), "guven": float(np.mean(guven)) if guven else 0.0, "karekod": karekodlar(img),
    }


def _satirlar(sozcukler: list[okuma.Sozcuk]) -> list[str]:
    satirlar: list[list] = []
    for w in sozcukler:
        if satirlar and abs(w.y + w.b / 2 - np.mean([v.y + v.b / 2 for v in satirlar[-1]])) < 16 and w.x > satirlar[-1][-1].x:
            satirlar[-1].append(w)
        else:
            satirlar.append([w])
    return [" ".join(w.metin for w in t) for t in satirlar]


def _sablon_mu(t: str) -> bool:
    """Sayfanın altındaki basılı satır mı? Günlük metni içinde geçen "konu", "imza" gibi sözcükler elenmez."""
    m = sade(t)
    if not m or re.match(r"(tarih|konu)\s*[:.]?(\s|$)", m):
        return True
    for b in SABLON:
        if abs(len(m) - len(b)) <= 6 and fuzz.ratio(m, b) > 75:
            return True
        if len(b) > 60 and 12 <= len(m) <= len(b) + 10 and fuzz.partial_ratio(m, b) > 84:
            return True
    return False


def karekodlar(img: np.ndarray) -> list[str]:
    try:
        var, metinler, *_ = cv2.QRCodeDetector().detectAndDecodeMulti(img)
    except cv2.error:
        return []
    return [m for m in metinler if m] if var else []


def oku(veri: bytes, gun: int) -> dict:
    try:
        pdf = pdfium.PdfDocument(veri)
    except pdfium.PdfiumError as e:
        raise OkunamayanDosya("PDF açılamadı.") from e
    n = len(pdf)
    if not n:
        raise OkunamayanDosya("PDF'te sayfa yok.")
    if n > EN_FAZLA_SAYFA:
        raise OkunamayanDosya(f"Defter {n} sayfa; en çok {EN_FAZLA_SAYFA} sayfa okunabiliyor.")
    sayfalar = [sayfa_oku(goruntu.pdf_sayfasi(pdf[i])) for i in range(n)]  # sayfa sayfa: bellek tek sayfalık kalır
    return degerlendir(sayfalar, gun)


def degerlendir(sayfalar: list[dict], gun: int) -> dict:
    # Günlük sayfası: defter şablonunda ya da yeterince yazı içeren sayfa. Kapak ve vlog sayfası sayılmaz.
    gunluk = [(i + 1, s) for i, s in enumerate(sayfalar) if (s["sablon"] and (s["sozcuk"] >= 5 or s["imza"] or s["guven"] < 60)) or s["sozcuk"] >= 60]
    adet = len(gunluk)
    okunur = [s for _, s in gunluk if s["guven"] >= 62 and s["sozcuk"] >= 15]
    el_yazisi = adet > 0 and len(okunur) < adet * 0.5
    imzasiz = [i for i, s in gunluk if s["imza"] is False]
    belirsiz = [i for i, s in gunluk if s["imza"] is None]
    tarihsiz = [i for i, s in gunluk if not s["tarih"]]
    kopya = _benzerler(gunluk)

    sozcuk = float(np.median([s["sozcuk"] for _, s in gunluk])) if adet else 0.0
    kalemler = [
        ("Sayfa sayısı", 25, min(1.0, adet / max(1, gun)), f"{gun} gün için {adet} günlük sayfası"),
        ("Sayfa onayları", 25, 1 - (len(imzasiz) + 0.5 * len(belirsiz)) / adet if adet else 0, f"{adet - len(imzasiz) - len(belirsiz)} sayfada imza ya da kaşe seçildi"),
        ("Anlatımın uzunluğu", 30, min(1.0, sozcuk / 110), f"sayfa başına yaklaşık {round(sozcuk)} sözcük"),
        ("Tarihler", 10, 1 - len(tarihsiz) / adet if adet else 0, f"{adet - len(tarihsiz)} sayfada tarih okundu"),
        ("Özgün sayfalar", 10, 1 - len(kopya) / adet if adet else 0, f"{len(kopya)} sayfa başka bir sayfayla neredeyse aynı" if kopya else "tekrar eden sayfa yok"),
    ]
    metin = "\n\n".join(s["metin"] for _, s in gunluk if s["guven"] >= 62)
    return {
        "sayfaSayisi": len(sayfalar), "gunlukSayfa": adet, "imzaliSayfa": adet - len(imzasiz) - len(belirsiz), "imzasiz": imzasiz, "belirsiz": belirsiz,
        "tarihsiz": tarihsiz, "benzer": kopya, "karekodlar": sorted({k for s in sayfalar for k in s["karekod"]}), "elYazisi": bool(el_yazisi),
        "puan": None if el_yazisi or not adet else round(sum(a * max(0.0, o) for _, a, o, _ in kalemler)),
        "kalemler": [{"ad": ad, "en": a, "puan": round(a * max(0.0, o)), "aciklama": ac} for ad, a, o, ac in kalemler],
        "konular": _tekil([s["konu"] for _, s in gunluk if s["konu"]]),
        "metin": metin, "ozet": "" if el_yazisi else ozetle([s["metin"] for _, s in gunluk if s["guven"] >= 62]),
    }


def _tekil(konular: list[str]) -> list[str]:
    sonuc: list[str] = []
    for k in konular:
        if not any(fuzz.partial_ratio(sade(k), sade(e)) > 82 for e in sonuc):
            sonuc.append(k)
    return sonuc


def _benzerler(gunluk) -> list[int]:
    """Öncekilerden birinin neredeyse kopyası olan sayfalar"""
    sonuc, eski = [], []
    for i, s in gunluk:
        m = sade(s["metin"])
        if len(m) > 150:
            if any(fuzz.ratio(m, e) > 88 for e in eski):
                sonuc.append(i)
            eski.append(m)
    return sonuc


DURAK = set("bir ve ile bu da de icin olarak daha cok gibi sonra once kadar olan oldu ettim yaptim yapildi edildi bugun gun staj ben biz her ise ya hem ama ancak".split())


def ozetle(sayfalar: list[str], en_fazla_sozcuk=280) -> str:
    """Dil modeli yokken: defterin kendi cümlelerinden en temsil edici olanları seçer (TextRank).

    Defter dört bölüme ayrılır ki özet stajın yalnızca başını anlatmasın.
    """
    # Birkaç sayfada aynen geçen kalıp cümleler stajı anlatmaz; elenir.
    tekrar = Counter()
    for sayfa in sayfalar:
        tekrar.update({sade(c) for c in _cumleler(sayfa)})
    bolum = [b for b in np.array_split(np.arange(len(sayfalar)), min(4, len(sayfalar))) if len(b)] if sayfalar else []
    parcalar, pay = [], en_fazla_sozcuk // max(1, len(bolum))
    for b in bolum:
        cumleler = []
        for i in b:
            cumleler += [c for c in _cumleler(sayfalar[i]) if tekrar[sade(c)] < 3]
        secilen, toplam = [], 0
        for j in _onem_sirasi(cumleler):
            u = len(cumleler[j].split())
            if toplam + u > pay or any(fuzz.token_set_ratio(cumleler[j], cumleler[k]) > 72 for k in secilen):
                continue
            secilen.append(j)
            toplam += u
        if secilen:
            parcalar.append(" ".join(cumleler[j] for j in sorted(secilen)))
    return "\n\n".join(parcalar)


def _cumleler(sayfa: str) -> list[str]:
    duz = re.sub(r"-\n(?=[a-zçğıöşü])", "", sayfa).replace("\n", " ")
    return [c.strip() for c in re.split(r"(?<=[.!?])\s+(?=[A-ZÇĞİÖŞÜ0-9])", duz) if 6 <= len(c.split()) <= 45]


def _onem_sirasi(cumleler: list[str]) -> list[int]:
    if not cumleler:
        return []
    # Türkçe ekler yüzünden sözcüklerin ilk 6 harfi kök yerine kullanılır.
    torba = [Counter(w[:6] for w in sade(c).split() if len(w) > 2 and w not in DURAK) for c in cumleler]
    terim = {t: i for i, t in enumerate(sorted({t for b in torba for t in b}))}
    if not terim:
        return list(range(len(cumleler)))
    M = np.zeros((len(cumleler), len(terim)))
    for i, b in enumerate(torba):
        for t, c in b.items():
            M[i, terim[t]] = c
    M *= np.log(1 + len(cumleler) / (1 + (M > 0).sum(0)))
    M /= np.linalg.norm(M, axis=1, keepdims=True) + 1e-9
    B = M @ M.T
    np.fill_diagonal(B, 0)
    B /= B.sum(1, keepdims=True) + 1e-9
    r = np.full(len(cumleler), 1 / len(cumleler))
    for _ in range(40):
        r = 0.15 / len(cumleler) + 0.85 * (B.T @ r)
    return list(np.argsort(-r))
