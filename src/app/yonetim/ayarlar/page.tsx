import type { Metadata } from "next";
import { Form, Gonder } from "@/components/form";
import { Baslik } from "@/components/kabuk";
import { db } from "@/lib/db";
import { rolGerekli } from "@/lib/oturum";
import { ayarlariKaydet } from "../islemler";

export const metadata: Metadata = { title: "Staj kuralları" };

export default async function Ayarlar() {
  await rolGerekli("YONETICI");
  const gruplar = Object.entries(Object.groupBy(await db.ayar.findMany({ orderBy: { sira: "asc" } }), (a) => a.grup));
  return (
    <>
      <Baslik aciklama="Planlayıcı, adım listesi ve denetim bu değerleri kullanır. Değişiklik yeni hesaplamalara hemen yansır.">Staj kuralları</Baslik>
      <Form eylem={ayarlariKaydet} className="grid gap-8">
        {gruplar.map(([grup, liste]) => (
          <fieldset key={grup} className="sayfa min-w-0 p-5">
            <legend className="sr-only">{grup}</legend>
            <h2 aria-hidden className="mb-2 text-xl">{grup}</h2>
            {liste!.map((a) => {
              const ortak = { className: "girdi", name: a.anahtar, id: a.anahtar, defaultValue: a.deger, "aria-describedby": `${a.anahtar}-not` };
              return (
                <div key={a.anahtar} className="grid gap-x-8 gap-y-2 border-t border-cizgi py-3.5 sm:grid-cols-[1fr_15rem]">
                  <div>
                    <label htmlFor={a.anahtar} className="font-semibold">{a.ad}</label>
                    <p id={`${a.anahtar}-not`} className="ipucu">{a.aciklama} {a.kaynak && `Kaynak: ${a.kaynak}`}</p>
                  </div>
                  {a.tur === "EVET_HAYIR" ? (
                    <select {...ortak}><option value="evet">Evet</option><option value="hayir">Hayır</option></select>
                  ) : (
                    <input {...ortak} required type={a.tur === "SAYI" ? "number" : a.tur === "TARIH" ? "date" : a.tur === "EPOSTA" ? "email" : "text"} {...(a.tur === "AY_GUN" && { pattern: "\\d{2}-\\d{2}", title: "Ay-gün, örneğin 06-01" })} />
                  )}
                </div>
              );
            })}
          </fieldset>
        ))}
        <div><Gonder>Kuralları kaydet</Gonder></div>
      </Form>
    </>
  );
}
