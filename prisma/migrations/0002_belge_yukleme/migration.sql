-- DropIndex
DROP INDEX "belge_depoAnahtari_key";

-- AlterTable
ALTER TABLE "staj_basvurusu" ADD COLUMN     "devletKatkisi" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "belge" DROP COLUMN "depoAnahtari",
ADD COLUMN     "gecerli" BOOLEAN NOT NULL DEFAULT true;

-- CreateTable
CREATE TABLE "belge_icerigi" (
    "belgeId" UUID NOT NULL,
    "veriSifreli" BYTEA NOT NULL,

    CONSTRAINT "belge_icerigi_pkey" PRIMARY KEY ("belgeId")
);

-- AddForeignKey
ALTER TABLE "belge_icerigi" ADD CONSTRAINT "belge_icerigi_belgeId_fkey" FOREIGN KEY ("belgeId") REFERENCES "belge"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Faz 1 verisindeki düzeltme: EK-2 formunun üst bilgisinde revizyon 02 yazıyor
UPDATE "belge_sablonu" SET "revizyonNo" = '02' WHERE "kod" = 'EK2' AND "revizyonNo" = '01';

UPDATE "belge_sablonu" SET "aciklama" = 'Senden istenmez; başvuru bilgilerinden sistem hazırlar' WHERE "kod" = 'EK3';
UPDATE "belge_sablonu" SET "aciklama" = 'Ücretli stajda; firma ücretin bir kısmını işsizlik fonundan isteyecekse' WHERE "kod" = 'EK2';
