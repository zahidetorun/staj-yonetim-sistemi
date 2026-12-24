"""Zor durumlar. Örnek formlar için önce:
npx tsx denetim/ornekler/formlar.ts <klasör> && (cd <klasör> && soffice --headless --convert-to pdf *.docx)
ORNEK_KLASORU=<klasör> python -m pytest
"""
import io
import json
import os
import random
import sys
from datetime import date
from pathlib import Path

import cv2
import numpy as np
import pypdfium2 as pdfium
import pytest

KOK = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(KOK), str(KOK / "ornekler")]
import tara  # noqa: E402
from denetim import kurallar  # noqa: E402
from denetim.goruntu import OkunamayanDosya  # noqa: E402
from denetim.kurallar import Beklenen, denetle, tarihi_ayikla, tc_gecerli  # noqa: E402

KLASOR = Path(os.environ.get("ORNEK_KLASORU", "yok"))
pytestmark = pytest.mark.skipif(not KLASOR.exists(), reason="ORNEK_KLASORU verilmedi")
ters = lambda g: ".".join(reversed(g.split("-")))


def beklenen(i=0, **ek):
    v = json.loads((KLASOR / "veri.json").read_text())[i]
    o = v["veri"]["ogrenci"]
    d = dict(tur="EK1A" if i % 2 else "EK1", revizyon="01", tc=o["tc"], ad_soyad=f"{o['ad']} {o['soyad']}", ogrenci_no=o["ogrenciNo"], dogum_tarihi=ters(o["dogumTarihi"]),
             baslangic=ters(v["veri"]["baslangic"]), bitis=ters(v["bitis"]), alanlar={"firma_adi": v["veri"]["firma"]["ad"]})
    return Beklenen(**(d | ek))


def form(i=0, eksik=(), tohum=1, ek2=False):
    s, img = tara.sayfa(KLASOR / (f"ek2_{i}.pdf" if ek2 else f"kabul{i}.pdf"))
    tara.imzala(img, s, random.Random(tohum), ek2, "Örnek Yazılım", list(eksik))
    return img


def jpg(img):
    return cv2.imencode(".jpg", img)[1].tobytes()


def durumlar(veri, b):
    return {k: v["durum"] for k, v in denetle(veri, b)["kurallar"].items()}


def test_saglam_form_gecer():
    assert "KALDI" not in durumlar(jpg(form()), beklenen()).values()


def test_modele_giden_olcumler():
    """Site bu biçimi bekler: her ölçüm durum, mesaj ve güven taşır (src/lib/denetim/servis.ts)"""
    m = denetle(jpg(form(eksik=["firma_kase"])), beklenen())["model"]
    assert set(m) == {"ust", "alt", "varlik", "islaklik", "tarihler"}
    assert set(m["varlik"]) == {"ogrenci_imza", "firma_imza", "firma_kase"}
    for x in [*m["varlik"].values(), *m["islaklik"].values()]:
        assert set(x) == {"durum", "mesaj", "guven"}
    assert m["varlik"]["firma_kase"]["durum"] != "GECTI"


def test_imza_etikete_yapisik():
    """İmza "İmza:" yazısına bitişikse OCR ikisini tek sözcük sanabilir; imza yine de eksik sayılmaz."""
    for tohum in range(1, 9):
        s, img = tara.sayfa(KLASOR / "kabul0.pdf")
        r = random.Random(tohum)
        tara.imzala(img, s, r, False, "Örnek Yazılım", ["ogrenci_imza"])
        a = min(tara.konumlar(s, "İmza:"), key=lambda k: k[0])
        tara.bas(img, tara.MAVI, tara.imza(r, 190, 75), a[2] - 8, a[1] - 40)
        assert durumlar(jpg(img), beklenen())["ogrenci_imza"] != "KALDI", tohum


def test_hic_imzalanmamis():
    d = durumlar(jpg(form(eksik=tara.EKSIKLER)), beklenen())
    assert (d["ogrenci_imza"], d["firma_imza"], d["firma_kase"], d["onay_tarihi"]) == ("KALDI",) * 4


@pytest.mark.parametrize("donus", [cv2.ROTATE_90_CLOCKWISE, cv2.ROTATE_180, cv2.ROTATE_90_COUNTERCLOCKWISE])
def test_ters_taranmis(donus):
    d = durumlar(jpg(cv2.rotate(form(), donus)), beklenen())
    assert d["tc"] == "GECTI" and "KALDI" not in d.values()


def test_baska_ogrencinin_formu():
    assert durumlar(jpg(form(2)), beklenen(0))["tc"] == "KALDI"


def test_yanlis_form():
    assert durumlar(jpg(form(1)), beklenen(1, tur="EK1"))["belge_turu"] == "KALDI"
    assert durumlar(jpg(form(0, ek2=True)), beklenen(0))["belge_turu"] == "KALDI"


def test_eski_revizyon():
    assert durumlar(jpg(form(1)), beklenen(1, revizyon="02"))["form_basligi"] == "KALDI"


def resimli_pdf(taban, imzali, bos):
    """Bilgisayardan kaydedilmiş form ya da imzasız taramanın üstüne imza ve kaşe resimleri yapıştırılmış PDF"""
    if isinstance(taban, Path):
        belge = pdfium.PdfDocument(taban)
        sayfa = belge[0]
    else:
        belge = pdfium.PdfDocument.new()
        sayfa = belge.new_page(595, 842)
        resim_koy(belge, sayfa, taban, (0, 0, taban.shape[1], taban.shape[0]), taban.shape)
    fark = cv2.dilate((cv2.absdiff(imzali, bos).max(axis=2) > 8).astype(np.uint8), np.ones((25, 25)))
    for c in cv2.findContours(fark, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)[0]:
        x, y, g, h = cv2.boundingRect(c)
        resim_koy(belge, sayfa, imzali[y:y + h, x:x + g], (x, y, g, h), imzali.shape)
    sayfa.gen_content()
    cikti = io.BytesIO()
    belge.save(cikti)
    return cikti.getvalue()


def resim_koy(belge, sayfa, img, kutu, boy):
    x, y, g, h = kutu
    kx, ky = sayfa.get_width() / boy[1], sayfa.get_height() / boy[0]
    r = pdfium.PdfImage.new(belge)
    r.load_jpeg(io.BytesIO(jpg(img)), inline=True)
    r.set_matrix(pdfium.PdfMatrix(g * kx, 0, 0, h * ky, x * kx, sayfa.get_height() - (y + h) * ky))
    sayfa.insert_obj(r)


ISLAK = ("ogrenci_imza", "firma_imza", "firma_kase")


def test_bilgisayarda_imzalanmis_form_geri_doner():
    imzali, bos = form(), form(eksik=tara.EKSIKLER)
    k = denetle(resimli_pdf(KLASOR / "kabul0.pdf", imzali, bos), beklenen())["kurallar"]
    assert all(k[x]["durum"] == "KALDI" and "taranmamış" in k[x]["mesaj"] for x in ISLAK)


def test_taramaya_yapistirilmis_imza_uyarir():
    imzali, bos = form(), form(eksik=tara.EKSIKLER)
    k = denetle(resimli_pdf(bos, imzali, bos), beklenen())["kurallar"]
    assert all(k[x]["durum"] == "UYARI" and "ayrı bir resim" in k[x]["mesaj"] for x in ISLAK)


def test_onay_tarihi_yuklemeden_sonra(monkeypatch):
    monkeypatch.setattr(kurallar, "tarihi_ayikla", lambda _: date(2027, 6, 10))
    olcu = kurallar.alanlar.Murekkep(miktar=500, hat=0, harf=5, diger=0)
    s = kurallar.oku(form())
    tarih = lambda gun: kurallar.onay_tarihi(s, [(100, 100, 400, 200)], [olcu], gun)[0]["durum"]
    assert (tarih("2027-06-09"), tarih("2027-06-10")) == ("KALDI", "GECTI")


@pytest.mark.parametrize("rev,hucre,durum", [
    ("00", ("", 0.0, 0), "GECTI"), ("00", ("08.07.2026", 95.0, 400), "KALDI"),
    ("01", ("08.07.2026", 95.0, 400), "GECTI"), ("01", ("", 0.0, 0), "KALDI"), ("01", ("09.07.2026", 95.0, 400), "KALDI"), ("01", ("0B.O7", 40.0, 400), "UYARI"),
])
def test_baslik_kutusu(monkeypatch, rev, hucre, durum):
    hucreler = {"Revizyon Tarihi": hucre, "İlk Yayın Tarihi": ("19.03.2025", 95.0, 400), "Sayfa No": ("1/1", 95.0, 90)}
    monkeypatch.setattr(kurallar, "hucre_oku", lambda _, etiket: hucreler[etiket])
    assert kurallar.baslik_kutusu(None, rev)["durum"] == durum


def test_tarihi_ayikla():
    for t in ("03.08.2026", "03/08/2026", "03-08-2026", "3 Ağustos 2026"):
        assert tarihi_ayikla(t) == date(2026, 8, 3)
    for t in ("31.02.2026", "2026", "12.13.2026", ""):
        assert tarihi_ayikla(t) is None


def test_tarih_degismis():
    assert durumlar(jpg(form()), beklenen(baslangic="12.07.2027", bitis="09.08.2027"))["staj_tarihleri"] == "KALDI"


def test_ilgisiz_belgeler():
    assert durumlar(jpg(np.full((2339, 1654, 3), 255, np.uint8)), beklenen()) == {"okunaklilik": "KALDI"}
    assert durumlar(jpg(np.random.default_rng(1).integers(0, 255, (1200, 900, 3), np.uint8)), beklenen()) == {"okunaklilik": "KALDI"}
    yonerge = KOK.parent / "public/belgeler/staj-yonergesi.pdf"
    assert durumlar(yonerge.read_bytes(), beklenen()) == {"okunaklilik": "KALDI"}


def test_bozuk_dosya():
    for veri in (b"%PDF-1.7 bozuk %%EOF", b"\xff\xd8\xff bozuk", b"\x89PNG\r\n\x1a\n"):
        with pytest.raises(OkunamayanDosya):
            denetle(veri, beklenen())


def test_dusuk_cozunurluk():
    d = durumlar(jpg(cv2.resize(form(), None, fx=0.6, fy=0.6, interpolation=cv2.INTER_AREA)), beklenen())
    assert "KALDI" not in d.values()


def test_servis_anahtar_ister(monkeypatch):
    from fastapi.testclient import TestClient

    from denetim.uygulama import uygulama

    c = TestClient(uygulama)
    istek = lambda **h: c.post("/denetle", files={"dosya": b"x"}, data={"beklenen": "{}"}, headers=h).status_code
    monkeypatch.delenv("SERVIS_ANAHTARI", raising=False)
    assert istek() == 401
    monkeypatch.setenv("SERVIS_ANAHTARI", "k" * 32)
    assert istek(**{"X-Servis-Anahtari": "yanlis"}) == 401
    assert istek(**{"X-Servis-Anahtari": "k" * 32}) == 422


def test_tc():
    assert tc_gecerli("10000000146") and not tc_gecerli("10000000147")
