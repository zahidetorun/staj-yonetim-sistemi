import type { Metadata } from "next";
import Link from "next/link";
import { Baslik, Bos, Kabuk } from "@/components/kabuk";
import { KuralFormu } from "@/components/kural-formu";
import { db } from "@/lib/db";
import { ESNETME_ISLEMLERI } from "@/lib/durum";
import { baskanGerekli } from "@/lib/oturum";
import { zamanYaz } from "@/lib/tarih";

export const metadata: Metadata = { title: "Başkanlık" };

export default async function Baskanlik() {
  const k = await baskanGerekli();
  const kayitlar = await db.erisimKaydi.findMany({ where: { islem: { in: [...ESNETME_ISLEMLERI] } }, orderBy: { id: "desc" }, take: 50, include: { kullanici: { select: { ad: true, soyad: true } } } });
  const idler = kayitlar.flatMap((x) => x.hedef ?? []);
  const basvurular = new Map((await db.stajBasvurusu.findMany({ where: { id: { in: idler } }, select: { id: true, durum: true, ogrenci: { select: { ogrenciNo: true, kullanici: { select: { ad: true, soyad: true } } } } } })).map((b) => [b.id, b]));
  return (
    <Kabuk kullanici={k}>
      <Baslik aciklama="Bu sayfayı yalnızca komisyon başkanı görür. Başvuru inceleme ve onay yetkileri iki üyede de aynıdır.">Başkanlık</Baslik>
      <section className="mb-12">
        <h2 className="mb-4 text-2xl">Süresi esnetilen başvurular</h2>
        {kayitlar.length ? (
          <div className="sayfa overflow-x-auto">
            <table className="tablo">
              <thead><tr><th scope="col">Zaman</th><th scope="col">Öğrenci</th><th scope="col">İşlem</th><th scope="col">Kim yaptı</th></tr></thead>
              <tbody>
                {kayitlar.map((x) => {
                  const b = x.hedef ? basvurular.get(x.hedef) : undefined;
                  const ad = b && `${b.ogrenci.kullanici.ad} ${b.ogrenci.kullanici.soyad}, ${b.ogrenci.ogrenciNo}`;
                  return (
                    <tr key={x.id}>
                      <td className="whitespace-nowrap">{zamanYaz(x.zaman)}</td>
                      <td>{!b ? "Silinmiş başvuru" : b.durum === "TASLAK" ? ad : <Link className="bag" href={`/komisyon/basvuru/${b.id}`}>{ad}</Link>}</td>
                      <td>{x.islem}</td>
                      <td>{x.kullanici ? `${x.kullanici.ad} ${x.kullanici.soyad}` : "Bilinmiyor"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : <Bos>Süresi esnetilen başvuru yok.</Bos>}
      </section>
      <section>
        <h2 className="mb-1 text-2xl">Staj kuralları</h2>
        <p className="mb-4 text-soluk">Planlayıcı ve denetim bu değerleri kullanır. Değişiklik yeni hesaplamalara hemen yansır.</p>
        <KuralFormu />
      </section>
    </Kabuk>
  );
}
