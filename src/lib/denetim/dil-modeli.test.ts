import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("../db", () => ({ db: { istemSablonu: { findUniqueOrThrow: async () => ({ metin: "istem" }) } } }));
const { asistanModeliVar, modeleSor } = await import("./dil-modeli");

const getir = vi.fn();
const giden = () => {
  const [adres, { headers, body }] = getir.mock.calls[0];
  return { adres, yetki: headers.Authorization, govde: JSON.parse(body) };
};

beforeEach(() => {
  getir.mockReset().mockImplementation(async () => Response.json({ choices: [{ message: { content: '{"durum":"bilmiyorum"}' } }] }));
  vi.stubGlobal("fetch", getir);
  vi.stubEnv("LLM_ADRESI", "http://yerel/v1");
  vi.stubEnv("LLM_MODELI", "yerel-model");
  vi.stubEnv("LLM_ANAHTARI", "");
  vi.stubEnv("GEMINI_ANAHTARI", " deneme ");
  vi.stubEnv("GEMINI_MODELI", "");
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe("dil modeli seçimi", () => {
  it("anahtar varsa asistan sorusu Gemini'ye gider", async () => {
    await modeleSor("chatbot", "soru");
    const { adres, yetki, govde } = giden();
    expect(adres).toBe("https://generativelanguage.googleapis.com/v1beta/openai/chat/completions");
    expect(yetki).toBe("Bearer deneme");
    expect(govde.model).toBe("gemini-3.5-flash-lite");
  });

  it.each(["defter_ozeti", "firma_uygunlugu"])("%s anahtar olsa da yerel modelde kalır", async (kod) => {
    await modeleSor(kod, "metin");
    const { adres, yetki, govde } = giden();
    expect([adres, yetki, govde.model]).toEqual(["http://yerel/v1/chat/completions", undefined, "yerel-model"]);
  });

  it("belge görüntüsü verilen adrese gider ve anahtar taşımaz", async () => {
    await modeleSor("chatbot", "bak", 1000, { adres: "http://gorsel/v1", model: "g", gorsel: "AA", sema: {} });
    expect([giden().adres, giden().yetki, giden().govde.max_tokens]).toEqual(["http://gorsel/v1/chat/completions", undefined, 500]);
  });

  it("anahtar yoksa asistan yerel modeli kullanır; o da kapalıysa model yoktur", async () => {
    vi.stubEnv("GEMINI_ANAHTARI", "");
    await modeleSor("chatbot", "soru");
    expect(giden().adres).toBe("http://yerel/v1/chat/completions");
    vi.stubEnv("LLM_ADRESI", "kapali");
    expect(asistanModeliVar()).toBe(false);
  });
});
