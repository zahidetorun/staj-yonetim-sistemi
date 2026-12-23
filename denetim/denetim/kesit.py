"""Görsel dil modelinin bakacağı iki görüntü ve modelin kararıyla birleştirilecek ölçümler.

Modeli bu servis değil site çağırır; servis hiçbir yere bağlanamaz. Öğrencinin kimlik bölümü görüntülere girmez.
"""
import base64

import cv2
import numpy as np

from .alanlar import Kutu, kirp
from .okuma import Sayfa


def _b64(img: np.ndarray) -> str:
    return base64.b64encode(cv2.imencode(".jpg", img, [cv2.IMWRITE_JPEG_QUALITY, 92])[1].tobytes()).decode()


def _alt_alta(parcalar: list[np.ndarray], en: int) -> str:
    """Parçaları aynı genişliğe getirip aralarına koyu bant koyarak alt alta dizer."""
    satirlar = []
    for p in parcalar:
        p = cv2.resize(p, None, fx=en / p.shape[1], fy=en / p.shape[1], interpolation=cv2.INTER_CUBIC)
        satirlar += [p, np.full((16, en, 3), 60, np.uint8)]
    return _b64(np.vstack(satirlar[:-1]))


def ust_goruntu(s: Sayfa) -> str | None:
    """Başlık kutusu, sağ üst köşe ve "Staj yapılan yerin" tablosu"""
    b, g = s.gri.shape
    makam = next((e for e in s.bul("İLGİLİ MAKAMA", 80) if e[2] < b * 0.25), None)
    bas = next((e for e in s.bul("STAJ YAPILAN YERİN", 80) if b * 0.2 < e[2] < b * 0.6), None)
    son = next((e for e in s.bul("İŞVEREN VEYA YETKİLİNİN", 78) if e[2] > b * 0.3), None)
    if not (makam and bas and son) or not 100 < son[2] - bas[2] < b * 0.35:
        return None
    return _alt_alta([s.img[int(b * 0.02):makam[2] - 2], s.img[bas[2] - 4:son[2] - 2]], 1240)


def alt_goruntu(s: Sayfa, yer: dict[str, list[Kutu]]) -> str | None:
    """Üstte firmanın imza ve kaşe kutusu, altta öğrencinin tarih ve imza satırı"""
    b, g = s.gri.shape
    if "firma" not in yer or "ogrenci_imza" not in yer:
        return None
    x0, y0, x1, y1 = yer["firma"][0]
    firma = kirp((x0 - 10, y0 - 30, x1 + 10, y1 + 45), g, b)
    i = yer["ogrenci_imza"][0]
    sol = yer["ogrenci_tarih"][0][0] - 75 if "ogrenci_tarih" in yer else int(g * 0.055)
    ogrenci = kirp((sol, i[1] - 10, i[2], i[3] + 4), g, b)
    return _alt_alta([s.img[k[1]:k[3], k[0]:k[2]] for k in (firma, ogrenci)], 1000)
