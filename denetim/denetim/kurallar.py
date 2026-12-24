"""Taranmış formun kurallara göre denetimi.

KALDI yalnızca eksiklik ya da yanlışlık açıkça görüldüğünde verilir; belge öğrenciye geri döner.
Emin olunamayan her durum UYARI olur ve kararı komisyon verir.
"""
import re
from dataclasses import dataclass, field
from datetime import date

import cv2
from rapidfuzz import fuzz

from . import alanlar, goruntu, kesit, okuma
from .okuma import Sayfa, sade

GECTI, KALDI, UYARI, ATLANDI = "GECTI", "KALDI", "UYARI", "ATLANDI"
AGIRLIK = {ATLANDI: 0, GECTI: 1, UYARI: 2, KALDI: 3}
FORM_NO = {"EK1": "0296", "EK1A": "0297", "EK2": "0298"}
FORM_ADI = {"EK1": "EK-1", "EK1A": "EK-1A", "EK2": "EK-2"}
# EK-1'in geçerli iki sürümü (madde 25): revizyon numarası -> revizyon tarihi. None: tarih boş olmalı.
EK1_SURUMLERI = {"00": None, "01": "08.07.2026"}
ILK_YAYIN = "19.03.2025"
ALAN_ADI = {
    "firma_adi": "Firma adı", "faaliyet": "Faaliyet alanı", "firma_telefon": "Firma telefonu", "firma_eposta": "Firma e-postası",
    "yetkili_ad": "Yetkilinin adı", "yetkili_unvan": "Yetkilinin görevi", "yetkili_eposta": "Yetkilinin e-postası", "yetkili_telefon": "Yetkilinin telefonu",
}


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
    alanlar: dict[str, str] = field(default_factory=dict)  # kural kodu -> belgede beklenen değer
    uyruk: str | None = None  # yalnızca yabancı kimlik numarasında
    yukleme: str | None = None  # belgenin yüklendiği gün, 2027-06-01


def sonuc(durum: str, mesaj: str | None = None, guven: float = 0.9) -> dict:
    return {"durum": durum, "mesaj": mesaj, "guven": round(guven, 2)}


def agirlastir(k: dict, kod: str, yeni: dict) -> None:
    """Sorunu, kuralın var olan sonucundan ağırsa onun yerine yazar."""
    if kod not in k or AGIRLIK[yeni["durum"]] > AGIRLIK[k[kod]["durum"]]:
        k[kod] = yeni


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
    imza, model = imzalar(s, b, sayfalar[0], goruntu.pdf_yapisi(veri))
    return {"kurallar": k | imza, "metin": metin, "sayfa": len(sayfalar), "model": model}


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
    k = {"belge_turu": belge_turu(s, metin, b.tur)}
    rev, rev_guven = revizyon_oku(s)
    if b.revizyon is None:
        k["form_basligi"] = sonuc(ATLANDI)
    elif rev == b.revizyon or (b.tur == "EK1" and rev in EK1_SURUMLERI):
        k["form_basligi"] = baslik_kutusu(s, rev) if b.tur == "EK1" else sonuc(GECTI)
    elif rev and rev < b.revizyon and rev_guven >= 80:
        k["form_basligi"] = sonuc(KALDI, f"Formun eski sürümünü kullanmışsın (revizyon {rev}, güncel {b.revizyon}). Formu buradan yeniden indir.", 0.8)
    else:
        k["form_basligi"] = sonuc(UYARI, "Formun revizyon numarası okunamadı.", 0.5)
    return k


def belge_turu(s: Sayfa, metin: str, tur: str) -> dict:
    """Madde 0: form numarası, başlıktaki tür ve sağ üstteki "EK-1" yazısı birbirini tutmalı."""
    m = sade(metin).replace(" ", "").replace("o", "0")
    diger = {v: a for a, v in FORM_NO.items()}
    numaralar = {diger[n] for n in re.findall(r"fr\.?(02\d\d)", m) if n in diger}
    if tur == "EK2":
        if tur in numaralar:
            return sonuc(GECTI)
        return sonuc(KALDI, f"Bu belge {FORM_ADI[min(numaralar)]}; senden EK-2 isteniyor.") if numaralar else sonuc(UYARI, "Form numarası okunamadı.", 0.5)

    ust = s.gri.shape[0] * 0.24
    baslik = {t for t, yazi in [("EK1", "FORMU (Yaz stajı)"), ("EK1A", "FORMU (Dönem İçi)")] if any(e[2] < ust for e in s.bul(yazi, 86))}
    kose = {
        "EK1A" if re.fullmatch(r"ek ?1 ?a", sade(w.metin)) else "EK1"
        for w in s.sozcukler if w.y < ust and w.guven >= 80 and re.fullmatch(r"ek ?1 ?a?", sade(w.metin))
    }
    kesin, istenen = numaralar | baslik, FORM_ADI[tur]
    if kesin == {tur}:
        if kose and kose != {tur}:
            return sonuc(UYARI, f"Sağ üst köşede {istenen} yazmıyor gibi duruyor.", 0.5)
        return sonuc(GECTI)
    if len(kesin) > 1:
        return sonuc(KALDI, "Formun numarası ile başlığı birbirini tutmuyor. Formu buradan yeniden indir.")
    if kesin:
        return sonuc(KALDI, f"Bu belge {FORM_ADI[min(kesin)]}; senden {istenen} isteniyor.")
    return sonuc(UYARI, "Formun türü okunamadı.", 0.5)


def hucre_oku(s: Sayfa, etiket: str) -> tuple[str, float, int] | None:
    """Üst bilgi kutusunda etiketin sağındaki hücre: (metin, güven, mürekkep). Etiket bulunamazsa None."""
    e = next((e for e in s.bul(etiket, 82) if e[2] < s.gri.shape[0] * 0.24), None)
    if not e:
        return None
    orta, x0 = (e[2] + e[4]) // 2, e[3] + 12
    hucre = okuma.cizgileri_sil(s.gri)[max(0, orta - 13):orta + 13, x0:x0 + 230]
    if not hucre.size:
        return None
    buyuk = cv2.copyMakeBorder(cv2.resize(hucre, None, fx=3, fy=3, interpolation=cv2.INTER_CUBIC), 30, 30, 30, 30, cv2.BORDER_CONSTANT, value=255)
    w = okuma.ocr(buyuk, 7)
    return " ".join(x.metin for x in w), min((x.guven for x in w), default=0.0), int((hucre < 150).sum())


def baslik_kutusu(s: Sayfa, rev: str) -> dict:
    """Madde 25: EK-1'in başlık kutusu iki geçerli sürümden birinin değerlerini taşımalı."""
    tarih, yayin, sayfa = hucre_oku(s, "Revizyon Tarihi"), hucre_oku(s, "İlk Yayın Tarihi"), hucre_oku(s, "Sayfa No")
    okunan = tarihi_ayikla(tarih[0]) if tarih else None
    olmali = tarihi_ayikla(EK1_SURUMLERI[rev]) if EK1_SURUMLERI[rev] else None
    if tarih and okunan != olmali:
        if olmali is None and tarih[2] >= 60:
            return sonuc(KALDI if okunan else UYARI, f"Revizyon numarası {rev} olan formda revizyon tarihi boş olmalı. Formu buradan yeniden indir.", 0.8)
        if olmali and tarih[2] < 15:
            return sonuc(KALDI, f"Revizyon numarası {rev}, ama revizyon tarihi boş. Formu buradan yeniden indir.", 0.8)
        if olmali and okunan and tarih[1] >= 85:
            return sonuc(KALDI, f"Revizyon tarihi {EK1_SURUMLERI[rev]} olmalı. Başlık kutusu değiştirilmemiş formu kullan.", 0.8)
    y = tarihi_ayikla(yayin[0]) if yayin else None
    if y and yayin[1] >= 85 and y != tarihi_ayikla(ILK_YAYIN):
        return sonuc(KALDI, f"İlk yayın tarihi {ILK_YAYIN} olmalı. Başlık kutusu değiştirilmemiş formu kullan.", 0.8)
    if tarih is None or (olmali and okunan != olmali):
        return sonuc(UYARI, "Başlık kutusundaki revizyon tarihi okunamadı.", 0.5)
    n = re.fullmatch(r"([1-9]) ?/ ?([1-9])", sayfa[0].strip()) if sayfa and sayfa[1] >= 85 else None
    if n and n.groups() != ("1", "1"):
        return sonuc(UYARI, f"Sayfa numarası 1/1 yerine {n[1]}/{n[2]} görünüyor.", 0.6)
    return sonuc(GECTI)


AYLAR = ["ocak", "subat", "mart", "nisan", "mayis", "haziran", "temmuz", "agustos", "eylul", "ekim", "kasim", "aralik"]


def tarihi_ayikla(metin: str) -> date | None:
    """Gün, ay, yıl sırasıyla yazılmış ve takvimde var olan tarih: 03.08.2026, 03/08/2026, 03-08-2026, 3 Ağustos 2026"""
    for m in re.finditer(r"(?<!\d)(\d{1,2})\s*[./-]\s*(\d{1,2})\s*[./-]\s*(20\d\d)(?!\d)", metin):
        try:
            return date(int(m[3]), int(m[2]), int(m[1]))
        except ValueError:
            pass
    m = re.search(r"(?<!\d)(\d{1,2}) (" + "|".join(AYLAR) + r") (20\d\d)(?!\d)", sade(metin))
    try:
        return date(int(m[3]), AYLAR.index(m[2]) + 1, int(m[1])) if m else None
    except ValueError:
        return None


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
    if "@" in deger:  # OCR "@" işaretini "(d" ya da "(0" okuyabiliyor, noktaları da düşürüyor
        harf = lambda x: re.sub(r"[^a-z0-9]", "", sade(x))
        return any(fuzz.partial_ratio(harf(deger.replace("@", a)), harf(metin)) >= 88 for a in ("", "d", "0"))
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
    if b.uyruk and not gecer(metin, b.uyruk):
        agirlastir(k, "tc", sonuc(UYARI, f"Numaranın yanında uyruk ({b.uyruk}) okunamadı.", 0.5))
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
        k["staj_tarihleri"] = sonuc(KALDI, f"Belgedeki staj tarihi başvurunla aynı değil ({farkli[0]} olmalı). Güncel formu indirip yeniden imzalat.", 0.85)
    elif okunan == 2:
        k["staj_tarihleri"] = sonuc(GECTI)
    else:
        k["staj_tarihleri"] = sonuc(UYARI, "Staj tarihleri belgede okunamadı.", 0.5)

    for kod, deger in b.alanlar.items():
        k[kod] = sonuc(GECTI) if gecer(metin, deger) else sonuc(UYARI, f"{ALAN_ADI[kod]} belgede okunamadı ya da farklı.", 0.5)
    return k


def imzalar(s: Sayfa, b: Beklenen, ham, yapi: goruntu.Yapi) -> tuple[dict, dict | None]:
    """Kuralların sonuçları ve görsel dil modeli için görüntülerle ölçümler (EK-2'de modele sorulmaz)"""
    ek2 = b.tur == "EK2"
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
    f = olc.get("firma", [])
    karar("firma_imza", [firma_imzasi(m) for m in f], "Firma yetkilisinin imzası eksik.", "Firma imzası seçilemedi.")
    karar("firma_kase", [firma_kasesi(m, ek2) for m in f], "Firma kaşesi eksik.", "Firma kaşesi seçilemedi.")
    varlik = {kod: dict(x) for kod, x in k.items()}  # ıslaklık eklenmeden önceki sonuç
    belirti = islaklik(s, yer, ham, yapi)
    for kod, x in belirti.items():
        if k[kod]["durum"] != KALDI:  # hiç olmayan imzaya "ıslak değil" denmez
            agirlastir(k, kod, x)
    if ek2:
        return k, None
    k["onay_tarihi"], okunan = onay_tarihi(s, yer.get("ogrenci_tarih"), olc.get("ogrenci_tarih"), b.yukleme)
    return k, {"ust": kesit.ust_goruntu(s), "alt": kesit.alt_goruntu(s, yer), "varlik": varlik, "islaklik": belirti, "tarihler": okunan}


ONAY = {"ogrenci_imza": "Öğrenci imzası", "firma_imza": "Yetkilinin imzası", "firma_kase": "Kaşe"}


def islaklik(s: Sayfa, yer: dict, ham, yapi: goruntu.Yapi) -> dict:
    """Madde 19, 20 ve 22: imza ve kaşe kâğıda atılmış mı, yoksa belgeye resim olarak mı eklenmiş?

    Geri çevirmek için PDF'in kendi yapısı kanıt sayılır. Görüntüden çıkan belirtiler yalnızca uyarıdır.
    """
    k: dict[str, dict] = {}
    kurallari = {"ogrenci_imza": ["ogrenci_imza"], "firma": ["firma_imza", "firma_kase"]}

    def yaz(alan, durum, mesaj, guven):
        for kod in kurallari[alan]:
            agirlastir(k, kod, sonuc(durum, f"{ONAY[kod]} {mesaj}", guven))

    if yapi.resim_orani < 0.3:  # sayfa taranmamış, doğrudan bilgisayardan kaydedilmiş
        for alan in kurallari:
            yaz(alan, KALDI, "ıslak değil: belge taranmamış, bilgisayarda hazırlanmış. Formu yazdır, imzalat, kaşelet ve tara.", 0.95)
        return k
    for alan in kurallari:
        for x0, y0, x1, y1 in yer.get(alan, []):
            if any(e[0] < x1 and e[2] > x0 and e[1] < y1 and e[3] > y0 for e in yapi.ekler):
                yaz(alan, UYARI, "PDF'in içinde ayrı bir resim olarak duruyor; sonradan eklenmiş olabilir.", 0.7)
            elif alanlar.yama_var(s, (x0, y0, x1, y1)):
                yaz(alan, UYARI, "çevresinde zemini kâğıttan farklı bir bölge var; görüntü sonradan eklenmiş olabilir.", 0.6)
    if goruntu.siyah_beyaz(ham):
        neden = "ıslak mı anlaşılamadı: tarama siyah beyaz."
    elif goruntu.taranmamis_gibi(ham):
        neden = "ıslak mı anlaşılamadı: belge kâğıttan taranmış gibi durmuyor."
    else:
        return k
    for alan in kurallari:
        yaz(alan, UYARI, neden, 0.5)
    return k


def onay_tarihi(s: Sayfa, kutular, olculer, yukleme: str | None) -> tuple[dict, list[str]]:
    """Madde 21: öğrencinin onay tarihi yazılmış, geçerli ve yükleme gününden sonra değil. Süre şartına site bakar.

    Tek tek okunan tarihler de döner; site bunları görsel dil modelinin okuduğuyla karşılaştırır.
    """
    if not kutular:
        return sonuc(UYARI, "Öğrenci onayındaki tarih seçilemedi.", 0.4), []
    if olculer[0].miktar < 60:
        return sonuc(KALDI, "Öğrenci onayındaki tarih boş."), []
    x0, y0, x1, y1 = kutular[0]
    kesit = s.gri[y0:y1, x0:x1]
    buyuk = cv2.copyMakeBorder(cv2.resize(kesit, None, fx=2, fy=2, interpolation=cv2.INTER_CUBIC), 20, 20, 20, 20, cv2.BORDER_CONSTANT, value=255)
    yakin = tarihi_ayikla(" ".join(w.metin for w in okuma.ocr(buyuk, 7)))
    genel = tarihi_ayikla(" ".join(w.metin for w in s.sozcukler if w.x < x1 and w.sag > x0 and w.y < y1 and w.alt > y0))
    okunan = sorted({t.isoformat() for t in (yakin, genel) if t})
    # El yazısı kolay yanlış okunur: iki ayrı okuma aynı tarihi vermedikçe karar komisyona kalır.
    if yakin is None or yakin != genel:
        return sonuc(UYARI, "Öğrenci onayındaki tarih okunamadı; el yazısı olabilir. Gözle kontrol et.", 0.4), okunan
    if yukleme and yakin > date.fromisoformat(yukleme):
        return sonuc(KALDI, f"Onay tarihi ({yakin:%d.%m.%Y}) belgenin yüklendiği günden sonra.", 0.8), okunan
    return sonuc(GECTI, None, 0.8), okunan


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
    if m.miktar < 250 or (not ek2 and m.harf <= 4 and m.diger < 300):
        return "YOK"
    return "BELIRSIZ"
