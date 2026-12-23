import type { Metadata } from "next";
import Link from "next/link";
import { Afis, Bas, DurumEtiketi, Kabuk, SayiKarti } from "@/components/kabuk";
import { KartResmi } from "@/components/resim";
import { IkiSutun, YanSutun } from "@/components/yan";
import { StajIlerlemesi, type Ilerleme } from "@/components/ilerleme";
import { ayarlar, stajKurallari, takvimOku } from "@/lib/ayarlar";
import { stajPlanla } from "@/lib/isgunu";
import { duzenlenebilir } from "@/lib/basvuru-kaydi";
import { db } from "@/lib/db";
import { DONEM_ADI, TUR_ADI } from "@/lib/durum";
import { rolGerekli } from "@/lib/oturum";
import { bugun, gunden, uzunTarih } from "@/lib/tarih";

export const metadata: Metadata = { title: "Ana sayfa" };

export default async function OgrenciPaneli() {
  const k = await rolGerekli("OGRENCI");
  const [o, ayar, kurallar, takvim] = await Promise.all([
    db.ogrenci.findUniqueOrThrow({
      where: { kullaniciId: k.id },
      include: {
        danisman: { select: { ad: true, soyad: true, eposta: true } },
        basvurular: { where: { durum: { not: "IPTAL" } }, include: { firma: { select: { ad: true } } }, orderBy: { olusturuldu: "desc" } },
      },
    }),
    ayarlar(), stajKurallari(), takvimOku(),
  ]);
  const isgunu = Number(ayar.get("staj.isgunu"));
  const kabul = o.basvurular.filter((b) => b.durum === "KABUL").reduce((t, b) => t + (b.kabulEdilenGun ?? 0), 0);
  const suren = o.basvurular.filter((b) => b.durum !== "KABUL" && b.durum !== "RED").length;
  const duzeltme = o.basvurular.find((b) => b.durum === "DUZELTME_GEREKLI");
  // Süreç kartında sürmekte olan staj gösterilir; staj başlamışsa önce o.
  const etkin = o.basvurular.find((b) => b.durum === "STAJDA") ?? o.basvurular.find((b) => !["KABUL", "RED", "IPTAL"].includes(b.durum));
  let ilerleme: Ilerleme | null = null;
  if (etkin) {
    const gun = bugun();
    const plan = etkin.baslangic && stajPlanla({ baslangic: gunden(etkin.baslangic), donem: etkin.donem, cumartesi: etkin.cumartesiDahil, haftaGunleri: etkin.haftaGunleri, takvim, kurallar, bugun: gun });
    const stajGunleri = plan ? plan.gunler.filter((x) => x.durum === "staj") : [];
    ilerleme = { tur: etkin.tur, durum: etkin.durum, toplam: stajGunleri.length || kurallar.isgunu, biten: stajGunleri.filter((x) => x.tarih <= gun).length };
  }

  return (
    <Kabuk kullanici={k}>
      <Afis ad={k.ad} metin={duzeltme ? `${TUR_ADI[duzeltme.tur]} başvurunda düzeltmen gereken bir şey var.` : "Başvurunu, belgelerini ve staj tarihlerini buradan takip et."} />
      <IkiSutun>
        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-8">
          <section>
            <h2 className="mb-3 text-lg">Staj durumum</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <SayiKarti resim={<KartResmi tur="gun" />} deger={`${kabul} / ${isgunu * 2}`} ad="Kabul edilen işgünü" vurgulu />
              <SayiKarti resim={<KartResmi tur="belge" />} deger={String(suren)} ad="Süren başvuru" />
              <SayiKarti resim={<KartResmi tur="tarih" />} deger="Tarih seç" ad="Stajını planla" href="/ogrenci/planla" />
            </div>
          </section>
          {ilerleme && (
            <section>
              <h2 className="mb-3 text-lg">Staj sürecim</h2>
              <StajIlerlemesi {...ilerleme} />
            </section>
          )}
          <section>
            <h2 className="mb-3 text-lg">Stajlarım</h2>
            <div className="grid gap-4 md:grid-cols-2">
              {(["STAJ_I", "STAJ_II"] as const).map((tur) => {
                const b = o.basvurular.find((x) => x.tur === tur);
                const acik = !!b && duzenlenebilir(b.durum);
                return (
                  <article key={tur} className={`grid content-between gap-5 rounded-2xl bg-lila p-5 sm:p-6 ${acik ? "ring-3 ring-lacivert" : ""}`}>
                    <div>
                      <h3 className="text-xl text-lacivert">{TUR_ADI[tur]}</h3>
                      {b ? (
                        <>
                          <p className="mt-1"><DurumEtiketi durum={b.durum} /></p>
                          <p className="mt-3 font-medium">{b.firma?.ad || "Firma seçilmedi"}</p>
                          <p>{DONEM_ADI[b.donem]}{b.baslangic && b.bitis && <>, {uzunTarih(gunden(b.baslangic))} - {uzunTarih(gunden(b.bitis))}</>}</p>
                        </>
                      ) : <p className="mt-2">Henüz başvurun yok. Bilgileri gir, formlarını sistem doldursun.</p>}
                    </div>
                    <div className="flex flex-wrap gap-3">
                      {b ? <Link className="dugme" href={`/ogrenci/basvuru/${b.id}`}>{acik ? "Başvuruya devam et" : "Başvuruyu aç"}</Link>
                        : <Link className="dugme" href={`/ogrenci/basvuru/yeni?tur=${tur}`}>Başvuruya başla<span className="sr-only">: {TUR_ADI[tur]}</span></Link>}
                      {b?.durum === "RED" && <Link className="dugme dugme-ikincil" href={`/ogrenci/basvuru/yeni?tur=${tur}`}>Yeniden başvur</Link>}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        </div>
        <YanSutun kullaniciId={k.id}>
          <section>
            <h2 className="mb-3 text-lg">Danışmanım</h2>
            {o.danisman ? (
              <div className="flex items-center gap-3"><Bas ad={o.danisman.ad} soyad={o.danisman.soyad} /><p className="min-w-0"><span className="block font-semibold">{o.danisman.ad} {o.danisman.soyad}</span><a className="ipucu break-all hover:underline" href={`mailto:${o.danisman.eposta}`}>{o.danisman.eposta}</a></p></div>
            ) : <p className="text-soluk">Henüz atanmadı.</p>}
          </section>
        </YanSutun>
      </IkiSutun>
    </Kabuk>
  );
}
