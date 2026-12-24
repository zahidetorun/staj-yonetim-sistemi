// Staj asistanının doğruluğunu, sitenin o an kullandığı modelle ölçer. Hiçbir soru ya da yanıt kaydedilmez, bildirim gitmez.
// Çalıştırmak için: docker compose exec site npm run -s asistan:olc
import "dotenv/config";
import { KOR_SINAMA } from "../src/lib/chatbot/olcum";
import { db } from "../src/lib/db";
import { asistanModeliVar, geminiModeli, geminiVar } from "../src/lib/denetim/dil-modeli";
import { yanitSec } from "../src/lib/chatbot/yanit";

// Ücretsiz Gemini anahtarının dakikalık istek sınırına takılmamak için
const ARA_MS = geminiVar() ? 4500 : 0;
const model = geminiVar() ? geminiModeli() : asistanModeliVar() ? (process.env.LLM_MODELI ?? "yerel model") : "model yok, yalnızca hazır yanıtlar";
console.log(`Model: ${model}. ${KOR_SINAMA.length} soru, ${geminiVar() ? "yaklaşık 5 dakika" : "biraz sürebilir"}.`);

// Model hata verirse site sessizce hazır yanıtlara döner; ölçümde bunun sayısı da görünmeli.
let hata = 0;
const eski = console.error;
console.error = (...x: unknown[]) => { hata++; eski(...x); };

const s = { dogru: 0, bilemedi: 0, yanlis: 0 };
for (const [soru, b] of KOR_SINAMA) {
  const basla = Date.now();
  const beklenen = b.split("|");
  const r = await yanitSec(soru);
  const cikti = r.karar === "YANIT" ? (r.secilen?.anahtar ?? "?") : r.karar === "KAPSAM_DISI" ? "DISI" : "BILMIYOR";
  const tur = beklenen.includes(cikti) ? "dogru" : cikti === "BILMIYOR" ? "bilemedi" : "yanlis";
  s[tur]++;
  if (tur !== "dogru") console.log(`${tur === "yanlis" ? "Yanlış" : "Bilemedi"}: ${soru} (${cikti}, beklenen ${b})${r.yapayZeka ? ` "${r.metin.slice(0, 120)}"` : ""}`);
  await new Promise((c) => setTimeout(c, Math.max(0, ARA_MS - (Date.now() - basla))));
}
console.log(`\nDoğrudan doğru: ${s.dogru}/${KOR_SINAMA.length} (%${Math.round((100 * s.dogru) / KOR_SINAMA.length)}). Bilemedi: ${s.bilemedi}. Yanlış: ${s.yanlis}. Model hatası: ${hata}.`);
await db.$disconnect();
process.exit(0);
