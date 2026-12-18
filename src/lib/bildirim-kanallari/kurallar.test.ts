import { describe, expect, it } from "vitest";
import { ornekAdres, pushAdresiGecerli, smtpAdresi, smtpOku, sonrakiZaman, yerelSunucu } from "./kurallar";

describe("bildirim kanalları", () => {
  it("yalnızca bilinen bildirim sunucularına izin verir", () => {
    for (const a of ["https://fcm.googleapis.com/fcm/send/x", "https://updates.push.services.mozilla.com/wpush/v2/x", "https://web.push.apple.com/x", "https://wns2-am3p.notify.windows.com/w/?token=x"]) expect(pushAdresiGecerli(a), a).toBe(true);
    for (const a of ["http://fcm.googleapis.com/x", "https://fcm.googleapis.com.kotu.com/x", "https://kotufcm.googleapis.com/x", "https://fcm.googleapis.com:8443/x", "https://a@fcm.googleapis.com/x", "https://denetim:8000/oku", "https://127.0.0.1/", "x"]) expect(pushAdresiGecerli(a), a).toBe(false);
  });
  it("SMTP adresini özel karakterli şifreyle kurar ve geri okur", () => {
    const g = { sunucu: "smtp.ornek.edu.tr", port: 587, kullanici: "a@ornek.edu.tr", sifre: "p@:/ ?#ş" };
    expect(smtpOku(smtpAdresi(g))).toEqual(g);
    expect(smtpAdresi(g)).toContain("requireTLS=true");
    expect(smtpAdresi({ ...g, port: 465 })).toMatch(/^smtps:/);
    expect(smtpAdresi({ sunucu: "posta", port: 1025, kullanici: "", sifre: "" })).toBe("smtp://posta:1025");
  });
  it("örnek adresi ve yerel sunucuyu tanır", () => {
    expect(ornekAdres("a@ornek.test") && !ornekAdres("a@balikesir.edu.tr")).toBe(true);
    expect(yerelSunucu("smtp://posta:1025") && !yerelSunucu("smtp://smtp.gmail.com:587")).toBe(true);
  });
  it("beşinci denemeden sonra vazgeçer", () => {
    expect(sonrakiZaman(1, 0)).toEqual(new Date(60_000));
    expect(sonrakiZaman(4, 0)).not.toBeNull();
    expect(sonrakiZaman(5, 0)).toBeNull();
  });
});
