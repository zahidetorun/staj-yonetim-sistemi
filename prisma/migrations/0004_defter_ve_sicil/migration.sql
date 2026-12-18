-- DropIndex
DROP INDEX "sicil_fisi_depoAnahtari_key";

-- AlterTable
ALTER TABLE "staj_basvurusu" ADD COLUMN     "obsGirildi" TIMESTAMP(3),
ADD COLUMN     "teslimEdildi" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "defter_ozeti" DROP COLUMN "model",
ADD COLUMN     "basladi" TIMESTAMP(3),
ADD COLUMN     "bulgular" JSONB,
ADD COLUMN     "deneme" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "durum" "DenetimDurumu" NOT NULL DEFAULT 'BEKLIYOR',
ADD COLUMN     "hata" TEXT,
ADD COLUMN     "yontem" TEXT,
ALTER COLUMN "ozetSifreli" DROP NOT NULL;

-- AlterTable
ALTER TABLE "sicil_fisi" DROP COLUMN "depoAnahtari",
ADD COLUMN     "guncellendi" TIMESTAMP(3) NOT NULL,
ALTER COLUMN "devam" SET NOT NULL,
ALTER COLUMN "sorumluluk" SET NOT NULL,
ALTER COLUMN "isiVaktindeYapma" SET NOT NULL,
ALTER COLUMN "grupCalismasi" SET NOT NULL,
ALTER COLUMN "kendiniGelistirme" SET NOT NULL;

-- CreateIndex
CREATE INDEX "defter_ozeti_durum_olusturuldu_idx" ON "defter_ozeti"("durum", "olusturuldu");

-- CreateIndex
CREATE INDEX "sicil_fisi_teslimAlindi_idx" ON "sicil_fisi"("teslimAlindi");
