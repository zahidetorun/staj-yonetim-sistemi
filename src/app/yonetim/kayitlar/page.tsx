import type { Metadata } from "next";
import { Baslik } from "@/components/kabuk";
import { db } from "@/lib/db";
import { rolGerekli } from "@/lib/oturum";
import { zamanYaz } from "@/lib/tarih";

export const metadata: Metadata = { title: "Erişim kaydı" };

export default async function Kayitlar() {
  await rolGerekli("YONETICI");
  const kayitlar = await db.erisimKaydi.findMany({
    orderBy: { id: "desc" }, take: 200, include: { kullanici: { select: { ad: true, soyad: true } } },
  });
  return (
    <>
      <Baslik aciklama="KVKK gereği tutulan son 200 işlem. Panelden değiştirilemez.">Erişim kaydı</Baslik>
      <div className="sayfa overflow-x-auto">
        <table className="tablo">
          <thead><tr><th scope="col">Zaman</th><th scope="col">Kim</th><th scope="col">İşlem</th><th scope="col">Ayrıntı</th></tr></thead>
          <tbody>
            {kayitlar.map((k) => (
              <tr key={k.id}>
                <td className="whitespace-nowrap">{zamanYaz(k.zaman)}</td>
                <td>{k.kullanici ? `${k.kullanici.ad} ${k.kullanici.soyad}` : "Bilinmiyor"}</td>
                <td>{k.islem}</td>
                <td className="text-sm break-all">{[k.hedef, k.ayrinti].filter(Boolean).join(": ")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
