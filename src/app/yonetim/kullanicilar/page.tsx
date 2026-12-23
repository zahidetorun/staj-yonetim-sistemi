import type { Metadata } from "next";
import { Form, Gonder } from "@/components/form";
import { Baslik, Bos } from "@/components/kabuk";
import { db } from "@/lib/db";
import { rolGerekli } from "@/lib/oturum";
import { ROL_BILGISI } from "@/lib/roller";
import { baskanYap, danismanAta, etkinlikDegistir, sifreSifirla } from "../islemler";
import { YeniKullanici } from "./yeni";

export const metadata: Metadata = { title: "Kullanıcılar" };
const EN_FAZLA = 100;

export default async function Kullanicilar({ searchParams }: { searchParams: Promise<{ ara?: string | string[] }> }) {
  const y = await rolGerekli("YONETICI");
  const p = (await searchParams).ara;
  const ara = typeof p === "string" ? p.trim().slice(0, 80) : "";
  const icerir = { contains: ara, mode: "insensitive" as const };
  const where = ara ? { OR: [{ ad: icerir }, { soyad: icerir }, { eposta: icerir }, { ogrenci: { ogrenciNo: { contains: ara } } }] } : {};
  const [liste, toplam, danismanlar] = await Promise.all([
    db.kullanici.findMany({
      where, orderBy: [{ rol: "asc" }, { ad: "asc" }], take: EN_FAZLA,
      select: { id: true, ad: true, soyad: true, eposta: true, rol: true, aktif: true, baskan: true, epostaDogrulandi: true, ogrenci: { select: { ogrenciNo: true, danismanId: true } } },
    }),
    db.kullanici.count({ where }),
    db.kullanici.findMany({ where: { rol: "DANISMAN", aktif: true }, select: { id: true, ad: true, soyad: true } }),
  ]);

  return (
    <>
      <Baslik>Kullanıcılar</Baslik>
      <YeniKullanici danismanlar={danismanlar.map((d) => ({ id: d.id, ad: `${d.ad} ${d.soyad}` }))} />
      <search>
        <form className="mb-4 flex max-w-lg items-end gap-3">
          <label className="alan grow"><span>Ad, e-posta ya da öğrenci numarası</span><input className="girdi" type="search" name="ara" defaultValue={ara} /></label>
          <button className="dugme">Ara</button>
        </form>
      </search>
      {toplam > liste.length && <p className="ipucu mb-3">{toplam} kullanıcının ilk {liste.length} tanesi gösteriliyor. Daraltmak için ara.</p>}
      {liste.length ? (
        <div className="sayfa overflow-x-auto">
          <table className="tablo">
            <thead><tr><th scope="col">Ad soyad</th><th scope="col">Rol</th><th scope="col">Hesap</th><th scope="col">İşlem</th></tr></thead>
            <tbody>
              {liste.map((k) => (
                <tr key={k.id} className={k.aktif ? "" : "text-soluk"}>
                  <td><span className="font-semibold">{k.ad} {k.soyad}</span><span className="ipucu block">{k.eposta}</span></td>
                  <td className="whitespace-nowrap">{k.baskan ? "Komisyon başkanı" : ROL_BILGISI[k.rol].ad}{k.ogrenci && <span className="ipucu block">{k.ogrenci.ogrenciNo}</span>}</td>
                  <td>{k.aktif ? "Açık" : "Kapalı"}{!k.epostaDogrulandi && <span className="ipucu block">E-posta doğrulanmadı</span>}</td>
                  <td>
                    {k.id === y.id ? <span className="ipucu">Senin hesabın</span> : (
                      <div className="flex flex-wrap gap-2">
                        <Form eylem={sifreSifirla.bind(null, k.id)}><Gonder ikincil onay={`${k.ad} ${k.soyad} için yeni geçici şifre üretilsin mi? Eski şifre çalışmaz olur.`}>Şifre sıfırla</Gonder></Form>
                        <Form eylem={etkinlikDegistir.bind(null, k.id, !k.aktif)}><Gonder ikincil>{k.aktif ? "Hesabı kapat" : "Hesabı aç"}</Gonder></Form>
                        {k.rol === "KOMISYON" && <Form eylem={baskanYap.bind(null, k.id, !k.baskan)}><Gonder ikincil>{k.baskan ? "Başkanlığı kaldır" : "Başkan yap"}</Gonder></Form>}
                        {k.ogrenci && (
                          <Form eylem={danismanAta.bind(null, k.id)} className="flex flex-wrap items-center gap-2">
                            <select className="girdi w-auto!" name="danismanId" aria-label={`${k.ad} ${k.soyad} için danışman`} defaultValue={k.ogrenci.danismanId ?? ""}><option value="">Danışman yok</option>{danismanlar.map((d) => <option key={d.id} value={d.id}>{d.ad} {d.soyad}</option>)}</select>
                            <Gonder ikincil>Ata</Gonder>
                          </Form>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <Bos>“{ara}” ile eşleşen kullanıcı yok.</Bos>}
    </>
  );
}
