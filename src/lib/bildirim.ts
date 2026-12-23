import "server-only";
import { cache } from "react";
import type { BildirimKanali, Prisma } from "@/generated/prisma/client";
import { postaAyari } from "./bildirim-kanallari/ayar";
import { teamsAyari } from "./bildirim-kanallari/teams";
import { db } from "./db";

type Icerik = { baslik: string; metin: string; baglanti?: string };

/**
 * Her bildirim uygulama içinde görünür; kişinin açtığı dış kanallar için de birer kayıt eklenir.
 * Dış kanalları arka plandaki gönderici işler: posta sunucusu çökse de başvuru işlemi etkilenmez.
 */
async function yaz(tx: Prisma.TransactionClient, kim: Prisma.KullaniciWhereInput, i: Icerik) {
  const [kisiler, posta, telegram, teams] = await Promise.all([
    tx.kullanici.findMany({ where: { ...kim, aktif: true }, orderBy: { olusturuldu: "asc" }, select: { id: true, rol: true, epostaBildirimi: true, telegramSohbetId: true, _count: { select: { pushAbonelikleri: true } } } }),
    postaAyari(), db.gizliAyar.count({ where: { anahtar: "TELEGRAM_JETONU" } }), teamsAyari(),
  ]);
  const simdi = new Date();
  // Kanala yazan akışta komisyon bildirimi kişi sayısı kadar yinelenmez, bir kez gider.
  const kanalda = teams && !teams.kisiye && "rol" in kim ? kisiler.find((k) => k.rol === "KOMISYON")?.id : null;
  await tx.bildirim.createMany({
    data: kisiler.flatMap((k) => {
      const dis: BildirimKanali[] = [];
      if (k.epostaBildirimi && posta.adres) dis.push("EPOSTA");
      if (k.telegramSohbetId && telegram) dis.push("TELEGRAM");
      if (k._count.pushAbonelikleri) dis.push("PUSH");
      if (teams && (teams.kisiye || k.id === kanalda)) dis.push("TEAMS");
      return [{ ...i, kullaniciId: k.id, kanal: "UYGULAMA" as const }, ...dis.map((kanal) => ({ ...i, kullaniciId: k.id, kanal, sonrakiDeneme: simdi }))];
    }),
  });
}

export const bildir = (tx: Prisma.TransactionClient, kullaniciId: string, i: Icerik) => yaz(tx, { id: kullaniciId }, i);
export const roleBildir = (tx: Prisma.TransactionClient, rol: "KOMISYON" | "BURO", i: Icerik) => yaz(tx, { rol }, i);

export const okunmamisSayisi = cache((kullaniciId: string) => db.bildirim.count({ where: { kullaniciId, kanal: "UYGULAMA", okundu: null } }));

export const sonBildirimler = (kullaniciId: string, adet: number) =>
  db.bildirim.findMany({ where: { kullaniciId, kanal: "UYGULAMA" }, orderBy: { id: "desc" }, take: adet });
