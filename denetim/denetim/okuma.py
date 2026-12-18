"""Metin okuma (Tesseract) ve okunan sözcükler üzerinde arama."""
import os
import re
from dataclasses import dataclass, field

import cv2
import numpy as np
import pytesseract
from rapidfuzz import fuzz

os.environ.setdefault("OMP_THREAD_LIMIT", "1")
DIL = "tur"
SURE = 60


@dataclass
class Sozcuk:
    metin: str
    x: int
    y: int
    g: int
    b: int
    guven: float

    @property
    def sag(self):
        return self.x + self.g

    @property
    def alt(self):
        return self.y + self.b


_harf = str.maketrans("çğıöşüâîû", "cgiosuaiu")


def sade(s: str) -> str:
    """Karşılaştırma için: küçük harf, Türkçe işaretler ve noktalama atılır."""
    s = s.replace("İ", "i").replace("I", "ı").lower().translate(_harf)
    return re.sub(r"[^a-z0-9@./]+", " ", s).strip()


@dataclass
class Sayfa:
    img: np.ndarray
    gri: np.ndarray
    sozcukler: list[Sozcuk] = field(default_factory=list)

    @property
    def metin(self) -> str:
        satir, son = [], None
        for s in self.sozcukler:
            if son is not None and (s.y > son.alt or s.x < son.x):
                satir.append("\n")
            satir.append(s.metin)
            son = s
        return " ".join(satir)

    def bul(self, aranan: str, esik=80) -> list[tuple[float, int, int, int, int]]:
        """Bir ya da birden çok sözcükten oluşan ifadeyi bulur: (puan, x0, y0, x1, y1)"""
        hedef = sade(aranan).replace(" ", "")
        n = len(aranan.split())
        bulunan = []
        for i, s in enumerate(self.sozcukler):
            grup = [s]
            for t in self.sozcukler[i + 1:i + n + 2]:
                if abs(t.y + t.b / 2 - s.y - s.b / 2) > max(s.b, t.b, 14) or not 0 <= t.x - grup[-1].sag < 60:
                    break
                grup.append(t)
            for u in {max(1, n - 1), n, n + 1}:
                if u > len(grup):
                    continue
                puan = fuzz.ratio(hedef, sade("".join(w.metin for w in grup[:u])).replace(" ", ""))
                if puan >= esik:
                    k = grup[:u]
                    bulunan.append((puan, k[0].x, min(w.y for w in k), k[-1].sag, max(w.alt for w in k)))
        bulunan.sort(reverse=True)
        sonuc = []
        for b in bulunan:  # aynı yerin zayıf eşleşmelerini at
            if all(abs(b[1] - c[1]) > 40 or abs(b[2] - c[2]) > 20 for c in sonuc):
                sonuc.append(b)
        return sonuc


def ocr(gri: np.ndarray, psm: int) -> list[Sozcuk]:
    d = pytesseract.image_to_data(gri, lang=DIL, config=f"--oem 1 --psm {psm}", output_type=pytesseract.Output.DICT, timeout=SURE)
    return [
        Sozcuk(d["text"][i].strip(), d["left"][i], d["top"][i], d["width"][i], d["height"][i], float(d["conf"][i]))
        for i in range(len(d["text"]))
        if d["text"][i].strip() and float(d["conf"][i]) >= 20
    ]


def cizgileri_sil(gri: np.ndarray) -> np.ndarray:
    """Tablo çizgileri OCR'ı bozar; uzun yatay ve dikey çizgileri beyazlatır."""
    _, m = cv2.threshold(gri, 170, 255, cv2.THRESH_BINARY_INV)
    c = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((1, 90), np.uint8)) | cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((60, 1), np.uint8))
    out = gri.copy()
    out[cv2.dilate(c, np.ones((3, 3), np.uint8)) > 0] = 255
    return out
