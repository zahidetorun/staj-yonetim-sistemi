"""Yalnızca sitenin eriştiği iç servis. Hiçbir dosyayı ya da sonucu saklamaz."""
import hmac
import logging
import os
from datetime import date
from typing import Annotated

from fastapi import Depends, FastAPI, File, Form, Header, HTTPException, UploadFile
from pydantic import BaseModel, ValidationError

from . import defter as defter_
from .goruntu import OkunamayanDosya
from .kurallar import KALDI, Beklenen, denetle, sonuc

EN_BUYUK = 10 * 1024 * 1024
EN_BUYUK_DEFTER = 40 * 1024 * 1024
kayit = logging.getLogger("denetim")
uygulama = FastAPI(title="SYS belge denetimi", docs_url=None, redoc_url=None, openapi_url=None)


def yetki(x_servis_anahtari: Annotated[str, Header()] = ""):
    anahtar = os.environ.get("SERVIS_ANAHTARI", "")
    if len(anahtar) < 24 or not hmac.compare_digest(anahtar.encode(), x_servis_anahtari.encode()):
        raise HTTPException(401)


class BeklenenGirdisi(BaseModel):
    tur: str
    revizyon: str | None
    tc: str
    ad_soyad: str
    ogrenci_no: str
    dogum_tarihi: str
    baslangic: str
    bitis: str
    alanlar: dict[str, str] = {}
    uyruk: str | None = None
    yukleme: date | None = None


@uygulama.get("/saglik")
def saglik():
    return {"durum": "hazir"}


# "async" değil: OCR işlemciyi meşgul eder, FastAPI bunu iş parçacığında çalıştırır.
@uygulama.post("/denetle", dependencies=[Depends(yetki)])
def denetle_ucu(dosya: Annotated[UploadFile, File()], beklenen: Annotated[str, Form()]):
    try:
        b = BeklenenGirdisi.model_validate_json(beklenen)
    except ValidationError:
        raise HTTPException(422, "Beklenen bilgiler hatalı.") from None
    if b.tur not in ("EK1", "EK1A", "EK2"):
        raise HTTPException(422, "Belge türü tanınmadı.")
    veri = dosya.file.read(EN_BUYUK + 1)
    if len(veri) > EN_BUYUK:
        raise HTTPException(413)
    try:
        return denetle(veri, Beklenen(**b.model_dump(mode="json")))
    except OkunamayanDosya as e:
        return {"kurallar": {"okunaklilik": sonuc(KALDI, f"{e} Yeniden tarayıp yükle.")}, "metin": "", "sayfa": 0}
    except Exception:
        # Belge içeriği ya da kişisel veri günlüğe yazılmaz.
        kayit.exception("Denetim başarısız")
        raise HTTPException(500) from None


@uygulama.post("/defter", dependencies=[Depends(yetki)])
def defter_ucu(dosya: Annotated[UploadFile, File()], gun: Annotated[int, Form(ge=1, le=90)]):
    veri = dosya.file.read(EN_BUYUK_DEFTER + 1)
    if len(veri) > EN_BUYUK_DEFTER:
        raise HTTPException(413)
    try:
        return defter_.oku(veri, gun)
    except OkunamayanDosya as e:
        return {"okunamadi": str(e)}
    except Exception:
        kayit.exception("Defter okunamadı")
        raise HTTPException(500) from None
