import type { Metadata } from "next";
import { Form, Gonder } from "@/components/form";
import { Baslik } from "@/components/kabuk";
import { gizliOku, postaAyari, siteAdresi } from "@/lib/bildirim-kanallari/ayar";
import { smtpOku, yerelSunucu } from "@/lib/bildirim-kanallari/kurallar";
import { teamsAyari } from "@/lib/bildirim-kanallari/teams";
import { db } from "@/lib/db";
import { geriAdresi, microsoftAyari } from "@/lib/microsoft";
import { rolGerekli } from "@/lib/oturum";
import { zamanYaz } from "@/lib/tarih";
import { denemePostasi, gmailKaydet, microsoftKaydet, microsoftSil, siteKaydet, smtpKaydet, smtpSifirla, teamsKaydet, teamsSil, telegramKaydet, telegramSil } from "./islemler";

export const metadata: Metadata = { title: "Bildirim kanalları" };
const KANALLAR = { EPOSTA: "E-posta", TELEGRAM: "Telegram", PUSH: "Cihaz bildirimi", TEAMS: "Teams" } as const;

export default async function Kanallar() {
  await rolGerekli("YONETICI");
  const dis = { kanal: { not: "UYGULAMA" as const }, olusturuldu: { gte: new Date(Date.now() - 7 * 86_400_000) } };
  const [posta, bot, site, giden, bekleyen, basarisiz, sorunlar, teams, microsoft, geri] = await Promise.all([
    postaAyari(), gizliOku("TELEGRAM_BOTU"), siteAdresi(),
    db.bildirim.groupBy({ by: ["kanal"], where: { ...dis, gonderildi: { not: null } }, _count: true }),
    db.bildirim.groupBy({ by: ["kanal"], where: { ...dis, gonderildi: null, sonrakiDeneme: { not: null } }, _count: true }),
    db.bildirim.groupBy({ by: ["kanal"], where: { ...dis, gonderildi: null, sonrakiDeneme: null }, _count: true }),
    db.bildirim.findMany({ where: { ...dis, gonderildi: null, hata: { not: null } }, orderBy: { id: "desc" }, take: 5, select: { id: true, kanal: true, hata: true, olusturuldu: true } }),
    teamsAyari(), microsoftAyari(), geriAdresi(),
  ]);
  const smtp = smtpOku(posta.adres);
  const [, ad = "Staj Yönetim Sistemi", adres = ""] = /^(.*?)\s*<(.+)>$/.exec(posta.gonderen) ?? [];
  const say = (l: typeof giden, k: string) => l.find((x) => x.kanal === k)?._count ?? 0;
  return (
    <>
      <Baslik aciklama="Bildirimlerin hangi posta sunucusundan ve hangi Telegram botundan gideceği. Şifre ve jeton şifrelenerek saklanır, bir daha gösterilmez.">Bildirim kanalları</Baslik>
      <div className="grid max-w-4xl gap-8">
        <section className="sayfa overflow-x-auto">
          <h2 className="px-5 pt-5 text-xl">Son 7 gün</h2>
          <table className="tablo mt-2">
            <thead><tr><th>Kanal</th><th>Gönderildi</th><th>Bekliyor</th><th>Gönderilemedi</th></tr></thead>
            <tbody>{Object.entries(KANALLAR).map(([k, a]) => <tr key={k}><td>{a}</td><td>{say(giden, k)}</td><td>{say(bekleyen, k)}</td><td>{say(basarisiz, k)}</td></tr>)}</tbody>
          </table>
          {sorunlar.length > 0 && (
            <ul className="grid gap-2 border-t border-cizgi p-5">
              {sorunlar.map((s) => <li key={String(s.id)} className="border-l-4 border-kase pl-3 break-words">{KANALLAR[s.kanal as keyof typeof KANALLAR]}, {zamanYaz(s.olusturuldu)}: {s.hata}</li>)}
            </ul>
          )}
        </section>

        <section className="sayfa p-5">
          <h2 className="text-xl">E-posta</h2>
          <p className="ipucu mb-4 max-w-2xl">{!posta.adres ? "Posta sunucusu yok; e-posta gönderilmiyor." : yerelSunucu(posta.adres) ? "Postalar şimdi sahte posta kutusuna düşüyor. Gerçek sunucuyu kaydettiğinde öğrencilere ve staj bürosuna gerçekten posta gider, girişte de şifreden sonra e-postaya gelen kod sorulur." : "Gerçek posta sunucusu bağlı; postalar alıcılara gidiyor, girişte e-postaya kod gönderiliyor (.test ile biten örnek hesaplar dışında)."}</p>
          <Form eylem={gmailKaydet} temizle className="grid gap-4 sm:grid-cols-2">
            <label className="alan"><span>Gmail adresi</span><input className="girdi" name="gmail" type="email" autoComplete="off" required defaultValue={smtp?.sunucu === "smtp.gmail.com" ? smtp.kullanici : ""} /></label>
            <label className="alan"><span>Uygulama şifresi (16 harf)</span><input className="girdi" name="uygulamaSifresi" type="password" autoComplete="off" required /><span className="ipucu"><a className="bag" href="https://myaccount.google.com/apppasswords" target="_blank" rel="noreferrer">Google&apos;dan al</a>; Gmail şifren değildir.</span></label>
            <div><Gonder>Gmail&apos;i bağla</Gonder></div>
          </Form>
          <details className="mt-6 border-t border-cizgi pt-5">
          <summary className="mb-4 cursor-pointer font-semibold">Başka bir posta sunucusu kullan</summary>
          <Form eylem={smtpKaydet} className="grid gap-4 sm:grid-cols-2">
            <label className="alan"><span>Sunucu</span><input className="girdi" name="sunucu" required defaultValue={smtp?.sunucu} /></label>
            <label className="alan"><span>Port</span><input className="girdi" name="port" type="number" min={1} max={65535} required defaultValue={smtp?.port ?? 587} /></label>
            <label className="alan"><span>Kullanıcı adı</span><input className="girdi" name="kullanici" autoComplete="off" defaultValue={smtp?.kullanici} /></label>
            <label className="alan"><span>Şifre</span><input className="girdi" name="sifre" type="password" autoComplete="new-password" />{smtp?.sifre && <span className="ipucu">Kayıtlı. Değiştirmeyeceksen boş bırak.</span>}</label>
            <label className="alan"><span>Gönderen adı</span><input className="girdi" name="gonderenAd" required defaultValue={ad} /></label>
            <label className="alan"><span>Gönderen adresi</span><input className="girdi" name="gonderenAdres" type="email" required defaultValue={adres} /></label>
            <div><Gonder>Posta ayarını kaydet</Gonder></div>
          </Form>
          </details>
          <div className="mt-6 flex flex-wrap items-end gap-x-8 gap-y-5 border-t border-cizgi pt-5">
            <Form eylem={denemePostasi} className="grid gap-3 sm:grid-cols-[20rem_auto] sm:items-end">
              <label className="alan"><span>Deneme postasının gideceği adres</span><input className="girdi" name="kime" type="email" required /></label>
              <div><Gonder ikincil>Deneme postası gönder</Gonder></div>
            </Form>
            {posta.panelden && <Form eylem={smtpSifirla}><Gonder ikincil onay="Kayıtlı posta sunucusu silinsin ve başlangıç ayarına dönülsün mü?">Başlangıç ayarına dön</Gonder></Form>}
          </div>
        </section>

        <section className="sayfa p-5">
          <h2 className="text-xl">Telegram botu</h2>
          <p className="ipucu mb-4 max-w-2xl">{bot ? `@${bot} bağlı. Başka bir bot kaydedersen herkesin Telegram'ı yeniden bağlaması gerekir.` : "Telegram'da @BotFather'a /newbot yaz, verdiği jetonu buraya yapıştır. Jetonu başka kimseyle paylaşma."}</p>
          <Form temizle eylem={telegramKaydet} className="grid max-w-xl gap-4">
            <label className="alan"><span>Bot jetonu</span><input className="girdi" name="jeton" type="password" autoComplete="off" required /></label>
            <div><Gonder>Botu bağla</Gonder></div>
          </Form>
          {bot && <Form eylem={telegramSil} className="mt-4"><Gonder ikincil onay="Bot kaldırılsın mı? Bağlı herkesin Telegram bildirimi kesilir.">Botu kaldır</Gonder></Form>}
        </section>

        <section className="sayfa p-5">
          <h2 className="text-xl">Microsoft Teams</h2>
          <p className="ipucu mb-4 max-w-2xl">{teams ? `Bağlı; ${teams.kisiye ? "bildirimler kişilere yazılıyor" : "komisyon bildirimleri kanala düşüyor"}. ` : ""}Teams&apos;te Workflows (İş Akışları) uygulamasından “When a Teams webhook request is received” akışını kur, verdiği adresi buraya yapıştır. Akış kurmak için okulun Teams yöneticisinin izni gerekebilir.</p>
          <Form temizle eylem={teamsKaydet} className="grid max-w-xl gap-4">
            <label className="alan"><span>Akış adresi</span><input className="girdi" name="adres" type="password" autoComplete="off" required /></label>
            <label className="alan"><span>İletiler nereye gitsin?</span><select className="girdi" name="kisiye" defaultValue={teams?.kisiye ? "evet" : "hayir"}><option value="hayir">Komisyonun kanalına (yalnızca komisyon bildirimleri)</option><option value="evet">Kişilere (akış “alici” alanındaki e-postaya yazmalı)</option></select></label>
            <div><Gonder>Teams&apos;i bağla ve dene</Gonder></div>
          </Form>
          {teams && <Form eylem={teamsSil} className="mt-4"><Gonder ikincil onay="Teams bağlantısı kaldırılsın mı?">Bağlantıyı kaldır</Gonder></Form>}
        </section>

        <section className="sayfa p-5">
          <h2 className="text-xl">Microsoft ile giriş</h2>
          <p className="ipucu mb-4 max-w-2xl">{microsoft ? "Açık. " : "Kapalı; numara ve şifreyle giriş çalışıyor. "}Okulun bilgi işlemi Microsoft Entra&apos;da bir uygulama kaydı açmalı (yalnızca bu kuruluşun hesapları, web). Yönlendirme adresi olarak şunu yazsın: <strong className="break-all">{geri}</strong></p>
          <Form temizle eylem={microsoftKaydet} className="grid max-w-xl gap-4">
            <label className="alan"><span>Kiracı kimliği (Directory ID)</span><input className="girdi" name="kiraci" autoComplete="off" required defaultValue={microsoft?.kiraci} /></label>
            <label className="alan"><span>Uygulama kimliği (Application ID)</span><input className="girdi" name="istemciId" autoComplete="off" required defaultValue={microsoft?.istemciId} /></label>
            <label className="alan"><span>İstemci sırrı (Client secret)</span><input className="girdi" name="sir" type="password" autoComplete="off" required /></label>
            <div><Gonder>Microsoft girişini aç</Gonder></div>
          </Form>
          {microsoft && <Form eylem={microsoftSil} className="mt-4"><Gonder ikincil onay="Microsoft ile giriş kapatılsın mı?">Kapat</Gonder></Form>}
        </section>

        <section className="sayfa p-5">
          <h2 className="text-xl">Site adresi</h2>
          <p className="ipucu mb-4 max-w-2xl">E-posta ve Telegram&apos;daki “aç” bağlantıları bu adrese gider. Telefondan kullanım ve cihaz bildirimleri için site HTTPS ile yayında olmalı.</p>
          <Form eylem={siteKaydet} className="grid max-w-xl gap-4">
            <label className="alan"><span>Adres</span><input className="girdi" name="adres" type="url" required defaultValue={site} /></label>
            <div><Gonder>Adresi kaydet</Gonder></div>
          </Form>
        </section>
      </div>
    </>
  );
}
