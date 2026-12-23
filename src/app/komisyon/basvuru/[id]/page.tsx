import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BasvuruOzeti, boyutYaz, Bulgular } from "@/components/basvuru-ozeti";
import { DenetimSonucu } from "@/components/denetim-sonucu";
import { DefterRaporu } from "@/components/defter-raporu";
import { BelgeGoruntule } from "@/components/belge-goruntule";
import { OnKontrolSonucu } from "@/components/on-kontrol";
import { BelgeYukle } from "@/components/belge-yukle";
import { Form, Gonder } from "@/components/form";
import { KararFormu } from "@/components/karar-formu";
import { SicilFormu } from "@/components/sicil-formu";
import { SonucFormu } from "@/components/sonuc-formu";
import { Yenile } from "@/components/yenile";
import { Baslik, Bos, DurumEtiketi, Kabuk } from "@/components/kabuk";
import { uuidMi } from "@/lib/api";
import { BELGE_ADI } from "@/lib/basvuru";
import { basvuruDurumu, basvuruOku, sonDenetim } from "@/lib/basvuru-kaydi";
import { db } from "@/lib/db";
import { DURUMLAR, NEDEN_ADI, onaySonrasi, TALEP_ADI, TALEP_DURUMU, TUR_ADI } from "@/lib/durum";
import { kaydet } from "@/lib/kayit";
import { tcMaskele } from "@/lib/kimlik";
import { rolGerekli } from "@/lib/oturum";
import { bugun, gunden, uzunTarih, zamanYaz } from "@/lib/tarih";
import { teslimKurallari } from "@/lib/ayarlar";
import { SICIL_OLCUTLERI, sicilOrtalamasi, sonTeslimGunu } from "@/lib/teslim";
import { belgeTeslimIsaretle, defteriYenidenOku, incelemeyeAl, onayiGeriAl, sureEsnet, talepKarari } from "../../islemler";

export const metadata: Metadata = { title: "Başvuru ayrıntısı" };

export default async function BasvuruAyrintisi({ params }: { params: Promise<{ id: string }> }) {
  const k = await rolGerekli("KOMISYON");
  const { id } = await params;
  const b = uuidMi(id) ? await basvuruOku(id) : null;
  if (!b || b.durum === "TASLAK") notFound();
  const [d, gecmis, denetim, defter, sicil, teslim, talepler, inceleyen] = await Promise.all([
    basvuruDurumu(b),
    db.durumGecmisi.findMany({ where: { basvuruId: id }, orderBy: { id: "desc" }, include: { yapan: { select: { ad: true, soyad: true } } } }),
    sonDenetim(id),
    db.defterOzeti.findUnique({ where: { basvuruId: id } }),
    db.sicilFisi.findUnique({ where: { basvuruId: id } }),
    teslimKurallari(),
    db.degisiklikTalebi.findMany({ where: { basvuruId: id }, orderBy: { id: "desc" }, include: { kararVeren: { select: { ad: true, soyad: true } } } }),
    b.inceleyenId ? db.kullanici.findUnique({ where: { id: b.inceleyenId }, select: { ad: true, soyad: true } }) : null,
    kaydet(k.id, "Başvuru görüntülendi", id),
  ]);
  const o = d.veri.ogrenci;
  const teslimde = b.durum === "DEGERLENDIRMEDE" || (!!defter && (b.durum === "KABUL" || b.durum === "RED"));
  const sonGun = sonTeslimGunu({ donem: b.donem, bitis: b.bitis && gunden(b.bitis) }, teslim);
  const gec = !!b.teslimEdildi && !!sonGun && gunden(new Date(b.teslimEdildi.getTime() + 3 * 3_600_000)) > sonGun;
  const onayli = b.belgeler.some((x) => x.tur === "ONAYLI_KABUL" && x.gecerli);

  const gecerliler = b.belgeler.filter((x) => x.gecerli && x.tur !== "SICIL_FISI" && x.tur !== "STAJ_DEFTERI");
  const kabulFormu = gecerliler.find((x) => x.tur === "EK1" || x.tur === "EK1A");
  // İlk gönderim günü ile son başvuru günü karşılaştırılır; esnetilmiş olsa da komisyon geç kaldığını görür.
  const gonderim = b.gonderildi && gunden(new Date(b.gonderildi.getTime() + 3 * 3_600_000));
  const gecBasvuru = !!gonderim && !!d.plan && gonderim > d.plan.sonBasvuru;

  return (
    <Kabuk kullanici={k}>
      <p className="mb-3"><Link className="bag" href="/komisyon/basvurular">Başvurular</Link></p>
      <Baslik>{o.ad} {o.soyad}, {TUR_ADI[b.tur]}</Baslik>
      <div className="-mt-4 mb-8">
        <DurumEtiketi durum={b.durum} />
        <p className="mt-2 text-soluk">Öğrenci no {o.ogrenciNo}, TC {tcMaskele(o.tc)}, {o.telefon ?? "telefon yok"}, {o.eposta}</p>
        {b.komisyonNotu && <p className="mt-3 max-w-2xl border-l-4 border-kase pl-3"><strong>Öğrenciye not:</strong> {b.komisyonNotu}</p>}
      </div>

      {talepler.map((t) => (
        <section key={t.id} className={`sayfa mb-6 p-5 ${t.durum === "BEKLIYOR" ? "ring-3 ring-lacivert" : ""}`}>
          <h2 className="text-xl">{TALEP_ADI[t.tur]} isteği</h2>
          <p className="mt-1">{t.yeniBaslangic && <>Yeni başlangıç: <strong>{uzunTarih(gunden(t.yeniBaslangic))}</strong>. </>}<strong>{NEDEN_ADI[t.neden]}:</strong> {t.aciklama}</p>
          <p className="ipucu">{zamanYaz(t.olusturuldu)}. {TALEP_DURUMU[t.durum]}{t.kararVeren && `, ${t.kararVeren.ad} ${t.kararVeren.soyad}`}{t.yanit && `. ${t.yanit}`}</p>
          {t.durum === "BEKLIYOR" && (
            <Form eylem={talepKarari.bind(null, t.id)} className="mt-4 grid max-w-2xl gap-4">
              <fieldset className="flex flex-wrap gap-6">
                <legend className="sr-only">Karar</legend>
                <label className="flex items-center gap-2"><input type="radio" name="karar" value="kabul" required className="size-4 accent-lacivert" />Kabul et</label>
                <label className="flex items-center gap-2"><input type="radio" name="karar" value="ret" className="size-4 accent-lacivert" />Reddet</label>
              </fieldset>
              <label className="alan"><span>Öğrenciye not (redde zorunlu)</span><textarea className="girdi" name="yanit" rows={2} maxLength={1000} /></label>
              <p className="ipucu">{t.tur === "TARIH" ? "Kabul edersen öğrenci yeni tarihli formu imzalatıp yeniden gönderir. " : "Kabul edersen staj iptal olur. "}Liste büroya gittiyse büroya da haber gider.</p>
              <div><Gonder onay="Karar kaydedilsin mi? Öğrenciye bildirim gider.">Kararı kaydet</Gonder></div>
            </Form>
          )}
        </section>
      ))}

      {!teslimde && (
        <div className="mb-10 grid items-start gap-8 xl:grid-cols-2">
          <section className="min-w-0 xl:sticky xl:top-5">
            <h2 className="mb-4 text-2xl">Yüklenen belge</h2>
            {gecerliler.length ? <BelgeGoruntule belgeler={gecerliler.map((x) => ({ id: x.id, ad: BELGE_ADI[x.tur], pdf: x.mimeTuru === "application/pdf" }))} /> : <Bos>Geçerli belge yok.</Bos>}
          </section>
          <div className="grid min-w-0 gap-8">
            {b.durum === "KOMISYONDA" && (
              <section>
                <h2 className="mb-4 text-2xl">Karar</h2>
                {b.incelemeBasladi ? (
                  <>
                    <p className="mb-3 text-soluk">{inceleyen ? `${inceleyen.ad} ${inceleyen.soyad}` : "Komisyon"} {zamanYaz(b.incelemeBasladi)} tarihinde incelemeye aldı. Öğrenci artık değişiklik yapamaz.</p>
                    <KararFormu id={id} sorun={denetim?.kalan.length ?? 0} donemIci={b.donem === "DONEM_ICI"} />
                  </>
                ) : (
                  <Form eylem={incelemeyeAl.bind(null, id)} className="sayfa grid gap-3 p-5">
                    <p>Karar vermeden önce başvuruyu incelemeye al. O ana kadar öğrenci başvurusunu geri çekip değiştirebilir; aldıktan sonra kilitlenir ve öğrenciye bildirim gider.</p>
                    <div><Gonder>İncelemeye Al</Gonder></div>
                  </Form>
                )}
              </section>
            )}
            <section>
              <h2 className="mb-4 text-2xl">İmza ve kaşe ön kontrolü</h2>
              <OnKontrolSonucu kayit={kabulFormu?.onKontrol} />
            </section>
            {(gecBasvuru || b.sureEsnetildi) && (
              <section className="border-l-4 border-fosfor pl-4">
                <p>{gecBasvuru && <><strong>Geç başvuru:</strong> son gün {uzunTarih(d.plan!.sonBasvuru)} idi, {uzunTarih(gonderim!)} günü gönderildi. </>}{b.sureEsnetildi ? `Süre ${zamanYaz(b.sureEsnetildi)} tarihinde esnetildi.` : "İstersen bu başvuru için süreyi esnetebilirsin."} Öğrenci esnetmeyi görmez; yaptığın kayda geçer.</p>
                <Form eylem={sureEsnet.bind(null, id, !b.sureEsnetildi)} className="mt-3 grid gap-2"><div><Gonder ikincil>{b.sureEsnetildi ? "Esnetmeyi geri al" : "Süreyi esnet"}</Gonder></div></Form>
              </section>
            )}
            <section>
              <h2 className="mb-4 text-2xl">Bilgiler</h2>
              {b.durum === "KOMISYONDA" && (d.eksikler.length > 0 || d.bulgular.length > 0) && (
                <div className="mb-5 grid gap-2.5">
                  {d.eksikler.length > 0 && <p className="border-l-4 border-kase pl-3"><strong>Eksik bilgiler:</strong> {d.eksikler.join(", ")}.</p>}
                  <Bulgular liste={d.bulgular} />
                </div>
              )}
              <BasvuruOzeti veri={d.veri} bitis={b.bitis && gunden(b.bitis)} gun={b.gunSayisi} />
            </section>
          </div>
        </div>
      )}

      <div className="grid gap-10 lg:grid-cols-[1fr_20rem]">
        <div className="min-w-0">
          {teslimde && (
            <section className="mb-10">
              <h2 className="mb-2 text-2xl">Staj defteri</h2>
              {b.teslimEdildi && <p className="mb-4 text-soluk">{zamanYaz(b.teslimEdildi)} tarihinde teslim edildi.{gec && <strong className="text-kase"> Son teslim günü {uzunTarih(sonGun!)} idi.</strong>}{b.vlogAdresi && <> <a className="bag" href={b.vlogAdresi} target="_blank" rel="noopener noreferrer">Staj vlogunu aç</a></>}</p>}
              {!defter ? <Bos>Defter özeti yok.</Bos>
                : defter.durum === "TAMAMLANDI" ? <DefterRaporu o={defter} vlog={b.vlogAdresi} gun={b.gunSayisi ?? 0} />
                : defter.durum === "HATA" ? <div className="grid gap-3"><p className="border-l-4 border-fosfor pl-3"><strong>Defter okunamadı.</strong> {defter.hata} Elle inceleyebilirsin.</p><Form eylem={defteriYenidenOku.bind(null, id)}><Gonder ikincil>Yeniden oku</Gonder></Form></div>
                : <p className="sayfa px-5 py-8 text-soluk">Defter okunuyor; sayfa sayısına göre birkaç dakika sürebilir. Bu sayfa kendiliğinden yenilenir.<Yenile saniye={6} /></p>}
            </section>
          )}
          {teslimde && <section className="mb-10"><h2 className="mb-4 text-2xl">Bilgiler</h2><BasvuruOzeti veri={d.veri} bitis={b.bitis && gunden(b.bitis)} gun={b.gunSayisi} /></section>}
          <section className="mb-10">
            <h2 className="mb-4 text-2xl">Otomatik denetim</h2>
            {!denetim ? <Bos>Bu başvuru otomatik denetimden geçmedi.</Bos>
              : denetim.durum === "HATA" ? <p className="border-l-4 border-fosfor pl-3"><strong>Denetim yapılamadı.</strong> Belge okuma servisine ulaşılamadı; belgeleri elle incele.</p>
              : denetim.durum !== "TAMAMLANDI" ? <Bos>Denetim sürüyor.</Bos>
              : <DenetimSonucu {...denetim} />}
          </section>
        </div>

        <div className="grid content-start gap-10">
          {b.durum === "ONAYLANDI" && !b.topluGonderimId && (
            <section>
              <h2 className="mb-2 text-2xl">Karar</h2>
              <p className="mb-3 text-soluk">Onaylandı, {b.yurtdisi ? "yurtdışı stajı olduğu için büroya gönderilmez." : "büroya gönderilmeyi bekliyor."}</p>
              <Form eylem={onayiGeriAl.bind(null, id)}><Gonder ikincil onay="Onay geri alınsın mı? Öğrenciye bildirim gider.">Onayı geri al</Gonder></Form>
            </section>
          )}
          {b.durum === "DEGERLENDIRMEDE" && (
            <section><h2 className="mb-4 text-2xl">Sonuç</h2><SonucFormu id={id} gun={b.gunSayisi ?? 0} sicilVar={!!sicil} /></section>
          )}
          {(b.durum === "DEGERLENDIRMEDE" || sicil) && (
            <section>
              <h2 className="mb-4 text-2xl">Sicil fişi</h2>
              {sicil && (
                <dl className="sayfa mb-4 grid grid-cols-[1fr_auto] gap-x-4 gap-y-1.5 p-5">
                  {SICIL_OLCUTLERI.map(([a, ad]) => <div key={a} className="contents"><dt className="text-soluk">{ad}</dt><dd className="font-semibold">{"DCBA"[sicil[a] - 1]}</dd></div>)}
                  <dt className="border-t border-cizgi pt-2">Ortalama</dt><dd className="border-t border-cizgi pt-2 font-semibold">{sicilOrtalamasi(sicil).toLocaleString("tr-TR", { maximumFractionDigits: 1 })} / 4</dd>
                </dl>
              )}
              {b.durum === "DEGERLENDIRMEDE" && <SicilFormu key={sicil?.guncellendi.toISOString() ?? "yeni"} basvuruId={id} bugun={bugun()} var={!!sicil} />}
            </section>
          )}
          {onaySonrasi(b.durum) && (
            <section>
              <h2 className="mb-2 text-2xl">Onaylı form</h2>
              <p className="mb-3 text-soluk">{onayli ? "Öğrenci bu formu görüyor." : "Kabul formunu imzala, tarayıp yükle; öğrenciye buradan ulaşır."}</p>
              <BelgeYukle adres={`/api/basvuru/${id}/onayli`} tur="ONAYLI_KABUL" ad="Onaylı form" yuklu={onayli} etiket="Onaylı formu yükle" />
            </section>
          )}
          {onaySonrasi(b.durum) && (
            <section>
              <h2 className="mb-2 text-2xl">Elden teslim</h2>
              <p className="mb-3 text-soluk">{b.belgeTeslimAlindi ? `Islak imzalı başvuru belgesi ${uzunTarih(gunden(b.belgeTeslimAlindi))} günü alındı.` : "Islak imzalı ve kaşeli başvuru belgesi henüz alınmadı."} {sicil ? `Sicil fişi ${uzunTarih(gunden(sicil.teslimAlindi))} günü alındı.` : "Sicil fişi henüz alınmadı."}</p>
              <Form eylem={belgeTeslimIsaretle.bind(null, id, !b.belgeTeslimAlindi)} className="grid gap-2"><div><Gonder ikincil>{b.belgeTeslimAlindi ? "İşareti geri al" : "Başvuru belgesi teslim alındı"}</Gonder></div></Form>
            </section>
          )}
          <section>
            <h2 className="mb-4 text-2xl">Belgeler</h2>
            {b.belgeler.length ? (
              <ul className="sayfa">
                {b.belgeler.map((x) => (
                  <li key={x.id} className={`border-b border-cizgi p-4 last:border-0 ${x.gecerli ? "" : "text-soluk"}`}>
                    <p className="font-semibold">{BELGE_ADI[x.tur]}</p>
                    <a className="bag break-words" href={`/api/belge/${x.id}`} target="_blank" rel="noopener">{x.dosyaAdi}</a>
                    <p className="ipucu">{x.surum}. yükleme{x.gecerli ? "" : " (eski, geçersiz)"}, {boyutYaz(x.boyut)}, {zamanYaz(x.yuklendi)}</p>
                  </li>
                ))}
              </ul>
            ) : <Bos>Yüklenmiş belge yok.</Bos>}
            {!d.eksikler.length && <p className="mt-3"><a className="bag" href={`/api/basvuru/${id}/form/ek3`} download>EK-3 satırını indir</a></p>}
          </section>
          <section>
            <h2 className="mb-4 text-2xl">Geçmiş</h2>
            <ol className="grid gap-3">
              {gecmis.map((g) => (
                <li key={g.id} className="border-l-2 border-cizgi pl-3"><p className="font-semibold">{DURUMLAR[g.yeni].ad}</p><p className="ipucu">{zamanYaz(g.zaman)}{g.yapan && `, ${g.yapan.ad} ${g.yapan.soyad}`}{g.aciklama && `. ${g.aciklama.replace(/\.+$/, "")}.`}</p></li>
              ))}
            </ol>
          </section>
        </div>
      </div>
    </Kabuk>
  );
}
