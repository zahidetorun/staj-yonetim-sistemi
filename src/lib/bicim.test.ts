import { expect, it } from "vitest";
import { adSoyadGecerli, cepGecerli, dahiliGecerli, epostaGecerli, ogrenciNoGecerli, telefonGecerli, yetkiliAdiGecerli } from "./bicim";

function hepsi(kural: (x: string) => boolean, gecerli: string[], gecersiz: string[]) {
  for (const x of gecerli) expect(kural(x), x).toBe(true);
  for (const x of gecersiz) expect(kural(x), x).toBe(false);
}

it("öğrenci numarası", () => hepsi((n) => ogrenciNoGecerli(n, 2026), ["202313709045", "201513709001", "202613709999"], ["201413709001", "202713709001", "202323709045", "202313708045", "20231370904", "2023137090455"]));
it("cep telefonu", () => hepsi(cepGecerli, ["0532 111 11 11", "+90 (532) 111-11-11", "5321111111"], ["0266 111 11 11", "0532 111 11 1", ""]));
it("firma telefonu", () => hepsi(telefonGecerli, ["0266 111 11 11", "0850 111 11 11", "444 1 234", "0212 111 11 11 / 0532 111 11 11", "0266-111-11-11"], ["1234", "0112 111 11 11", "0266 111 11", ""]));
it("dahili numara", () => hepsi(dahiliGecerli, ["1234", "12", "Dahili 305"], ["1", "0266 111 11 11", ""]));
it("e-posta", () => hepsi(epostaGecerli, ["a.b@mf.balikesir.edu.tr"], ["a@b", "a b@c.com", "a@@c.com", "a@c..com"]));
it("ad soyad", () => hepsi(adSoyadGecerli, ["Öykü Şen", "Ali İhsan Işık"], ["Ali", "A Kaya", "Ali K4ya", "Ali Kaya-Can"]));
it("yetkili adı", () => hepsi(yetkiliAdiGecerli, ["Doç. Dr. Ali Kaya", "H. Alper Kaya", "H.Alper Kaya", "Öykü Şen"], ["Dr. Kaya", "Ali", "Ali Kaya 2", "Müh. Ali"]));
