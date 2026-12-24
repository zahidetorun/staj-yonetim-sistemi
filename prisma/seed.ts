import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcryptjs";
import { PrismaClient, type BasvuruDurumu } from "../src/generated/prisma/client";
import { tcGecerli } from "../src/lib/kimlik";
import { geciciSifre, ozetle, sifrele } from "../src/lib/sifreleme";
import { dbTarihi } from "../src/lib/tarih";
import { ayarVerileri, istemVerileri, kuralVerileri, sablonVerileri, takvimVerileri } from "./veriler";

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

// Var olan kayıtlara dokunmaz: yöneticinin panelden yaptığı değişiklikler korunur.
await db.ayar.createMany({ data: ayarVerileri.map((a, sira) => ({ ...a, sira })), skipDuplicates: true });
// Kuralların metni koddan gelir ve yenilenir; panelden yalnızca açılıp kapatılabilirler, o seçim korunur.
for (const { no, ...k } of kuralVerileri) await db.denetimKurali.upsert({ where: { no }, create: { no, ...k }, update: k });
await db.belgeSablonu.createMany({ data: sablonVerileri.map((s, sira) => ({ ...s, sira })), skipDuplicates: true });
await db.istemSablonu.createMany({ data: istemVerileri, skipDuplicates: true });
if ((await db.takvimOlayi.count()) === 0)
  await db.takvimOlayi.createMany({
    data: takvimVerileri.map(([ad, tur, b, s]) => ({ ad, tur, baslangic: dbTarihi(b), bitis: dbTarihi(s ?? b) })),
  });
console.log("Kurallar, takvim ve belge şablonları hazır.");

if (process.env.ORNEK_VERI === "1" && (await db.kullanici.count()) === 0) await ornekKullanicilar();
if (process.env.ILK_YONETICI_EPOSTA && !(await db.kullanici.findFirst({ where: { rol: "YONETICI" } }))) {
  const sifre = geciciSifre();
  await db.kullanici.create({
    data: { ad: "Sistem", soyad: "Yöneticisi", eposta: process.env.ILK_YONETICI_EPOSTA.trim().toLowerCase(), rol: "YONETICI", sifreHash: await bcrypt.hash(sifre, 12) },
  });
  console.log(`İlk yönetici eklendi. Geçici şifre: ${sifre}`);
}
await db.$disconnect();

/** Sağlaması tutan ama rastgele üretilmiş, kimseye ait olması amaçlanmayan numara */
function ornekTc(i: number) {
  const ilk = String(100000000 + i * 1111).split("").map(Number);
  const tek = ilk[0] + ilk[2] + ilk[4] + ilk[6] + ilk[8];
  const cift = ilk[1] + ilk[3] + ilk[5] + ilk[7];
  ilk.push((((tek * 7 - cift) % 10) + 10) % 10);
  ilk.push(ilk.reduce((a, b) => a + b, 0) % 10);
  const tc = ilk.join("");
  if (!tcGecerli(tc)) throw new Error("Örnek TC üretilemedi");
  return tc;
}

async function ornekKullanicilar() {
  const sifreHash = await bcrypt.hash(process.env.ORNEK_SIFRE ?? "SysDeneme2026", 12);
  const ortak = { sifreHash, sifreDegistirmeli: false };
  const ekle = (ad: string, soyad: string, eposta: string, rol: "KOMISYON" | "DANISMAN" | "BURO" | "YONETICI") =>
    db.kullanici.create({ data: { ...ortak, ad, soyad, eposta, rol } });

  await ekle("Yonca", "Yönetici", "yonetici@ornek.test", "YONETICI");
  const komisyon = await ekle("Kerem", "Komisyon", "komisyon@ornek.test", "KOMISYON");
  await db.kullanici.create({ data: { ...ortak, ad: "Belgin", soyad: "Başkan", eposta: "baskan@ornek.test", rol: "KOMISYON", baskan: true } });
  const danisman = await ekle("Derya", "Danışman", "danisman@ornek.test", "DANISMAN");
  await ekle("Barış", "Büro", "buro@ornek.test", "BURO");

  const firmalar = await Promise.all(
    [
      { ad: "Örnek Yazılım A.Ş.", faaliyetAlani: "Web yazılımı", calisanSayisi: 34, muhendisSayisi: 12, muhendisAlani: "Bilgisayar" },
      { ad: "Deneme Gömülü Sistemler Ltd.", faaliyetAlani: "Gömülü donanım", calisanSayisi: 11, muhendisSayisi: 4, muhendisAlani: "Elektronik, Bilgisayar" },
      { ad: "Test Belediyesi Bilgi İşlem", faaliyetAlani: "Kamu bilişim hizmetleri", calisanSayisi: 220, muhendisSayisi: 6, muhendisAlani: "Bilgisayar", kamuKurumu: true },
    ].map((data) => db.firma.create({ data })),
  );

  const ogrenciler: [string, string, BasvuruDurumu[]][] = [
    ["Öykü", "Öğrenci", ["KABUL", "KOMISYONDA"]],
    ["Deniz", "Deneme", ["KOMISYONDA"]],
    ["Ece", "Örnek", ["DUZELTME_GEREKLI"]],
    ["Mert", "Test", ["ONAYLANDI"]],
    ["Selin", "Taslak", []],
    ["Arda", "Numune", ["KABUL"]],
  ];
  for (const [i, [ad, soyad, durumlar]] of ogrenciler.entries()) {
    const tc = ornekTc(i + 1);
    const o = await db.kullanici.create({
      data: {
        ...ortak, ad, soyad, rol: "OGRENCI", telefon: `0500 000 00 ${String(i + 1).padStart(2, "0")}`,
        eposta: i === 0 ? "ogrenci@ornek.test" : `ogrenci${i + 1}@ornek.test`,
        ogrenci: {
          create: {
            ogrenciNo: `2023137099${String(i + 1).padStart(2, "0")}`, tcSifreli: sifrele(tc), tcOzet: ozetle(tc),
            dogumTarihi: dbTarihi(`2004-0${i + 1}-15`), danismanId: danisman.id,
          },
        },
      },
    });
    for (const [j, durum] of durumlar.entries()) {
      const kabul = durum === "KABUL";
      await db.stajBasvurusu.create({
        data: {
          ogrenciId: o.id, firmaId: firmalar[(i + j) % 3].id, tur: j === 0 ? "STAJ_I" : "STAJ_II", durum,
          donem: kabul ? "YAZ" : "DONEM_ICI",
          // Yaz: hafta içi 20 gün. Dönem içi: pazartesi-salı-çarşamba 20 gün (Ramazan Bayramı ve arifesi hariç).
          baslangic: dbTarihi(kabul ? "2026-07-20" : "2027-02-08"), bitis: dbTarihi(kabul ? "2026-08-14" : "2027-03-30"),
          haftaGunleri: kabul ? [] : [1, 2, 3], gunSayisi: 20, kabulEdilenGun: kabul ? 20 : null,
          gonderildi: new Date(kabul ? "2026-06-22T09:00:00Z" : `2026-12-${10 + i}T09:00:00Z`),
          komisyonNotu: durum === "DUZELTME_GEREKLI" ? "Firma kaşesi okunmuyor. Formu yeniden tarayıp yükle." : null,
          durumGecmisi: { create: { yeni: durum, yapanId: kabul || durum === "ONAYLANDI" ? komisyon.id : o.id } },
        },
      });
    }
  }

  // Stajını bitirmiş, defterini teslim edecek öğrenci (Faz 5 denemesi)
  const tc = ornekTc(7);
  const bitiren = await db.kullanici.create({
    data: {
      ...ortak, ad: "Zeynep", soyad: "Defterli", rol: "OGRENCI", telefon: "0500 000 00 07", eposta: "ogrenci7@ornek.test",
      ogrenci: { create: { ogrenciNo: "202313709907", tcSifreli: sifrele(tc), tcOzet: ozetle(tc), dogumTarihi: dbTarihi("2004-07-15"), danismanId: danisman.id } },
    },
  });
  await db.stajBasvurusu.create({
    data: {
      ogrenciId: bitiren.id, firmaId: firmalar[0].id, tur: "STAJ_I", donem: "DONEM_ICI", durum: "TESLIM_BEKLENIYOR",
      baslangic: dbTarihi("2026-11-09"), bitis: dbTarihi("2026-12-04"), haftaGunleri: [1, 2, 3, 4, 5], gunSayisi: 20, gonderildi: new Date("2026-10-08T09:00:00Z"),
      durumGecmisi: { create: { yeni: "TESLIM_BEKLENIYOR", aciklama: "Staj tarihi doldu" } },
    },
  });
  console.log("Örnek hesaplar ve başvurular eklendi.");
}
