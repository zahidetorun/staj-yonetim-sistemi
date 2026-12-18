"use client";

import { useState } from "react";
import { Form, Gonder } from "@/components/form";
import { Planlayici } from "@/components/planlayici";
import type { BasvuruVerisi } from "@/lib/basvuru";
import type { StajKurallari, TakvimGirdisi } from "@/lib/isgunu";
import { ibanYaz } from "@/lib/kimlik";
import { uzunTarih } from "@/lib/tarih";
import { basvuruKaydet } from "../islemler";

type Ozellikler = { id: string | null; ilk: BasvuruVerisi; takvim: TakvimGirdisi[]; kurallar: StajKurallari; bugun: string };

export function BasvuruFormu({ id, ilk, takvim, kurallar, bugun }: Ozellikler) {
  const [ucretli, setUcretli] = useState(ilk.ucretli);
  const [katki, setKatki] = useState(ilk.devletKatkisi);
  const { firma: f, yetkili: y, ogrenci: o } = ilk;

  return (
    <Form eylem={basvuruKaydet.bind(null, id)} className="grid gap-10">
      <section>
        <h2 className="text-2xl">Staj ve tarihler</h2>
        <div className="my-4 grid max-w-2xl gap-4 sm:grid-cols-2">
          <label className="alan"><span>Hangi staj?</span>
            <select className="girdi" name="tur" defaultValue={ilk.tur}><option value="STAJ_I">Staj-I</option><option value="STAJ_II">Staj-II</option></select>
          </label>
          <Secim ad="yurtdisi" ilk={ilk.yurtdisi} ipucu="SGK girişini kendin yaptırırsın." className="sm:pt-7">Yurtdışında yapacağım</Secim>
        </div>
        <Planlayici
          takvim={takvim} kurallar={kurallar} bugun={bugun} ilkBaslangic={ilk.baslangic ?? ""}
          ilk={{ donem: ilk.donem, cumartesi: ilk.cumartesiDahil, haftaGunleri: ilk.haftaGunleri }}
        />
      </section>

      <Bolum baslik="Sen">
        <Metin ad="telefon" etiket="Telefonun" ilk={o.telefon} tip="tel" />
        {o.dogumTarihi ? (
          <div className="alan"><span>Doğum tarihin</span><p className="py-2">{uzunTarih(o.dogumTarihi)}</p></div>
        ) : (
          <Metin ad="dogumTarihi" etiket="Doğum tarihin" ilk={null} tip="date" ipucu="Kaydettikten sonra yalnızca yönetici değiştirebilir" />
        )}
      </Bolum>

      <Bolum baslik="Firma">
        <Metin ad="firmaAd" etiket="Firma adı" ilk={f.ad} en={150} />
        <Metin ad="faaliyetAlani" etiket="Faaliyet alanı" ilk={f.faaliyetAlani} en={120} ipucu="Örneğin web yazılımı, gömülü sistemler" />
        <Metin ad="adres" etiket="Adres" ilk={f.adres} en={250} className="sm:col-span-2" />
        <Metin ad="firmaTelefon" etiket="Telefon" ilk={f.telefon} tip="tel" />
        <Metin ad="firmaEposta" etiket="E-posta" ilk={f.eposta} tip="email" />
        <Metin ad="calisanSayisi" etiket="Çalışan sayısı" ilk={f.calisanSayisi} sayi />
        <Metin ad="faks" etiket="Faks (varsa)" ilk={f.faks} tip="tel" />
        <Metin ad="muhendisSayisi" etiket="Mühendis sayısı" ilk={f.muhendisSayisi} sayi ipucu="En az bir sorumlu mühendis gerekir" />
        <Metin ad="muhendisAlani" etiket="Mühendislerin alanı" ilk={f.muhendisAlani} en={100} ipucu="Örneğin bilgisayar, yazılım" />
        <Secim ad="kamuKurumu" ilk={f.kamuKurumu}>Kamu kurumu</Secim>
      </Bolum>

      <Bolum baslik="Formu imzalayacak yetkili">
        <Metin ad="yetkiliAdSoyad" etiket="Adı soyadı" ilk={y.adSoyad} en={120} />
        <Metin ad="yetkiliUnvan" etiket="Görevi" ilk={y.unvan} en={100} />
        <Metin ad="yetkiliEposta" etiket="E-posta" ilk={y.eposta} tip="email" />
        <Metin ad="yetkiliTelefon" etiket="Telefon" ilk={y.telefon} tip="tel" />
      </Bolum>

      <Bolum baslik="Ücret">
        <Secim ad="ucretli" ilk={ucretli} degisti={(u) => { setUcretli(u); setKatki(u); }} className="sm:col-span-2">Firma bana ücret ödeyecek</Secim>
        {ucretli && (
          <>
            <Metin ad="ucretTutari" etiket="Ücret (TL)" ilk={ilk.ucretTutari === null ? null : String(ilk.ucretTutari).replace(".", ",")} ipucu="Örneğin 8500 ya da 8500,50" />
            <Secim ad="devletKatkisi" ilk={katki} degisti={setKatki} ipucu="EK-2 de yüklersin. Firma katkı istemeyecekse ya da kamu kurumuysa işareti kaldır." className="sm:pt-7">
              Firma ücretin bir kısmını işsizlik fonundan isteyecek
            </Secim>
          </>
        )}
        {ucretli && katki && (
          <>
            <Metin ad="vergiNo" etiket="Firma vergi numarası" ilk={f.vergiNo} sayi />
            <Metin ad="vergiDairesi" etiket="Vergi dairesi" ilk={f.vergiDairesi} en={100} />
            <Metin ad="sgkNo" etiket="Firma SGK işyeri numarası" ilk={f.sgkNo} en={40} />
            <Metin ad="bankaAdi" etiket="Firma bankası ve şubesi" ilk={f.bankaAdi} en={120} />
            <Metin ad="iban" etiket="Firma IBAN" ilk={f.iban && ibanYaz(f.iban)} ipucu="Öğrencinin değil, firmanın hesabı. Şifrelenerek saklanır." className="sm:col-span-2" />
          </>
        )}
      </Bolum>

      <div>
        <Gonder>Kaydet ve belgelere geç</Gonder>
        <p className="ipucu mt-2">Yarım bırakabilirsin; eksikleri sonraki ekranda gösteririz.</p>
      </div>
    </Form>
  );
}

function Bolum({ baslik, children }: { baslik: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="text-2xl">{baslik}</h2>
      <div className="sayfa mt-4 grid gap-x-6 gap-y-5 p-5 sm:grid-cols-2 sm:p-6">{children}</div>
    </section>
  );
}

function Metin(p: { ad: string; etiket: string; ilk: string | number | null; tip?: string; en?: number; sayi?: boolean; ipucu?: string; className?: string }) {
  return (
    <label className={`alan ${p.className ?? ""}`}>
      <span>{p.etiket}</span>
      <input className="girdi" name={p.ad} type={p.tip ?? "text"} inputMode={p.sayi ? "numeric" : undefined} maxLength={p.en} defaultValue={p.ilk ?? ""} autoComplete="off" />
      {p.ipucu && <span className="ipucu">{p.ipucu}</span>}
    </label>
  );
}

function Secim(p: { ad: string; ilk: boolean; degisti?: (b: boolean) => void; ipucu?: string; className?: string; children: React.ReactNode }) {
  return (
    <label className={`flex items-start gap-2.5 self-start ${p.className ?? ""}`}>
      <input type="checkbox" name={p.ad} className="mt-1 size-4.5 shrink-0 accent-lacivert" defaultChecked={p.ilk} onChange={(e) => p.degisti?.(e.target.checked)} />
      <span>{p.children}{p.ipucu && <span className="ipucu block">{p.ipucu}</span>}</span>
    </label>
  );
}
