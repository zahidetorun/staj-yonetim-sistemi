"use client";

import { useState } from "react";
import { Form, Gonder } from "@/components/form";
import { Planlayici } from "@/components/planlayici";
import { kapsamda, type BasvuruVerisi, type Kapsam } from "@/lib/basvuru";
import type { StajKurallari, TakvimGirdisi } from "@/lib/isgunu";
import { ibanYaz } from "@/lib/kimlik";
import { uzunTarih } from "@/lib/tarih";
import { basvuruKaydet } from "../islemler";

type Ozellikler = {
  id: string | null; ilk: BasvuruVerisi; takvim: TakvimGirdisi[]; kurallar: StajKurallari; bugun: string;
  /** 1 bilgiler, 2 işyeri, 3 yetkili, 4 tarihler. Diğer adımların alanları gizli ama formun içindedir. */
  adim: number;
  /** Komisyonun düzeltilmesini istediği bölümler; boşsa hepsi açık */
  kapsam: string[];
};

export function BasvuruFormu({ id, ilk, takvim, kurallar, bugun, adim, kapsam }: Ozellikler) {
  const [ucretli, setUcretli] = useState(ilk.ucretli);
  const [katki, setKatki] = useState(ilk.devletKatkisi);
  const { firma: f, yetkili: y, ogrenci: o, ek } = ilk;
  const bolum = (n: number, k: Kapsam) => ({ gizli: adim !== n, kapali: !kapsamda(kapsam, k) });

  return (
    <Form eylem={basvuruKaydet.bind(null, id)} className="grid gap-8">
      <Bolum baslik="Bilgilerin" {...bolum(1, "bilgi")}>
        <div className="alan"><span>T.C. kimlik numaran</span><p className="py-2">{o.tc}<span className="ipucu block">Yalnızca sen, komisyon ve SGK girişini yapan staj bürosu görür.</span></p></div>
        <div className="alan"><span>Ad soyad ve öğrenci numarası</span><p className="py-2">{o.ad} {o.soyad}, {o.ogrenciNo}</p></div>
        {o.dogumTarihi ? (
          <div className="alan"><span>Doğum tarihin</span><p className="py-2">{uzunTarih(o.dogumTarihi)}</p></div>
        ) : (
          <Metin ad="dogumTarihi" etiket="Doğum tarihin" ilk={null} tip="date" ipucu="Kaydettikten sonra yalnızca yönetici değiştirebilir" />
        )}
        <Metin ad="telefon" etiket="Cep telefonun" ilk={o.telefon} tip="tel" />
        <Metin ad="oncekiStaj" etiket="Daha önce kabul edilen stajın (varsa)" ilk={o.oncekiStaj} en={100} ipucu="Örneğin: Staj-I, 20 işgünü. Bu sistemde kabul edilen stajı yazma, kendiliğinden eklenir." className="sm:col-span-2" />
      </Bolum>

      <Bolum baslik="İşyeri" {...bolum(2, "isyeri")}>
        <Metin ad="firmaAd" etiket="Firma adı" ilk={f.ad} en={150} />
        <Metin ad="faaliyetAlani" etiket="Faaliyet alanı" ilk={f.faaliyetAlani} en={120} ipucu="Örneğin web yazılımı, gömülü sistemler" />
        <Metin ad="adres" etiket="Adres" ilk={f.adres} en={250} className="sm:col-span-2" />
        <Metin ad="firmaTelefon" etiket="Telefon" ilk={f.telefon} tip="tel" />
        <Metin ad="firmaEposta" etiket="E-posta" ilk={f.eposta} tip="email" />
        <Metin ad="calisanSayisi" etiket="Çalışan sayısı" ilk={f.calisanSayisi} sayi />
        <Metin ad="faks" etiket="Faks (varsa)" ilk={f.faks} tip="tel" />
        <p className="border-l-4 border-fosfor pl-3 sm:col-span-2"><strong>Sorumlu mühendis yoksa o işyerinde staj yapılamaz.</strong> Sorumlu kişi bilgisayar ya da yazılım mühendisi veya ilgili bir alandan mühendis olmalı.</p>
        <Metin ad="muhendisSayisi" etiket="Mühendis sayısı" ilk={f.muhendisSayisi} sayi ipucu="En az bir sorumlu mühendis gerekir" />
        <Metin ad="muhendisAlani" etiket="Mühendislerin alanı" ilk={f.muhendisAlani} en={100} ipucu="Örneğin bilgisayar, yazılım" />
        <Metin ad="sorumluAdSoyad" etiket="Sorumlu mühendisin adı soyadı" ilk={ek.sorumluAdSoyad} en={120} />
        <Metin ad="sorumluUnvan" etiket="Sorumlu mühendisin unvanı" ilk={ek.sorumluUnvan} en={100} ipucu="Örneğin bilgisayar mühendisi" />
        <Secim ad="kamuKurumu" ilk={f.kamuKurumu}>Kamu kurumu</Secim>
        <Secim ad="yurtdisi" ilk={ilk.yurtdisi} ipucu="SGK girişini kendin yaptırırsın.">Staj yurt dışında</Secim>
        <Secim ad="ucretli" ilk={ucretli} degisti={(u) => { setUcretli(u); if (!u) setKatki(false); }} className="sm:col-span-2">İşyeri staj ücreti ödeyecek</Secim>
        {ucretli && (
          <>
            <Metin ad="ucretTutari" etiket="Ödenecek ücret (TL)" ilk={ilk.ucretTutari === null ? null : String(ilk.ucretTutari).replace(".", ",")} ipucu="Örneğin 8500 ya da 8500,50" />
            <Secim ad="devletKatkisi" ilk={katki} degisti={setKatki} ipucu="EK-2 formunu da yüklersin." className="sm:pt-7">İşyeri ücretin bir kısmını devletten isteyecek (EK-2)</Secim>
          </>
        )}
        {ucretli && katki && (
          <>
            <p className="border-l-4 border-fosfor pl-3 sm:col-span-2">Kamu kurumları bu katkıdan yararlanamaz. Ücretin ödendiğini gösteren banka dekontlarını sakla; staj bitince istenir.</p>
            <Metin ad="vergiNo" etiket="Firma vergi numarası" ilk={f.vergiNo} sayi />
            <Metin ad="vergiDairesi" etiket="Vergi dairesi" ilk={f.vergiDairesi} en={100} />
            <Metin ad="sgkNo" etiket="Firma SGK işyeri sicil numarası" ilk={f.sgkNo} en={40} />
            <Metin ad="bankaAdi" etiket="Firma bankası ve şubesi" ilk={f.bankaAdi} en={120} />
            <Metin ad="iban" etiket="Firma IBAN" ilk={f.iban && ibanYaz(f.iban)} ipucu="Öğrencinin değil, firmanın hesabı. Şifrelenerek saklanır." className="sm:col-span-2" />
          </>
        )}
      </Bolum>

      <Bolum baslik="Formu imzalayacak yetkili" {...bolum(3, "yetkili")}>
        <Metin ad="yetkiliAdSoyad" etiket="Adı soyadı" ilk={y.adSoyad} en={120} />
        <Metin ad="yetkiliUnvan" etiket="Unvanı" ilk={y.unvan} en={100} />
        <Metin ad="yetkiliEposta" etiket="E-posta" ilk={y.eposta} tip="email" />
        <Metin ad="yetkiliTelefon" etiket="Telefon" ilk={y.telefon} tip="tel" />
      </Bolum>

      <fieldset hidden={adim !== 4} disabled={!kapsamda(kapsam, "tarih")} className="min-w-0 disabled:opacity-60">
        <h2 className="text-2xl">Staj tarihleri</h2>
        {!kapsamda(kapsam, "tarih") && <Kilitli />}
        <label className="alan my-4 max-w-xs"><span>Hangi staj?</span>
          <select className="girdi" name="tur" defaultValue={ilk.tur}><option value="STAJ_I">Staj-I</option><option value="STAJ_II">Staj-II</option></select>
        </label>
        <Planlayici
          takvim={takvim} kurallar={kurallar} bugun={bugun} ilkBaslangic={ilk.baslangic ?? ""}
          ilk={{ donem: ilk.donem, cumartesi: ilk.cumartesiDahil, haftaGunleri: ilk.haftaGunleri, gunSayisi: ilk.gunSayisi, gerekce: ek.gerekce, dersDurumu: ek.dersDurumu, dersGunleri: ek.dersGunleri }}
        />
      </fieldset>

      <input type="hidden" name="adim" value={adim} />
      <div>
        <Gonder>{adim === 4 ? "Kaydet ve forma geç" : "Kaydet ve devam et"}</Gonder>
        <p className="ipucu mt-2">Yazdıkların taslak olarak kaydedilir. Boş bırakıp sonra tamamlayabilirsin.</p>
      </div>
    </Form>
  );
}

const Kilitli = () => <p className="mt-2 border-l-4 border-lacivert pl-3">Komisyon bu bölümde düzeltme istemedi; değiştiremezsin.</p>;

function Bolum({ baslik, gizli, kapali, children }: { baslik: string; gizli: boolean; kapali: boolean; children: React.ReactNode }) {
  return (
    <fieldset hidden={gizli} disabled={kapali} className="min-w-0 disabled:opacity-60">
      <h2 className="text-2xl">{baslik}</h2>
      {kapali && <Kilitli />}
      <div className="sayfa mt-4 grid gap-x-6 gap-y-5 p-5 sm:grid-cols-2 sm:p-6">{children}</div>
    </fieldset>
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
