const ARALIK_MS = 10_000;

/** Sunucu açılınca arka plan işlerini başlatır: belge denetimi, defter okuma, tarihle ilerleyen durumlar, bildirimler. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const [{ denetimleriIsle }, { defterleriIsle }, { stajlariIlerlet }, { bilgiyiEsitle }, { bildirimleriGonder }, { telegramiDinle }, { onKontrolleriIsle }] = await Promise.all([
    import("./lib/denetim/kuyruk"), import("./lib/denetim/defter-kuyrugu"), import("./lib/staj-takip"), import("./lib/chatbot/arama"),
    import("./lib/bildirim-kanallari/gonderici"), import("./lib/bildirim-kanallari/telegram-dinle"), import("./lib/denetim/on-kontrol"),
  ]);
  const calistir = (ad: string, is: () => Promise<void>) => () => is().catch((e) => console.error(`${ad} çalışmadı:`, e instanceof Error ? e.message : e));
  setInterval(calistir("Belge denetimi", denetimleriIsle), ARALIK_MS).unref();
  setInterval(calistir("Yapay zekâ ön kontrolü", onKontrolleriIsle), ARALIK_MS).unref();
  setInterval(calistir("Defter okuma", defterleriIsle), ARALIK_MS).unref();
  setInterval(calistir("Bildirim gönderimi", bildirimleriGonder), 4_000).unref();
  setTimeout(calistir("Telegram", telegramiDinle), 2_000).unref();
  setTimeout(calistir("Chatbot bilgi tabanı", bilgiyiEsitle), 1_000).unref();
  const ilerlet = calistir("Staj takibi", stajlariIlerlet);
  setTimeout(ilerlet, 3_000).unref();
  setInterval(ilerlet, 10 * 60_000).unref();
}
