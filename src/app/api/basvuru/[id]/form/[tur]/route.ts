import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { apiKullanicisi, dosyaYaniti, hataYaniti, uuidMi } from "@/lib/api";
import { basvuruDurumu, basvuruOku } from "@/lib/basvuru-kaydi";
import { ek2Formu, ek3Listesi, kabulFormu, type UretimGirdisi } from "@/lib/belge/uret";
import { gunden } from "@/lib/tarih";
import { kaydet } from "@/lib/kayit";

const WORD = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const EXCEL = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const sablon = async (ad: string) => new Uint8Array(await readFile(join(process.cwd(), "sablonlar", ad)));

/** Başvuru bilgileriyle doldurulmuş resmî form */
export async function GET(_: Request, { params }: { params: Promise<{ id: string; tur: string }> }) {
  const k = await apiKullanicisi("OGRENCI", "KOMISYON");
  if (!k) return hataYaniti("Bu belgeyi görme yetkin yok.", 403);
  const { id, tur } = await params;
  const b = uuidMi(id) ? await basvuruOku(id, k.rol === "OGRENCI" ? k.id : undefined) : null;
  if (!b || (k.rol === "KOMISYON" && b.durum === "TASLAK")) return hataYaniti("Başvuru bulunamadı.", 404);

  const { veri, plan, eksikler, bilgilerTamam, oncekiStajlar, isgunu } = await basvuruDurumu(b);
  // Gönderilmiş başvuruda kayıtlı tarihler geçerlidir; kurallar sonradan değişse de form değişmez.
  const acik = b.durum === "TASLAK" || b.durum === "DUZELTME_GEREKLI";
  const bitis = acik ? plan?.bitis : b.bitis && gunden(b.bitis);
  if ((acik && !bilgilerTamam) || eksikler.length || !bitis) return hataYaniti("Form için önce başvuru bilgilerini tamamla.", 409);
  const girdi: UretimGirdisi = { veri, bitis, gunSayisi: acik ? isgunu : (b.gunSayisi ?? isgunu), oncekiStajlar };

  const yaz = veri.donem === "YAZ";
  const no = veri.ogrenci.ogrenciNo;
  let cikti: [Uint8Array<ArrayBuffer>, string, string];
  if (tur === "kabul") cikti = [kabulFormu(await sablon(yaz ? "ek1.docx" : "ek1a.docx"), girdi), WORD, `${yaz ? "EK-1" : "EK-1A"} ${no}.docx`];
  else if (tur === "ek2" && veri.devletKatkisi) cikti = [ek2Formu(await sablon("ek2.docx"), girdi), WORD, `EK-2 ${no}.docx`];
  else if (tur === "ek3") cikti = [ek3Listesi(await sablon("ek3.xlsx"), [girdi]), EXCEL, `EK-3 ${no}.xlsx`];
  else return hataYaniti("Bu form bulunamadı.", 404);

  await kaydet(k.id, "Form indirildi", b.id, cikti[2].split(" ")[0]);
  return dosyaYaniti(cikti[0], cikti[1], cikti[2], true);
}
