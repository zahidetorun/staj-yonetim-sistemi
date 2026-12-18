"""Taranmış formun kurallara göre denetimi.

KALDI yalnızca eksiklik ya da yanlışlık açıkça görüldüğünde verilir; belge öğrenciye geri döner.
Emin olunamayan her durum UYARI olur ve kararı komisyon verir.
"""
import re
from dataclasses import dataclass

import cv2
from rapidfuzz import fuzz

from . import alanlar, goruntu, okuma
from .okuma import Sayfa, sade

GECTI, KALDI, UYARI, ATLANDI = "GECTI", "KALDI", "UYARI", "ATLANDI"
FORM_NO = {"EK1": "0296", "EK1A": "0297", "EK2": "0298"}
FORM_ADI = {"EK1": "EK-1", "EK1A": "EK-1A", "EK2": "EK-2"}


@dataclass
class Beklenen:
    """Sistemdeki kayıt; belgede bunlar aranır."""

    tur: str
    revizyon: str | None
    tc: str
    ad_soyad: str
    ogrenci_no: str
    dogum_tarihi: str  # 15.01.2004
    baslangic: str
    bitis: str
    alanlar: dict[str, str]  # ekrandaki ad -> belgede beklenen değer


def sonuc(durum: str, mesaj: str | None = None, guven: float = 0.9) -> dict:
    return {"durum": durum, "mesaj": mesaj, "guven": round(guven, 2)}


def tc_gecerli(t: str) -> bool:
    r = [int(c) for c in t]
    return len(r) == 11 and r[0] > 0 and (sum(r[0:9:2]) * 7 - sum(r[1:8:2])) % 10 == r[9] and sum(r[:10]) % 10 == r[10]


def denetle(veri: bytes, b: Beklenen) -> dict:
    sayfalar = goruntu.sayfalar(veri)
    s = oku(sayfalar[0])
    if not yonu_dogru(s):
        for tur in (cv2.ROTATE_90_CLOCKWISE, cv2.ROTATE_180, cv2.ROTATE_90_COUNTERCLOCKWISE):
            aday = oku(cv2.rotate(sayfalar[0], tur))
            if yonu_dogru(aday):
                s = aday
                break
    k: dict[str, dict] = {}
    k["okunaklilik"], okunur = okunaklilik(s, b.tur)
    if not okunur:
        return {"kurallar": k, "metin": s.metin, "sayfa": len(sayfalar)}

    metin = s.metin
    if eksik_var(metin, b):  # ikinci okuma: farklı sayfa düzeni varsayımıyla
        metin += "\n" + " ".join(w.metin for w in okuma.ocr(okuma.cizgileri_sil(s.gri), 6))
    k |= sablon_ve_tur(s, metin, b)
    k |= bilgiler(s, metin, b)
    k |= imzalar(s, b.tur)
    return {"kurallar": k, "metin": metin, "sayfa": len(sayfalar)}


def oku(img) -> Sayfa:
    img = goruntu.duzelt(img)
    gri = goruntu.isigi_esitle(cv2.cvtColor(img, cv2.COLOR_BGR2GRAY))
    return Sayfa(img, gri, okuma.ocr(okuma.cizgileri_sil(gri), 11))


ORTAK = ["Doküman No", "Revizyon Tarihi"]
UST = {
    "EK1": ["T.C. Kimlik No", "Doğum Tarihi", "Öğrenci Numarası", "Faaliyet Alanı", "Staj Başlama Tarihi", "Çalışan Sayısı"],
    "EK2": ["DOĞUM TARİHİ", "ÖĞRENCİ NO", "VERGİ DAİRESİ", "TELEFON VE E-POSTA", "FİRMA ADRES"],
}
ALT = {"EK1": ["nüsha doldurulacaktır", "gün önce teslim eder", "Staj Kabul Formunda belirttiği", "adresine e posta atar"], "EK2": ["TOPLAM STAJ GÜN SAYISI", "Firma Kaşe İmza Tarih", "FİRMA BANKA İBAN NO"]}


def _say(s: Sayfa, liste):
    return sum(bool(s.bul(a, 78)) for a in liste)


def yonu_dogru(s: Sayfa) -> bool:
    return _say(s, ORTAK + UST["EK1"] + UST["EK2"]) >= 4


def okunaklilik(s: Sayfa, tur: str) -> tuple[dict, bool]:
    grup = "EK2" if tur == "EK2" else "EK1"
    guvenli = [w for w in s.sozcukler if w.guven >= 60 and len(w.metin) > 2]
    if len(guvenli) < 40 or not yonu_dogru(s):
        # Net ama formla ilgisiz bir belge de buraya düşer.
        if len(guvenli) >= 40:
            return sonuc(KALDI, "Yüklediğin dosya istenen staj formuna benzemiyor. Doğru belgeyi yükle."), False
        return sonuc(KALDI, "Tarama okunmuyor. Bulanık, çok karanlık ya da kesik olabilir; yeniden tara."), False
    if _say(s, UST[grup]) >= 2 and _say(s, ALT[grup]) == 0:
        return sonuc(KALDI, "Sayfanın alt kısmı taramada yok. Formun tamamını tara."), True
    if goruntu.netlik(s.gri) < 1.5:
        return sonuc(UYARI, "Tarama biraz bulanık; bazı alanlar okunmamış olabilir.", 0.6), True
    return sonuc(GECTI), True


def sablon_ve_tur(s: Sayfa, metin: str, b: Beklenen) -> dict:
    k = {}
    m = sade(metin).replace(" ", "").replace("o", "0")
    numaralar = set(re.findall(r"fr\.?(02\d\d)", m))
    istenen = FORM_NO[b.tur]
    diger = {v: a for a, v in FORM_NO.items()}
    yanlis = [n for n in numaralar if n in diger and n != istenen]
    if istenen in numaralar:
        k["form_turu"] = sonuc(GECTI)
    elif yanlis:
        k["form_turu"] = sonuc(KALDI, f"Bu belge {FORM_ADI[diger[yanlis[0]]]}; senden {FORM_ADI[b.tur]} isteniyor.")
    else:
        k["form_turu"] = sonuc(UYARI, "Form numarası okunamadı.", 0.5)

    rev, rev_guven = revizyon_oku(s)
    if b.revizyon is None:
        k["sablon"] = sonuc(ATLANDI)
    elif rev == b.revizyon:
        k["sablon"] = sonuc(GECTI)
    elif rev and rev < b.revizyon and rev_guven >= 80:
        k["sablon"] = sonuc(KALDI, f"Formun eski sürümünü kullanmışsın (revizyon {rev}, güncel {b.revizyon}). Formu buradan yeniden indir.", 0.8)
    else:
        k["sablon"] = sonuc(UYARI, "Formun revizyon numarası okunamadı.", 0.5)
    return k


def revizyon_oku(s: Sayfa) -> tuple[str | None, float]:
    """Üst bilgideki iki haneli revizyon numarası. Küçük olduğu için hücre büyütülüp ayrıca okunur."""
    for e in s.bul("Revizyon No", 82):
        orta = (e[2] + e[4]) // 2
        yan = [w for w in s.sozcukler if 0 < w.x - e[3] < 260 and abs(w.y + w.b / 2 - orta) < 16]
        x0 = e[3] + 12
        hucre = okuma.cizgileri_sil(s.gri)[max(0, orta - 17):orta + 17, x0:x0 + 230]
        if hucre.size:
            buyuk = cv2.copyMakeBorder(cv2.resize(hucre, None, fx=3, fy=3, interpolation=cv2.INTER_CUBIC), 30, 30, 30, 30, cv2.BORDER_CONSTANT, value=255)
            yan += okuma.ocr(buyuk, 7) + okuma.ocr(buyuk, 11)
        for w in yan:
            h = re.sub(r"[^0-9]", "", w.metin.translate(str.maketrans("OoQIl", "00011")))
            if len(h) == 2 and h[0] == "0":
                return h, w.guven
    return None, 0.0


def gecer(metin: str, deger: str, esik=86) -> bool:
    """Değer belgede geçiyor mu? Küçük okuma hatalarına izin verir."""
    d = sade(deger)
    rakam = re.sub(r"\D", "", d)
    if len(rakam) >= 5 and len(rakam) >= len(d.replace(" ", "")) * 0.7:
        return rakam in re.sub(r"[^0-9\n]", "", sade(metin.replace("O", "0"))) or rakam in re.sub(r"\D", "", metin)
    if len(d) < 4:
        return re.search(rf"(^|\s){re.escape(d)}(\s|$)", sade(metin)) is not None
    parcalar = [p for p in d.split() if len(p) > 1] or [d]
    sozler = set(sade(metin).split())
    bulunan = sum(any(fuzz.ratio(p, w) >= esik for w in sozler) for p in parcalar)
    return bulunan >= max(1, round(len(parcalar) * 0.7))


def eksik_var(metin: str, b: Beklenen) -> bool:
    return not all(gecer(metin, d) for d in [b.tc, b.ad_soyad, b.ogrenci_no, b.dogum_tarihi, b.baslangic, b.bitis])


def bilgiler(s: Sayfa, metin: str, b: Beklenen) -> dict:
    k = {}
    if gecer(metin, b.tc):
        k["tc"] = sonuc(GECTI)
    else:
        baska = [t for t in re.findall(r"(?<!\d)[1-9]\d{10}(?!\d)", metin) if tc_gecerli(t) and t != b.tc]
        k["tc"] = (
            sonuc(KALDI, "Belgedeki TC kimlik numarası senin kaydınla aynı değil.") if baska else sonuc(UYARI, "TC kimlik numarası okunamadı.", 0.5)
        )
    for kod, deger, ad in [("ad_soyad", b.ad_soyad, "Ad soyad"), ("ogrenci_no", b.ogrenci_no, "Öğrenci numarası"), ("dogum_tarihi", b.dogum_tarihi, "Doğum tarihi")]:
        k[kod] = sonuc(GECTI) if gecer(metin, deger) else sonuc(UYARI, f"{ad} belgede okunamadı ya da farklı.", 0.5)

    # Staj tarihleri: eski bir çıktı imzalatılmışsa burada yakalanır.
    farkli, okunan = [], 0
    for etiket, deger in [("Staj Başlama Tarihi", b.baslangic), ("Staj Bitiş Tarihi", b.bitis)]:
        if gecer(metin, deger):
            okunan += 1
            continue
        for e in s.bul(etiket, 80):
            for w in s.sozcukler:
                if 0 < w.x - e[3] < 420 and abs(w.y - e[2]) < 22 and w.guven >= 80 and re.fullmatch(r"[0-3]\d\.[01]\d\.20\d\d", w.metin) and w.metin != deger:
                    farkli.append(f"{w.metin} yerine {deger}")
    if farkli:
        k["belge_tarihi"] = sonuc(KALDI, f"Belgedeki staj tarihi başvurunla aynı değil ({farkli[0]} olmalı). Güncel formu indirip yeniden imzalat.", 0.85)
    elif okunan == 2:
        k["belge_tarihi"] = sonuc(GECTI)
    else:
        k["belge_tarihi"] = sonuc(UYARI, "Staj tarihleri belgede okunamadı.", 0.5)

    yok = [ad for ad, d in b.alanlar.items() if not gecer(metin, d)]
    k["bos_alan"] = sonuc(GECTI) if not yok else sonuc(UYARI, f"Belgede okunamayan alanlar: {', '.join(yok)}.", 0.5)
    return k


def imzalar(s: Sayfa, tur: str) -> dict:
    ek2 = tur == "EK2"
    yer = alanlar.yerleri_bul(s, ek2)
    olc = {ad: [alanlar.olc(alanlar.maske(s, k)) for k in kutular] for ad, kutular in yer.items()}
    k = {}

    def karar(kod, kararlar, yok_mesaji, belirsiz_mesaji):
        """Birden çok imza yeri varsa en kötüsü geçerlidir."""
        if not kararlar:
            k[kod] = sonuc(UYARI, belirsiz_mesaji, 0.4)
        elif "YOK" in kararlar:
            k[kod] = sonuc(KALDI, yok_mesaji)
        elif "BELIRSIZ" in kararlar:
            k[kod] = sonuc(UYARI, belirsiz_mesaji, 0.5)
        else:
            k[kod] = sonuc(GECTI)

    karar("ogrenci_imza", [ogrenci_imzasi(m) for m in olc.get("ogrenci_imza", [])], "Öğrenci imzası eksik.", "Öğrenci imzası seçilemedi.")
    if not ek2 and k["ogrenci_imza"]["durum"] != KALDI:
        t = olc.get("ogrenci_tarih", [])
        if t and t[0].miktar < 60:
            k["ogrenci_imza"] = sonuc(KALDI, "İmzanın yanındaki tarih boş.")
        elif (not t or t[0].miktar < 220) and k["ogrenci_imza"]["durum"] == GECTI:
            k["ogrenci_imza"] = sonuc(UYARI, "İmzanın yanındaki tarih seçilemedi.", 0.5)
    f = olc.get("firma", [])
    karar("firma_imza", [firma_imzasi(m) for m in f], "Firma yetkilisinin imzası eksik.", "Firma imzası seçilemedi.")
    karar("firma_kase", [firma_kasesi(m, ek2) for m in f], "Firma kaşesi eksik.", "Firma kaşesi seçilemedi.")
    yama = any(alanlar.yama_var(s, x) for kutular in yer.values() for x in kutular)
    k["yapistirma"] = sonuc(UYARI, "İmza alanında zemini kâğıttan farklı bir bölge var; görüntü sonradan eklenmiş olabilir.", 0.6) if yama else sonuc(GECTI, None, 0.6)
    return k


# Eşikler 200 DPI'a göre, ornekler/ ile üretilen taramalarda ölçülerek seçildi.
def ogrenci_imzasi(m: alanlar.Murekkep) -> str:
    if m.hat >= 60:
        return "VAR"
    return "YOK" if m.hat == 0 and m.miktar < 380 else "BELIRSIZ"


def firma_imzasi(m: alanlar.Murekkep) -> str:
    if m.hat >= 125:
        return "VAR"
    # Harf boyu parçalar varken hiç hat yoksa yalnızca kaşe basılmıştır.
    return "YOK" if m.hat == 0 and (m.miktar < 250 or m.harf >= 8) else "BELIRSIZ"


def firma_kasesi(m: alanlar.Murekkep, ek2: bool) -> str:
    if m.harf >= 8:
        return "VAR"
    if m.miktar < 250 or (not ek2 and m.harf <= 4 and m.diger < 450):
        return "YOK"
    return "BELIRSIZ"
