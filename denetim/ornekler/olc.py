"""Denetimin etiketli örneklerdeki başarımını ölçer: python olc.py <tara.py çıktısı>"""
import json
import sys
from collections import Counter
from multiprocessing import Pool
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from denetim.kurallar import Beklenen, denetle  # noqa: E402

KLASOR = Path(sys.argv[1])
ETIKET = json.loads((KLASOR / "etiketler.json").read_text())


def beklenen(e) -> Beklenen:
    v = ETIKET["veri"][e["kisi"]]
    o, f, t = v["veri"]["ogrenci"], v["veri"]["firma"], lambda g: ".".join(reversed(g.split("-")))
    return Beklenen(
        tur=e["tur"], revizyon="02" if e["tur"] == "EK2" else "01", tc=o["tc"], ad_soyad=f"{o['ad']} {o['soyad']}", ogrenci_no=o["ogrenciNo"],
        dogum_tarihi=t(o["dogumTarihi"]), baslangic=t(v["veri"]["baslangic"]), bitis=t(v["bitis"]), yukleme="2027-06-10",
        alanlar={"firma_adi": f["ad"], "firma_telefon": f["telefon"]} | ({} if e["tur"] == "EK2" else {
            "faaliyet": f["faaliyetAlani"], "firma_eposta": f["eposta"], "yetkili_ad": v["veri"]["yetkili"]["adSoyad"], "yetkili_unvan": v["veri"]["yetkili"]["unvan"],
            "yetkili_eposta": v["veri"]["yetkili"]["eposta"], "yetkili_telefon": v["veri"]["yetkili"]["telefon"]}),
    )


def calistir(e):
    return e, denetle((KLASOR / e["dosya"]).read_bytes(), beklenen(e))["kurallar"]


def dogru_durum(kod, e):
    """Örneğin gerçek durumu: True sağlam, False eksik, None bu kural için anlamsız"""
    if kod == "okunaklilik":
        return e["durum"] not in ("bulanik", "kesik")
    if e["durum"] in ("bulanik", "kesik"):
        return None
    if kod in ("firma_imza", "firma_kase", "ogrenci_imza"):
        if kod in e["eksik"]:
            return False
        return e["durum"] != "yapistirma" or (None if kod == "ogrenci_imza" else False)
    if kod == "onay_tarihi":
        return "ogrenci_tarih" not in e["eksik"]
    return True


if __name__ == "__main__":
    with Pool() as p:
        sonuclar = p.map(calistir, ETIKET["ornekler"])
    tablo = {}
    for e, k in sonuclar:
        for kod, s in k.items():
            d = dogru_durum(kod, e)
            if d is None:
                continue
            tablo.setdefault(kod, Counter())[(d, s["durum"])] += 1
            if (d and s["durum"] == "KALDI") or (not d and s["durum"] == "GECTI"):
                print("HATA", e["dosya"], e["tur"], e["durum"], e["tarama"], e["eksik"], kod, s)
    print(f"\n{'kural':14} {'sağlam: geçti/uyarı/kaldı':28} eksik: kaldı/uyarı/geçti")
    for kod, c in tablo.items():
        print(f"{kod:14} {c[True, 'GECTI']:>4} /{c[True, 'UYARI']:>3} /{c[True, 'KALDI']:>3} {'':13} {c[False, 'KALDI']:>4} /{c[False, 'UYARI']:>3} /{c[False, 'GECTI']:>3}")
