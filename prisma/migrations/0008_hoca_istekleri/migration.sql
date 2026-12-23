-- CreateEnum
CREATE TYPE "DersDurumu" AS ENUM ('DEVAM_EDIYOR', 'DERSLERI_BITTI');

-- CreateEnum
CREATE TYPE "TalepTuru" AS ENUM ('IPTAL', 'TARIH');

-- CreateEnum
CREATE TYPE "TalepNedeni" AS ENUM ('ISYERI', 'SAGLIK', 'DIGER');

-- CreateEnum
CREATE TYPE "TalepDurumu" AS ENUM ('BEKLIYOR', 'KABUL', 'RED');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "BelgeTuru" ADD VALUE 'DERS_PROGRAMI';
ALTER TYPE "BelgeTuru" ADD VALUE 'TRANSKRIPT';

-- AlterEnum
ALTER TYPE "BildirimKanali" ADD VALUE 'TEAMS';

-- AlterEnum
ALTER TYPE "SoruDurumu" ADD VALUE 'KONTROL_BEKLIYOR';

-- AlterTable
ALTER TABLE "chat_sorusu" ADD COLUMN     "kaynak" TEXT,
ADD COLUMN     "yapayZeka" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "kullanici" ADD COLUMN     "baskan" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "epostaDogrulandi" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP;

-- AlterTable
ALTER TABLE "ogrenci" ADD COLUMN     "oncekiStaj" TEXT;

-- AlterTable
ALTER TABLE "staj_basvurusu" ADD COLUMN     "baslangicGerekcesi" TEXT,
ADD COLUMN     "belgeTeslimAlindi" DATE,
ADD COLUMN     "dersDurumu" "DersDurumu",
ADD COLUMN     "dersGunleri" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
ADD COLUMN     "duzeltmeKapsami" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "incelemeBasladi" TIMESTAMP(3),
ADD COLUMN     "inceleyenId" UUID,
ADD COLUMN     "sorumluAdSoyad" TEXT,
ADD COLUMN     "sorumluUnvan" TEXT,
ADD COLUMN     "sureEsnetildi" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "degisiklik_talebi" (
    "id" SERIAL NOT NULL,
    "basvuruId" UUID NOT NULL,
    "tur" "TalepTuru" NOT NULL,
    "neden" "TalepNedeni" NOT NULL,
    "aciklama" TEXT NOT NULL,
    "yeniBaslangic" DATE,
    "durum" "TalepDurumu" NOT NULL DEFAULT 'BEKLIYOR',
    "yanit" TEXT,
    "kararVerenId" UUID,
    "kararZamani" TIMESTAMP(3),
    "olusturuldu" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "degisiklik_talebi_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "on_kontrol" (
    "belgeId" UUID NOT NULL,
    "durum" "DenetimDurumu" NOT NULL DEFAULT 'BEKLIYOR',
    "deneme" INTEGER NOT NULL DEFAULT 0,
    "basladi" TIMESTAMP(3),
    "bitti" TIMESTAMP(3),
    "hata" TEXT,
    "sonuc" JSONB,
    "yanit" JSONB,
    "olusturuldu" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "on_kontrol_pkey" PRIMARY KEY ("belgeId")
);

-- CreateIndex
CREATE INDEX "degisiklik_talebi_durum_olusturuldu_idx" ON "degisiklik_talebi"("durum", "olusturuldu");

-- CreateIndex
CREATE INDEX "degisiklik_talebi_basvuruId_idx" ON "degisiklik_talebi"("basvuruId");

-- CreateIndex
CREATE INDEX "on_kontrol_durum_olusturuldu_idx" ON "on_kontrol"("durum", "olusturuldu");

-- AddForeignKey
ALTER TABLE "staj_basvurusu" ADD CONSTRAINT "staj_basvurusu_inceleyenId_fkey" FOREIGN KEY ("inceleyenId") REFERENCES "kullanici"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "degisiklik_talebi" ADD CONSTRAINT "degisiklik_talebi_basvuruId_fkey" FOREIGN KEY ("basvuruId") REFERENCES "staj_basvurusu"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "degisiklik_talebi" ADD CONSTRAINT "degisiklik_talebi_kararVerenId_fkey" FOREIGN KEY ("kararVerenId") REFERENCES "kullanici"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "on_kontrol" ADD CONSTRAINT "on_kontrol_belgeId_fkey" FOREIGN KEY ("belgeId") REFERENCES "belge"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Hoca: formlarda 20 gün yazsa da 10 gün esastır. Yöneticinin panelden değiştirdiği değere dokunulmaz.
UPDATE "ayar" SET "deger" = '10' WHERE "anahtar" = 'basvuru.onceden_gun' AND "deger" = '20';
UPDATE "ayar" SET "aciklama" = 'Formlarda 20 gün yazsa da komisyon 10 günü esas alır. Geç kalan başvurabilir, stajının geçersiz sayılabileceği yazılır.', "kaynak" = 'Staj komisyonu' WHERE "anahtar" = 'basvuru.onceden_gun';
UPDATE "ayar" SET "ad" = 'Yaz başvurularının öğrenciye yazılan son günü' WHERE "anahtar" = 'basvuru.yaz_son';
UPDATE "ayar" SET "aciklama" = 'Başka bir gün seçen öğrenciden sebebini yazması istenir, başvurusu engellenmez.' WHERE "anahtar" = 'staj.pazartesi_baslar';
UPDATE "ayar" SET "ad" = 'Yaz stajı evrakı için ilan edilen son gün', "aciklama" = 'Yalnızca bu tarihin yılındaki stajlara uygulanır. O yıl için ilan yoksa güz dönemi başlangıcına aşağıdaki gün sayısı eklenir.' WHERE "anahtar" = 'teslim.yaz_son';
UPDATE "ayar" SET "deger" = 'hayir', "aciklama" = 'Hayır: arife resmî tatil gibi atlanır. Bu tarihten önce gönderilmiş başvuruların tarihleri değişmez.', "kaynak" = 'Staj komisyonu' WHERE "anahtar" = 'staj.yarim_gun_sayilir' AND "deger" = 'evet';

-- Yapay zekâ, açıkça yazmayan izin sorularına evet ya da hayır demesin
UPDATE "istem_sablonu" SET "metin" = replace("metin", 'Bilgiler soruyu yanıtlamıyorsa durum bilmiyorum olsun.', 'Bilgiler soruyu yanıtlamıyorsa durum bilmiyorum olsun. Bilgilerde yanıt başka sözcüklerle geçiyorsa durum yanit olsun. Bir şeye izin olup olmadığı soruluyorsa ve bilgilerde yazmıyorsa evet ya da hayır deme.') WHERE "kod" = 'chatbot' AND "metin" NOT LIKE '%evet ya da hayır deme%';
