import type { BasvuruVerisi } from "@/lib/basvuru";
import { DONEM_ADI, TUR_ADI } from "@/lib/durum";
import type { Bulgu } from "@/lib/isgunu";
import { uzunTarih } from "@/lib/tarih";

const GUNLER = ["Pazartesi", "salı", "çarşamba", "perşembe", "cuma", "cumartesi"];
const para = (n: number) => `${new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 2 }).format(n)} TL`;

export function BasvuruOzeti({ veri: v, bitis, gun }: { veri: BasvuruVerisi; bitis: string | null; gun: number | null }) {
  const { firma: f, yetkili: y } = v;
  const satirlar: [string, string | null][] = [
    ["Staj", `${TUR_ADI[v.tur]}, ${DONEM_ADI[v.donem].toLocaleLowerCase("tr")}${v.yurtdisi ? ", yurtdışında" : ""}`],
    ["Tarihler", v.baslangic && `${uzunTarih(v.baslangic)}${bitis ? ` - ${uzunTarih(bitis)}, ${gun} işgünü` : ""}`],
    ...(v.donem === "DONEM_ICI" ? [["Günler", v.haftaGunleri.map((g) => GUNLER[g - 1]).join(", ")] as [string, string]] : [["Cumartesi", v.cumartesiDahil ? "Öğrenci çalışacağını beyan etti" : "Çalışılmıyor"] as [string, string]]),
    ...(v.ek.gerekce ? [["Pazartesi başlamama sebebi", v.ek.gerekce] as [string, string]] : []),
    ...(v.donem === "DONEM_ICI" ? [["Ders durumu", v.ek.dersDurumu && (v.ek.dersDurumu === "DEVAM_EDIYOR" ? `Dersleri sürüyor. Ders günleri: ${v.ek.dersGunleri.map((g) => GUNLER[g - 1].toLocaleLowerCase("tr")).join(", ") || "belirtilmedi"}` : "Derslerini bitirdi, mezun durumda")] as [string, string | null]] : []),
    ...(v.ogrenci.oncekiStaj ? [["Önceki staj (beyan)", v.ogrenci.oncekiStaj] as [string, string]] : []),
    ["Firma", f.ad && `${f.ad}${f.kamuKurumu ? " (kamu kurumu)" : ""}`],
    ["Faaliyet alanı", f.faaliyetAlani],
    ["Adres", f.adres],
    ["Firma iletişimi", [f.telefon, f.eposta].filter(Boolean).join(", ") || null],
    ["Çalışan ve mühendis", f.calisanSayisi === null && f.muhendisSayisi === null ? null : `${f.calisanSayisi ?? "?"} çalışan, ${f.muhendisSayisi ?? "?"} mühendis${f.muhendisAlani ? ` (${f.muhendisAlani})` : ""}`],
    ["Sorumlu mühendis", [v.ek.sorumluAdSoyad, v.ek.sorumluUnvan].filter(Boolean).join(", ") || null],
    ["Yetkili", [y.adSoyad, y.unvan].filter(Boolean).join(", ") || null],
    ["Yetkili iletişimi", [y.telefon, y.eposta].filter(Boolean).join(", ") || null],
    ["Ücret", v.ucretli ? `${v.ucretTutari ? para(v.ucretTutari) : "Ödenecek"}${v.devletKatkisi ? ", işsizlik fonu katkısı istenecek" : ""}` : "Yok"],
  ];
  return (
    <dl className="sayfa grid gap-x-4 gap-y-2 p-5 sm:grid-cols-[11rem_1fr]">
      {satirlar.map(([ad, deger]) => (
        <div key={ad} className="contents">
          <dt className="text-soluk">{ad}</dt>
          <dd className="mb-2 min-w-0 break-words sm:mb-0">{deger || <span className="text-kase">Girilmedi</span>}</dd>
        </div>
      ))}
    </dl>
  );
}

const ISARET = { hata: ["Uygun değil", "border-kase"], uyari: ["Dikkat", "border-fosfor"], bilgi: ["Bilgi", "border-lacivert"] } as const;

export function Bulgular({ liste }: { liste: Bulgu[] }) {
  return (
    <ul className="grid gap-2.5">
      {liste.map((b) => (
        <li key={b.metin} className={`border-l-4 pl-3 ${ISARET[b.tur][1]}`}><strong>{ISARET[b.tur][0]}:</strong> {b.metin}</li>
      ))}
    </ul>
  );
}

export const boyutYaz = (b: number) => (b < 1024 * 1024 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1024 / 1024).toLocaleString("tr-TR", { maximumFractionDigits: 1 })} MB`);
