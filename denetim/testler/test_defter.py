"""Defter okuma. Şablon için: soffice --headless --convert-to pdf public/belgeler/staj-defteri-sayfasi.docx → ORNEK_KLASORU içine"""
import os
import sys
from pathlib import Path

import pytest

KOK = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(KOK), str(KOK / "ornekler")]
import defter as uretici  # noqa: E402
from denetim import defter  # noqa: E402
from denetim.goruntu import OkunamayanDosya  # noqa: E402

SABLON = Path(os.environ.get("ORNEK_KLASORU", "yok")) / "staj-defteri-sayfasi.pdf"
gorsel = pytest.mark.skipif(not SABLON.exists(), reason="ORNEK_KLASORU verilmedi")


def sayfa(metin="", **ek):
    return dict(metin=metin, konu=None, imza=True, tarih="2026-11-09", sablon=True, sozcuk=len(metin.split()), guven=90.0, karekod=[]) | ek


@gorsel
def test_gercekci_defter(tmp_path):
    yol = tmp_path / "d.pdf"
    uretici.uret(SABLON, yol, gun=8, imzasiz=[3], kopya=[6], vlog="https://video.ornek.test/v", tohum=11)
    r = defter.oku(yol.read_bytes(), 8)
    assert (r["sayfaSayisi"], r["gunlukSayfa"], r["imzasiz"], r["benzer"]) == (10, 8, [4], [7])
    assert r["karekodlar"] == ["https://video.ornek.test/v"] and not r["tarihsiz"]
    assert "Kaşe" not in r["ozet"] and len(r["ozet"].split()) > 60 and "Veritabanı tasarımı" in r["konular"]


def test_el_yazisi_puanlanmaz():
    r = defter.degerlendir([sayfa("a b c", guven=35.0)] * 20, 20)
    assert r["elYazisi"] and r["puan"] is None and r["ozet"] == ""


def test_bos_defter():
    r = defter.degerlendir([sayfa(sablon=False, imza=None)], 20)
    assert r["gunlukSayfa"] == 0 and r["puan"] is None


def test_eksik_gun_puani_dusurur():
    m = "Bugün veritabanı tablolarını çizdim ve ilişkileri denedim. " * 12
    tam = defter.degerlendir([sayfa(f"{m} {i} {'x' * i * 7}") for i in range(20)], 20)["puan"]
    yarim = defter.degerlendir([sayfa(f"{m} {i} {'x' * i * 7}") for i in range(10)], 20)["puan"]
    assert yarim < tam


def test_kalip_cumleler_ozete_girmez():
    kalip = "Günün sonunda yaptığım bütün değişiklikleri depoya gönderdim."
    ozgun = ["Sipariş tablosu için yeni bir indeks oluşturup ölçtüm.", "React ile müşteri listesini ekrana getiren bileşeni yazdım.", "Docker imajını çok aşamalı derleme ile epey küçülttüm.", "Giriş ekranında şifre denemelerine bir sınır koydum."]
    o = defter.ozetle([f"{c} {kalip}" for c in ozgun])
    assert kalip not in o and "indeks" in o


@pytest.mark.parametrize("veri", [b"%PDF-1.7 bozuk", b"merhaba"])
def test_bozuk(veri):
    with pytest.raises(OkunamayanDosya):
        defter.oku(veri, 20)
