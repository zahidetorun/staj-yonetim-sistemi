import { describe, expect, it } from "vitest";
import { teamsAdresiGecerli } from "./bildirim-kanallari/kurallar";
import { numaraUyumlu, okulEpostasi } from "./uyelik";

describe("üyelik", () => {
  it("yalnızca okulun alanını ve alt alanlarını kabul eder", () => {
    const a = ["balikesir.edu.tr"];
    expect(okulEpostasi("x@balikesir.edu.tr", a)).toBe(true);
    expect(okulEpostasi("x@ogr.balikesir.edu.tr", a)).toBe(true);
    expect(okulEpostasi("x@sahtebalikesir.edu.tr", a)).toBe(false);
    expect(okulEpostasi("x@balikesir.edu.tr.ornek.com", a)).toBe(false);
  });
  it("numaralı e-postayla başkasının numarası alınamaz", () => {
    expect(numaraUyumlu("202313709045@ogr.balikesir.edu.tr", "202313709045")).toBe(true);
    expect(numaraUyumlu("202313709045@ogr.balikesir.edu.tr", "202313709046")).toBe(false);
    expect(numaraUyumlu("ayse.yilmaz@ogr.balikesir.edu.tr", "202313709046")).toBe(true);
  });
  it("Teams adresi yalnızca Microsoft sunucularına gider", () => {
    expect(teamsAdresiGecerli("https://prod-12.westeurope.logic.azure.com:443/workflows/x")).toBe(true);
    expect(teamsAdresiGecerli("https://abc.12.environment.api.powerplatform.com/powerautomate/x")).toBe(true);
    expect(teamsAdresiGecerli("http://prod.logic.azure.com/x")).toBe(false);
    expect(teamsAdresiGecerli("https://logic.azure.com.ornek.test/x")).toBe(false);
    expect(teamsAdresiGecerli("https://169.254.169.254/x")).toBe(false);
  });
});
