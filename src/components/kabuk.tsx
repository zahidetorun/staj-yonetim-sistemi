import Link from "next/link";
import { cikisYap } from "@/app/giris/islemler";
import { okunmamisSayisi } from "@/lib/bildirim";
import { geminiVar } from "@/lib/denetim/dil-modeli";
import { DURUMLAR, type Durum } from "@/lib/durum";
import { ROL_BILGISI, type Rol } from "@/lib/roller";
import { bugun, uzunTarih } from "@/lib/tarih";
import { Sohbet } from "./sohbet";
import { Menu, type MenuOgesi } from "./menu";
import { Amblem, KarsilamaCizimi } from "./resim";
import { Simge } from "./simge";

const MENULER: Record<Rol, MenuOgesi[]> = {
  OGRENCI: [
    { ad: "Ana sayfa", yol: "/ogrenci", simge: "ev" },
    { ad: "Staj planla", yol: "/ogrenci/planla", simge: "takvim" },
    { ad: "Soru cevap", yol: "/ogrenci/sorular", simge: "soru" },
    { ad: "Adımlar ve formlar", yol: "/ogrenci/rehber", simge: "rehber" },
    { ad: "Bilgilerim", yol: "/ogrenci/bilgiler", simge: "kisi" },
  ],
  KOMISYON: [
    { ad: "Ana sayfa", yol: "/komisyon", simge: "ev" },
    { ad: "Başvurular", yol: "/komisyon/basvurular", simge: "dosya" },
    { ad: "Büroya gönder", yol: "/komisyon/gonderim", simge: "gonder" },
    { ad: "Sicil arşivi", yol: "/komisyon/arsiv", simge: "kilit" },
    { ad: "Takvim", yol: "/komisyon/takvim", simge: "takvim" },
    { ad: "Öğrenci soruları", yol: "/komisyon/sorular", simge: "soru" },
  ],
  DANISMAN: [{ ad: "Ana sayfa", yol: "/danisman", simge: "ev" }],
  BURO: [{ ad: "Ana sayfa", yol: "/buro", simge: "ev" }],
  YONETICI: [
    { ad: "Ana sayfa", yol: "/yonetim", simge: "ev" },
    { ad: "Kullanıcılar", yol: "/yonetim/kullanicilar", simge: "kisiler" },
    { ad: "Staj kuralları", yol: "/yonetim/ayarlar", simge: "ayar" },
    { ad: "Takvim", yol: "/yonetim/takvim", simge: "takvim" },
    { ad: "Belge denetimi", yol: "/yonetim/denetim", simge: "kalkan" },
    { ad: "Chatbot SSS", yol: "/yonetim/sss", simge: "soru" },
    { ad: "Bildirim kanalları", yol: "/yonetim/kanallar", simge: "gonder" },
    { ad: "Erişim kaydı", yol: "/yonetim/kayitlar", simge: "liste" },
  ],
};

const BASKANLIK: MenuOgesi = { ad: "Başkanlık", yol: "/komisyon/baskan", simge: "ayar" };

type Kisi = { id: string; ad: string; soyad: string; rol: Rol; baskan?: boolean };

export async function Kabuk({ kullanici: k, children }: { kullanici: Kisi; children: React.ReactNode }) {
  const okunmamis = await okunmamisSayisi(k.id);
  return (
    <div className="levha grid content-start gap-5 p-3 lg:grid-cols-[14.5rem_minmax(0,1fr)] lg:gap-8 lg:p-5">
      <aside className="yan-menu min-w-0 p-3 lg:sticky lg:top-5 lg:flex lg:h-[calc(100dvh-5rem)] lg:flex-col lg:overflow-y-auto lg:p-4">
        <Link href="/" className="mb-3 flex items-center gap-3 rounded-xl font-semibold focus-visible:outline-white lg:mt-3 lg:mb-8 lg:grid lg:justify-items-center lg:text-center">
          <span className="lg:hidden"><Amblem boy={40} /></span><span className="hidden lg:block"><Amblem boy={72} /></span>
          Staj Yönetim Sistemi
        </Link>
        <nav aria-label="Panel menüsü">
          <Menu ogeler={[...MENULER[k.rol], ...(k.rol === "KOMISYON" && k.baskan ? [BASKANLIK] : []), { ad: "Bildirimler", yol: "/bildirimler", simge: "zil", sayi: okunmamis }]} />
        </nav>
        <div className="mt-2 flex gap-1 lg:mt-auto lg:grid lg:pt-6">
          <Link href="/sifre" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-[#c3cbe8] hover:bg-white/8 hover:text-white focus-visible:outline-white"><Simge ad="kilit" />Şifre değiştir</Link>
          <form action={cikisYap}><button className="flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-[#c3cbe8] hover:bg-white/8 hover:text-white focus-visible:outline-white"><Simge ad="cikis" />Çıkış yap</button></form>
        </div>
      </aside>
      <div className={`min-w-0 px-1 lg:pt-1 lg:pr-3 ${k.rol === "OGRENCI" ? "pb-20" : "pb-8"}`}>
        <header className="mb-6 flex items-center justify-end gap-4">
          <div className="flex items-center gap-3">
            <Bas ad={k.ad} soyad={k.soyad} />
            <p className="leading-tight"><span className="block font-semibold">{k.ad} {k.soyad}</span><span className="ipucu">{k.baskan ? "Komisyon başkanı" : ROL_BILGISI[k.rol].ad}</span></p>
          </div>
          <Link href="/bildirimler" className="relative grid size-11 place-items-center rounded-full text-murekkep hover:bg-buz" aria-label={okunmamis ? `${okunmamis} okunmamış bildirim` : "Bildirimler"}>
            <Simge ad="zil" boy={24} />{okunmamis > 0 && <i className="absolute top-2 right-2 size-2.5 rounded-full bg-kase ring-2 ring-zemin" />}
          </Link>
        </header>
        <main>{children}</main>
      </div>
      {k.rol === "OGRENCI" && <Sohbet girisli gemini={geminiVar()} />}
    </div>
  );
}

export const Bas = ({ ad, soyad }: { ad: string; soyad: string }) => (
  <span aria-hidden className="grid size-12 shrink-0 place-items-center rounded-full bg-linear-to-b from-lacivert-acik to-lacivert text-sm font-semibold text-white ring-3 ring-lacivert">{ad[0]}{soyad[0]}</span>
);

/** Panellerin üstündeki karşılama afişi */
export function Afis({ ad, metin }: { ad: string; metin: string }) {
  return (
    <section className="afis mb-8 grid min-h-56 items-center gap-6 p-6 sm:grid-cols-[3fr_2fr] sm:p-9 xl:grid-cols-[minmax(0,1fr)_23.25rem]">
      <div className="giris-anim relative z-10">
        <p className="text-sm text-soluk">{uzunTarih(bugun())}</p>
        <h1 className="mt-4 text-2xl sm:text-3xl">Hoş geldin, {ad}!</h1>
        <p className="mt-1 max-w-md text-soluk">{metin}</p>
      </div>
      <KarsilamaCizimi className="-my-9 hidden w-full sm:block" />
    </section>
  );
}

export function SayiKarti({ resim, deger, ad, vurgulu, href }: { resim: React.ReactNode; deger: string; ad: string; vurgulu?: boolean; href?: string }) {
  const ic = <>{resim}<span className="mt-3 block text-lg font-semibold">{deger}</span><span className="ipucu block">{ad}</span></>;
  const sinif = `sayfa grid content-center justify-items-center px-4 py-6 text-center ${vurgulu ? "ring-3 ring-lacivert" : ""}`;
  return href ? <Link href={href} className={`${sinif} hover:ring-2 hover:ring-lacivert`}>{ic}</Link> : <div className={sinif}>{ic}</div>;
}

export function Baslik({ children, aciklama }: { children: React.ReactNode; aciklama?: React.ReactNode }) {
  return (
    <div className="mb-7">
      <h1 className="text-2xl sm:text-3xl">{children}</h1>
      {aciklama && <p className="mt-2 max-w-2xl text-soluk">{aciklama}</p>}
    </div>
  );
}

const RENK = { notr: "bg-soluk", bekler: "bg-murekkep-acik", tamam: "bg-yesil", sorun: "bg-kase" } as const;

export function DurumEtiketi({ durum }: { durum: Durum }) {
  const d = DURUMLAR[durum];
  return (
    <span className="inline-flex items-baseline gap-2 font-semibold">
      <i aria-hidden className={`size-2.5 shrink-0 rounded-full ${RENK[d.renk]}`} />{d.ad}
    </span>
  );
}

export function Bos({ children }: { children: React.ReactNode }) {
  return <p className="sayfa px-5 py-8 text-soluk">{children}</p>;
}
