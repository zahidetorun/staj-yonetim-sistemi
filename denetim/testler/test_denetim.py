"""Zor durumlar. Örnek formlar için önce:
npx tsx denetim/ornekler/formlar.ts <klasör> && (cd <klasör> && soffice --headless --convert-to pdf *.docx)
ORNEK_KLASORU=<klasör> python -m pytest
"""
import json
import os
import random
import sys
from pathlib import Path

import cv2
import numpy as np
import pytest

KOK = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(KOK), str(KOK / "ornekler")]
import tara  # noqa: E402
from denetim.goruntu import OkunamayanDosya  # noqa: E402
from denetim.kurallar import Beklenen, denetle, tc_gecerli  # noqa: E402

KLASOR = Path(os.environ.get("ORNEK_KLASORU", "yok"))
pytestmark = pytest.mark.skipif(not KLASOR.exists(), reason="ORNEK_KLASORU verilmedi")
ters = lambda g: ".".join(reversed(g.split("-")))


def beklenen(i=0, **ek):
    v = json.loads((KLASOR / "veri.json").read_text())[i]
    o = v["veri"]["ogrenci"]
    d = dict(tur="EK1A" if i % 2 else "EK1", revizyon="01", tc=o["tc"], ad_soyad=f"{o['ad']} {o['soyad']}", ogrenci_no=o["ogrenciNo"], dogum_tarihi=ters(o["dogumTarihi"]),
             baslangic=ters(v["veri"]["baslangic"]), bitis=ters(v["bitis"]), alanlar={"Firma adı": v["veri"]["firma"]["ad"]})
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


def test_hic_imzalanmamis():
    d = durumlar(jpg(form(eksik=tara.EKSIKLER)), beklenen())
    assert (d["ogrenci_imza"], d["firma_imza"], d["firma_kase"]) == ("KALDI",) * 3


@pytest.mark.parametrize("donus", [cv2.ROTATE_90_CLOCKWISE, cv2.ROTATE_180, cv2.ROTATE_90_COUNTERCLOCKWISE])
def test_ters_taranmis(donus):
    d = durumlar(jpg(cv2.rotate(form(), donus)), beklenen())
    assert d["tc"] == "GECTI" and "KALDI" not in d.values()


def test_baska_ogrencinin_formu():
    assert durumlar(jpg(form(2)), beklenen(0))["tc"] == "KALDI"


def test_yanlis_form():
    assert durumlar(jpg(form(1)), beklenen(1, tur="EK1"))["form_turu"] == "KALDI"
    assert durumlar(jpg(form(0, ek2=True)), beklenen(0))["form_turu"] == "KALDI"


def test_eski_revizyon():
    assert durumlar(jpg(form()), beklenen(revizyon="02"))["sablon"] == "KALDI"


def test_tarih_degismis():
    assert durumlar(jpg(form()), beklenen(baslangic="12.07.2027", bitis="09.08.2027"))["belge_tarihi"] == "KALDI"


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
