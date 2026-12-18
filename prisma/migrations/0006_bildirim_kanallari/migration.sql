-- AlterEnum
ALTER TYPE "BildirimKanali" ADD VALUE 'PUSH';

-- AlterTable
ALTER TABLE "kullanici" ADD COLUMN     "epostaBildirimi" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "telegramKodBitis" TIMESTAMP(3),
ADD COLUMN     "telegramKodOzet" TEXT;

-- AlterTable
ALTER TABLE "bildirim" ADD COLUMN     "deneme" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "sonrakiDeneme" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "push_abonelik" (
    "adres" TEXT NOT NULL,
    "p256dh" TEXT NOT NULL,
    "auth" TEXT NOT NULL,
    "kullaniciId" UUID NOT NULL,
    "olusturuldu" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "push_abonelik_pkey" PRIMARY KEY ("adres")
);

-- CreateTable
CREATE TABLE "hatirlatma" (
    "basvuruId" UUID NOT NULL,
    "kod" TEXT NOT NULL,
    "olusturuldu" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "hatirlatma_pkey" PRIMARY KEY ("basvuruId","kod")
);

-- CreateTable
CREATE TABLE "gizli_ayar" (
    "anahtar" TEXT NOT NULL,
    "degerSifreli" TEXT NOT NULL,
    "guncellendi" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "gizli_ayar_pkey" PRIMARY KEY ("anahtar")
);

-- CreateIndex
CREATE INDEX "push_abonelik_kullaniciId_idx" ON "push_abonelik"("kullaniciId");

-- CreateIndex
CREATE UNIQUE INDEX "kullanici_telegramSohbetId_key" ON "kullanici"("telegramSohbetId");

-- CreateIndex
CREATE UNIQUE INDEX "kullanici_telegramKodOzet_key" ON "kullanici"("telegramKodOzet");

-- CreateIndex
CREATE INDEX "bildirim_sonrakiDeneme_idx" ON "bildirim"("sonrakiDeneme");

-- AddForeignKey
ALTER TABLE "push_abonelik" ADD CONSTRAINT "push_abonelik_kullaniciId_fkey" FOREIGN KEY ("kullaniciId") REFERENCES "kullanici"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hatirlatma" ADD CONSTRAINT "hatirlatma_basvuruId_fkey" FOREIGN KEY ("basvuruId") REFERENCES "staj_basvurusu"("id") ON DELETE CASCADE ON UPDATE CASCADE;
