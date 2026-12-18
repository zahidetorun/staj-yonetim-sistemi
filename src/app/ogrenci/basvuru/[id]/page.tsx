import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BasvuruOzeti, boyutYaz, Bulgular } from "@/components/basvuru-ozeti";
import { BelgeYukle } from "@/components/belge-yukle";
import { Form, Gonder } from "@/components/form";
import { DenetimSonucu } from "@/components/denetim-sonucu";
import { Baslik, DurumEtiketi, Kabuk } from "@/components/kabuk";
import { Yenile } from "@/components/yenile";
import { uuidMi } from "@/lib/api";
import { BELGE_ADI } from "@/lib/basvuru";
import { basvuruDurumu, basvuruOku, duzenlenebilir, sonDenetim } from "@/lib/basvuru-kaydi";
import { TUR_ADI } from "@/lib/durum";
import { rolGerekli } from "@/lib/oturum";
import { bugun, gunden, uzunTarih, zamanYaz } from "@/lib/tarih";
import { ayarlar } from "@/lib/ayarlar";
import { db } from "@/lib/db";
import { EN_BUYUK_DEFTER } from "@/lib/dosya";
import { sonTeslimGunu } from "@/lib/teslim";
import { basvuruGonder, denetimeItiraz, taslakSil, teslimEt } from "../../islemler";

export const metadata: Metadata = { title: "Başvurum" };

export default async function Basvurum({ params }: { params: Promise<{ id: string }> }) {
  const k = await rolGerekli("OGRENCI");
  const { id } = await params;
  const b = uuidMi(id) ? await basvuruOku(id, k.id) : null;
  if (!b) notFound();
  const [d, denetim, ayar, sicil] = await Promise.all([
    basvuruDurumu(b), sonDenetim(id), ayarlar(),
    // Öğrenciye yalnızca teslim tarihi gösterilir; notlar sorguya bile girmez.
    db.sicilFisi.findUnique({ where: { basvuruId: id }, select: { teslimAlindi: true } }),
  ]);
  const defter = b.belgeler.find((x) => x.tur === "STAJ_DEFTERI" && x.gecerli);
  const sonGun = sonTeslimGunu({ donem: b.donem, bitis: b.bitis && gunden(b.bitis), yazSon: ayar.get("teslim.yaz_son") ?? "", donemIciGun: Number(ayar.get("teslim.donem_ici_gun")) });
  // Komisyonun geri çevirdiği başvuruda yol gösteren, komisyonun notudur.
  const denetimdenDondu = b.durum === "DUZELTME_GEREKLI" && !b.komisyonNotu && !!denetim?.kalan.length;
  const onayli = b.belgeler.find((x) => x.tur === "ONAYLI_KABUL" && x.gecerli);
  const yeniBelge = denetim ? d.gerekenler.some((g) => g.belge && g.belge.yuklendi > denetim.olusturuldu) : true;
  const acik = duzenlenebilir(b.durum);
  const bitis = acik ? (d.plan?.bitis ?? null) : b.bitis && gunden(b.bitis);

  return (
    <Kabuk kullanici={k}>
      <p className="mb-3"><Link className="bag" href="/ogrenci">Stajlarım</Link></p>
      <Baslik>{TUR_ADI[b.tur]} başvurusu</Baslik>
      <div className="-mt-4 mb-8">
        <DurumEtiketi durum={b.durum} />
        {b.gonderildi && <p className="ipucu mt-1">İlk gönderim: {zamanYaz(b.gonderildi)}</p>}
        {b.komisyonNotu && <p className="mt-3 max-w-2xl border-l-4 border-kase pl-3"><strong>Komisyonun notu:</strong> {b.komisyonNotu}</p>}
        {b.durum === "DENETIMDE" && (
          <p className="mt-3 max-w-2xl border-l-4 border-lacivert pl-3">Belgelerin okunuyor; genelde bir dakikadan kısa sürer. Bu sayfa kendiliğinden yenilenir, kapatırsan da denetim devam eder.<Yenile saniye={4} /></p>
        )}
        {b.durum === "KOMISYONDA" && <p className="mt-3 max-w-2xl border-l-4 border-yesil pl-3">Başvurun komisyona ulaştı. Komisyon karar verince haber vereceğiz.</p>}
        {(b.durum === "ONAYLANDI" || b.durum === "BUROYA_ILETILDI") && (
          <p className="mt-3 max-w-2xl border-l-4 border-fosfor pl-3"><strong>Henüz staja başlama.</strong> {b.yurtdisi ? "Yurtdışı stajında sigortanı kendin yaptırman gerekir." : "SGK girişin yapılınca bildirim alacaksın."}</p>
        )}
        {b.durum === "KABUL" && <p className="mt-3 max-w-2xl border-l-4 border-yesil pl-3">{b.kabulEdilenGun} işgünün kabul edildi. Danışmanın notunu OBS&apos;ye girecek.</p>}
        {b.durum === "SGK_TAMAM" && (
          <p className="mt-3 max-w-2xl border-l-4 border-yesil pl-3">SGK girişin yapıldı. <a className="bag" href="https://www.turkiye.gov.tr/sosyal-guvenlik-4a-ise-giris-cikis-bildirgesi" target="_blank" rel="noopener">e-Devlet&apos;teki 4A İşe Giriş Çıkış Bildirgesi sayfasından</a> kontrol et; görünüyorsa tarihinde başlayabilirsin. Staj bilgilerini OBS&apos;ye girmeyi unutma.</p>
        )}
      </div>

      {denetimdenDondu && (
        <section className="mb-12">
          <h2 className="text-2xl">Düzeltmen gerekenler</h2>
          <p className="mt-1 mb-4 max-w-2xl text-soluk">Belgelerin otomatik denetlendi. Bunları düzelt, yeni taramayı yükle ve yeniden gönder.</p>
          <DenetimSonucu kalan={denetim!.kalan} />
        </section>
      )}

      {b.durum === "TESLIM_BEKLENIYOR" && (
        <section className="mb-12">
          <h2 className="text-2xl">Defterini teslim et</h2>
          <p className="mt-1 mb-4 max-w-2xl text-soluk">
            {sonGun ? <>Son gün <strong className={sonGun < bugun() ? "text-kase" : "text-murekkep"}>{uzunTarih(sonGun)}</strong>{sonGun < bugun() && "; süre geçti, teslim etmeden önce komisyona yaz"}. </> : "Son teslim gününü bölüm duyurur. "}
            Sicil fişini yükleme; kapalı zarfıyla komisyona elden ver.
          </p>
          <div className="sayfa grid gap-6 p-5 sm:p-6">
            <div className="grid gap-x-6 gap-y-3 md:grid-cols-[1fr_auto]">
              <div className="min-w-0">
                <p className="font-semibold">Staj defteri</p>
                {defter ? <p className="break-words"><a className="bag" href={`/api/belge/${defter.id}`} target="_blank" rel="noopener">{defter.dosyaAdi}</a> <span className="ipucu">{boyutYaz(defter.boyut)}, {zamanYaz(defter.yuklendi)}</span></p>
                  : <p className="ipucu">Kapak, günlük sayfaları ve vlog karekodu; hepsi tek PDF, en çok 40 MB</p>}
              </div>
              <BelgeYukle adres={`/api/basvuru/${id}/defter`} tur="STAJ_DEFTERI" ad="Staj defteri" yuklu={!!defter} etiket="Defteri yükle" sinir={EN_BUYUK_DEFTER} kabul=".pdf" />
            </div>
            <Form eylem={teslimEt.bind(null, id)} className="grid gap-4 border-t border-cizgi pt-6">
              <label className="alan max-w-xl"><span>Staj vlogunun bağlantısı</span><input className="girdi" type="url" name="vlog" required defaultValue={b.vlogAdresi ?? ""} placeholder="https://" /><span className="ipucu">En az {ayar.get("defter.vlog_dakika")} dakika. Videoyu bağlantısı olan herkes açabilmeli.</span></label>
              <div><Gonder onay="Defterini teslim etmek istiyor musun? Komisyon geri çevirmedikçe değiştiremezsin.">Teslim et</Gonder></div>
            </Form>
          </div>
        </section>
      )}
      {b.durum === "DEGERLENDIRMEDE" && (
        <section className="mb-12">
          <h2 className="text-2xl">Teslim</h2>
          <ul className="sayfa mt-4">
            <li className="border-b border-cizgi px-5 py-4"><strong>Defter ve vlog:</strong> {b.teslimEdildi ? `${zamanYaz(b.teslimEdildi)} tarihinde teslim edildi.` : "Teslim edildi."}</li>
            <li className="px-5 py-4"><strong>Sicil fişi:</strong> {sicil ? `${uzunTarih(gunden(sicil.teslimAlindi))} günü komisyona ulaştı.` : "Henüz komisyona ulaşmadı. Kapalı zarfıyla bir komisyon üyesine elden ver; kargo kabul edilmez."}</li>
          </ul>
        </section>
      )}
      {onayli && (
        <section className="mb-12">
          <h2 className="text-2xl">Onaylı formun</h2>
          <p className="sayfa mt-4 p-5">Komisyonun imzaladığı kabul formu: <a className="bag font-semibold text-lacivert" href={`/api/belge/${onayli.id}`} target="_blank" rel="noopener">{onayli.dosyaAdi}</a> <span className="ipucu">{zamanYaz(onayli.yuklendi)}</span></p>
        </section>
      )}

      <section>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-2xl">Bilgiler</h2>
          {acik && <Link className="dugme dugme-ikincil" href={`/ogrenci/basvuru/${id}/duzenle`}>Bilgileri düzenle</Link>}
        </div>
        {acik && (d.eksikler.length > 0 || d.bulgular.length > 0) && (
          <div className="mb-5 grid gap-2.5">
            {d.eksikler.length > 0 && <p className="border-l-4 border-kase pl-3"><strong>Eksik bilgiler:</strong> {d.eksikler.join(", ")}.</p>}
            <Bulgular liste={d.bulgular} />
          </div>
        )}
        <BasvuruOzeti veri={d.veri} bitis={bitis} gun={acik ? d.isgunu : b.gunSayisi} />
      </section>

      <section className="mt-12">
        <h2 className="text-2xl">Belgeler</h2>
        {acik && !d.bilgilerTamam ? (
          <p className="sayfa mt-4 p-5 text-soluk">Formların, bilgiler tamamlanınca burada hazır olur.</p>
        ) : (
          <>
            {acik && <p className="mt-1 max-w-2xl text-soluk">Formu indirip iki nüsha yazdır. Sen ve firma ıslak imzayla imzalayın, firma kaşelesin. Sonra tarayıp yükle (PDF, PNG ya da JPG, en çok 10 MB).</p>}
            <ul className="sayfa mt-4">
              {d.gerekenler.map(({ tur, belge }) => {
                const eski = !belge && b.belgeler.some((x) => x.tur === tur);
                return (
                  <li key={tur} className="grid gap-x-6 gap-y-3 border-b border-cizgi p-5 md:grid-cols-[1fr_auto]">
                    <div className="min-w-0">
                      <p className="font-semibold">{BELGE_ADI[tur]}</p>
                      {belge ? (
                        <p className="break-words">
                          <a className="bag" href={`/api/belge/${belge.id}`} target="_blank" rel="noopener">{belge.dosyaAdi}</a>{" "}
                          <span className="ipucu">{boyutYaz(belge.boyut)}, {zamanYaz(belge.yuklendi)}</span>
                        </p>
                      ) : (
                        <p className={eski ? "border-l-4 border-fosfor pl-3" : "ipucu"}>{eski ? "Bilgilerini değiştirdiğin için önceki tarama geçersiz. Yeni formu imzalatıp yükle." : "İmzalı tarama yüklenmedi"}</p>
                      )}
                    </div>
                    {acik && (
                      <div className="flex flex-wrap items-start gap-3">
                        <a className="dugme dugme-ikincil" href={`/api/basvuru/${id}/form/${tur === "EK2" ? "ek2" : "kabul"}`} download>Dolu formu indir</a>
                        <BelgeYukle adres={`/api/basvuru/${id}/belge`} tur={tur} ad={BELGE_ADI[tur]} yuklu={!!belge} />
                      </div>
                    )}
                  </li>
                );
              })}
              <li className="grid gap-x-6 gap-y-3 p-5 md:grid-cols-[1fr_auto]">
                <div><p className="font-semibold">{BELGE_ADI.EK3}</p><p className="ipucu">Senden istenmez. Sistem bu bilgilerden hazırlar, komisyon buradan alır.</p></div>
                {(acik || !d.eksikler.length) && <a className="dugme dugme-ikincil justify-self-start" href={`/api/basvuru/${id}/form/ek3`} download>İndir</a>}
              </li>
            </ul>
          </>
        )}
      </section>

      {acik && (
        <section className="mt-10 flex flex-wrap items-start gap-4">
          <Form eylem={basvuruGonder.bind(null, id)} className="grid gap-3">
            {d.gonderilebilir && denetimdenDondu && !yeniBelge ? (
              <p className="max-w-xl text-soluk">Yeniden göndermek için düzelttiğin belgenin yeni taramasını yükle.</p>
            ) : d.gonderilebilir ? (
              <div><Gonder onay="Başvuru gönderilsin mi? Komisyon geri çevirmedikçe bilgileri ve belgeleri değiştiremezsin.">Komisyona gönder</Gonder></div>
            ) : (
              <p className="max-w-2xl text-soluk">{d.engel ?? "Bilgiler ve imzalı taramalar tamamlanınca başvurunu komisyona gönderebilirsin."}</p>
            )}
          </Form>
          {denetimdenDondu && d.gonderilebilir && !yeniBelge && (
            <Form eylem={denetimeItiraz.bind(null, id)}>
              <Gonder ikincil onay="Belgelerinin doğru olduğundan emin misin? Komisyon, denetimin işaretlediği noktaları görerek elle inceler.">Belgem doğru, komisyon incelesin</Gonder>
            </Form>
          )}
          {b.durum === "TASLAK" && (
            <Form eylem={taslakSil.bind(null, id)}><Gonder ikincil onay="Taslak ve yüklediğin belgeler silinsin mi? Bu işlem geri alınamaz.">Taslağı sil</Gonder></Form>
          )}
        </section>
      )}
    </Kabuk>
  );
}
