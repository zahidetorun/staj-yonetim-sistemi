"""Dosyayı sayfa görüntülerine çevirme ve taramayı düzeltme."""
import cv2
import numpy as np
import pypdfium2 as pdfium

GENISLIK = 1654  # 200 DPI'da A4 genişliği; bütün ölçüler buna göre
EN_FAZLA_SAYFA = 4
EN_FAZLA_PIKSEL = 60_000_000


class OkunamayanDosya(Exception):
    pass


def pdf_sayfasi(s) -> np.ndarray:
    olcek = GENISLIK / min(s.get_size())
    if s.get_width() * s.get_height() * olcek**2 > EN_FAZLA_PIKSEL:
        raise OkunamayanDosya("Sayfa boyutu çok büyük.")
    return cv2.cvtColor(np.array(s.render(scale=olcek).to_pil().convert("RGB")), cv2.COLOR_RGB2BGR)


def sayfalar(veri: bytes) -> list[np.ndarray]:
    if veri[:5] == b"%PDF-":
        try:
            pdf = pdfium.PdfDocument(veri)
            sonuc = [pdf_sayfasi(pdf[i]) for i in range(min(len(pdf), EN_FAZLA_SAYFA))]
            if sonuc:
                return sonuc
        except pdfium.PdfiumError as e:
            raise OkunamayanDosya("PDF açılamadı.") from e
        raise OkunamayanDosya("PDF'te sayfa yok.")
    # Boyutu, görüntü belleğe açılmadan önce denetle.
    from io import BytesIO

    from PIL import Image

    try:
        with Image.open(BytesIO(veri)) as im:
            if im.width * im.height > EN_FAZLA_PIKSEL:
                raise OkunamayanDosya("Görüntü boyutu çok büyük.")
    except (OSError, Image.DecompressionBombError) as e:
        raise OkunamayanDosya("Görüntü açılamadı.") from e
    img = cv2.imdecode(np.frombuffer(veri, np.uint8), cv2.IMREAD_COLOR)
    if img is None:
        raise OkunamayanDosya("Görüntü açılamadı.")
    return [img]


def kagidi_bul(img: np.ndarray) -> np.ndarray:
    """Masa üstünde çekilmiş fotoğrafta kâğıdı bulup düz bir sayfaya açar."""
    h, w = img.shape[:2]
    o = 800 / max(h, w)
    k = cv2.GaussianBlur(cv2.cvtColor(cv2.resize(img, None, fx=o, fy=o, interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2GRAY), (5, 5), 0)
    _, m = cv2.threshold(k, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((25, 25), np.uint8))
    kontur, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    if not kontur:
        return img
    b = max(kontur, key=cv2.contourArea)
    alan = cv2.contourArea(b) / m.size
    d = cv2.approxPolyDP(cv2.convexHull(b), 0.03 * cv2.arcLength(b, True), True)
    if not (0.35 < alan < 0.97 and len(d) == 4):
        return img
    p = d.reshape(4, 2).astype(np.float32) / o
    t, f = p.sum(1), p[:, 0] - p[:, 1]
    k4 = np.float32([p[t.argmin()], p[f.argmax()], p[t.argmax()], p[f.argmin()]])
    en = max(np.linalg.norm(k4[1] - k4[0]), np.linalg.norm(k4[2] - k4[3]))
    boy = max(np.linalg.norm(k4[3] - k4[0]), np.linalg.norm(k4[2] - k4[1]))
    M = cv2.getPerspectiveTransform(k4, np.float32([[0, 0], [en, 0], [en, boy], [0, boy]]))
    return cv2.warpPerspective(img, M, (int(en), int(boy)), borderValue=(255, 255, 255))


def egiklik(gri: np.ndarray) -> float:
    """Tablo ve yazı çizgilerinden sayfanın eğiklik açısı (derece)"""
    kenar = cv2.Canny(gri, 60, 180)
    c = cv2.HoughLinesP(kenar, 1, np.pi / 1440, 200, minLineLength=gri.shape[1] // 4, maxLineGap=12)
    if c is None:
        return 0.0
    c = c.reshape(-1, 4)
    aci = np.degrees(np.arctan2(c[:, 3] - c[:, 1], c[:, 2] - c[:, 0]))
    aci = aci[np.abs(aci) < 12]
    return float(np.median(aci)) if len(aci) >= 3 else 0.0


def isigi_esitle(gri: np.ndarray) -> np.ndarray:
    """Gölge ve ışık farkını giderir; kâğıt beyaza yaklaşır."""
    kucuk = cv2.resize(gri, None, fx=0.25, fy=0.25, interpolation=cv2.INTER_AREA)
    arka = cv2.medianBlur(cv2.dilate(kucuk, np.ones((7, 7), np.uint8)), 31)
    return cv2.divide(gri, cv2.resize(arka, gri.shape[::-1], interpolation=cv2.INTER_LINEAR), scale=255)


def olcekle(img: np.ndarray) -> np.ndarray:
    o = GENISLIK / img.shape[1]
    return cv2.resize(img, None, fx=o, fy=o, interpolation=cv2.INTER_AREA if o < 1 else cv2.INTER_CUBIC)


def dondur(img: np.ndarray, aci: float) -> np.ndarray:
    if abs(aci) < 0.08:
        return img
    h, w = img.shape[:2]
    M = cv2.getRotationMatrix2D((w / 2, h / 2), aci, 1)
    return cv2.warpAffine(img, M, (w, h), flags=cv2.INTER_LINEAR, borderValue=(255, 255, 255))


def duzelt(img: np.ndarray) -> np.ndarray:
    img = olcekle(kagidi_bul(img))
    return dondur(img, egiklik(cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)))


def netlik(gri: np.ndarray) -> float:
    """Yazı kenarlarının keskinliği. Kontrast farkından etkilenmez; küçük değer bulanık demektir."""
    g = gri.astype(np.float32)
    k = np.abs(cv2.Sobel(g, cv2.CV_32F, 1, 0, ksize=3))
    yogun = np.percentile(k, 99)
    return float(yogun / (np.percentile(g, 95) - np.percentile(g, 1) + 1e-3))
