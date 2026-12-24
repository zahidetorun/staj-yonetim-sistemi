import Link from "next/link";
import { connection } from "next/server";
import { Planlayici } from "@/components/planlayici";
import { Adimlar, Formlar } from "@/components/rehber";
import { GeriSayim } from "@/components/geri-sayim";
import { StajIlerlemesi } from "@/components/ilerleme";
import { KarsilamaCizimi, Logo } from "@/components/resim";
import { Sohbet } from "@/components/sohbet";
import { geminiVar } from "@/lib/denetim/dil-modeli";
import { ayarlar, stajKurallari, takvimOku } from "@/lib/ayarlar";
import { db } from "@/lib/db";
import { onerilenYazBaslangici } from "@/lib/isgunu";
import { oturumdaki } from "@/lib/oturum";
import { ROL_BILGISI } from "@/lib/roller";
import { surec } from "@/lib/surec";
import { bugun, uzunTarih } from "@/lib/tarih";

export default async function AnaSayfa() {
  await connection();
  const [kurallar, takvim, sablonlar, k, ayar, kuralSayisi] = await Promise.all([
    stajKurallari(),
    takvimOku(),
    db.belgeSablonu.findMany({ where: { aktif: true }, orderBy: { sira: "asc" } }),
    oturumdaki(),
    ayarlar(),
    db.denetimKurali.count({ where: { no: { lt: 100 } } }),
  ]);
  const gun = bugun();
  const ilkBaslangic = onerilenYazBaslangici({ cumartesi: false, haftaGunleri: [], takvim, kurallar, bugun: gun });
  // Yaz başvurusu: açılmadıysa açılışa, açıksa kapanışa sayılır.
  const yil = Number(gun.slice(0, 4)) + (gun.slice(5) > kurallar.yazSon ? 1 : 0);
  const acilis = `${yil}-${kurallar.yazBaslangic}`;
  const kapanis = `${yil}-${kurallar.yazSon}`;
  const acik = gun >= acilis && gun <= kapanis;
  const sayilar = [
    [String(kurallar.isgunu), "işgünü staj"],
    [String(kuralSayisi), "noktalı belge denetimi"],
    [String(sablonlar.length), "form ve belge"],
  ];

  return (
    <div className="levha p-3 sm:p-5">
      <header className="mx-auto mb-6 flex max-w-6xl items-center justify-between gap-3 rounded-full py-2 pr-2 pl-3 ring-1 ring-cizgi sm:pl-4">
        <Link href="/" className="flex items-center gap-3 rounded-full">
          <Logo boy={44} alt="Balıkesir Üniversitesi logosu" />
          <span className="leading-tight"><span className="block font-semibold">BAÜN Staj</span><span className="text-xs text-soluk">Bilgisayar Mühendisliği</span></span>
        </Link>
        <nav aria-label="Ana menü" className="flex shrink-0 items-center gap-6 font-medium">
          <a className="hidden hover:text-lacivert sm:inline" href="#adimlar">Staj adımları</a>
          <a className="hidden hover:text-lacivert sm:inline" href="#formlar">Formlar</a>
          <Link className="hidden hover:text-lacivert sm:inline" href="/sorular">Soru cevap</Link>
          <Link href={k ? ROL_BILGISI[k.rol].yol : "/giris"} className="dugme dugme-ikincil">{k ? "Panelime git" : "Giriş yap"}</Link>
        </nav>
      </header>
      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-10 px-2 pt-6 pb-16 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] lg:pt-12">
          <div className="giris-anim grid justify-items-start gap-6">
            <p className="flex items-center gap-2 text-sm font-medium"><i aria-hidden className="size-2.5 rounded-sm bg-lacivert" />{acik ? `${yil} yaz stajı başvuruları açık` : `${yil} yaz başvuruları ${uzunTarih(acilis)} günü açılıyor`}</p>
            <h1 className="buyuk-baslik text-5xl sm:text-7xl">Stajını<br /><span className="text-lacivert">yönet</span></h1>
            <p className="max-w-lg text-lg text-soluk">Başvur, belgelerini yükle, takip et. Tatiller çıkarılır, {kurallar.isgunu} işgünün takvime yerleşir, eksikler sen göndermeden bulunur.</p>
            <div className="flex flex-wrap gap-3">
              <a href="#planla" className="dugme">Stajını planla</a>
              {!k && <Link href="/giris" className="dugme dugme-ikincil">Giriş yap</Link>}
            </div>
            <GeriSayim hedef={acik ? `${kapanis}T23:59:59+03:00` : `${acilis}T00:00:00+03:00`} baslik={acik ? "Yaz başvurularının kapanmasına kalan süre" : "Yaz başvurularının açılmasına kalan süre"} />
            <dl className="grid w-full max-w-lg grid-cols-3 gap-4 pt-2">
              {sayilar.map(([d, a]) => <div key={a}><dt className="sr-only">{a}</dt><dd className="text-3xl font-semibold">{d}</dd><dd className="text-sm text-soluk">{a}</dd></div>)}
            </dl>
          </div>
          <div className="afis grid gap-4 p-4 sm:p-6">
            <KarsilamaCizimi className="mx-auto hidden w-full max-w-xs sm:block" />
            <StajIlerlemesi ornek tur="STAJ_I" durum="STAJDA" biten={Math.round(kurallar.isgunu * 0.75)} toplam={kurallar.isgunu} />
            <p className="px-2 text-sm text-soluk">Giriş yaptığında burada kendi stajın görünür: kaçıncı gündesin, kaç gün kaldı, sıradaki adım ne.</p>
          </div>
        </section>
        <div className="mx-auto max-w-6xl px-1 pb-14 sm:px-6">
          <section id="planla" aria-labelledby="planla-baslik" className="scroll-mt-6">
            <h2 id="planla-baslik" className="mb-6 text-2xl sm:text-3xl">Stajın hangi gün biter?</h2>
            <Planlayici takvim={takvim} kurallar={kurallar} bugun={gun} ilkBaslangic={ilkBaslangic} />
          </section>
          <section id="adimlar" className="scroll-mt-6 pt-16">
            <h2 className="mb-6 text-2xl sm:text-3xl">Baştan sona 17 adım</h2>
            <Adimlar asamalar={surec(kurallar, ayar)} />
          </section>
          <section id="formlar" className="scroll-mt-6 pt-16">
            <h2 className="mb-6 text-2xl sm:text-3xl">Formlar ve belgeler</h2>
            <Formlar sablonlar={sablonlar} />
          </section>
        </div>
      </main>
      {(!k || k.rol === "OGRENCI") && <Sohbet girisli={!!k} gemini={geminiVar()} />}
    </div>
  );
}
