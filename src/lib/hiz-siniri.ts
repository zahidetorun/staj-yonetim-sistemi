/** Bellekte tutulan basit istek sınırı; tek sunuculu kurulum için yeterlidir. */
export function hizSiniri(enFazla: number, pencereMs: number) {
  const kayitlar = new Map<string, number[]>();
  return (kim: string, simdi = Date.now()): boolean => {
    if (kayitlar.size > 5_000) for (const [a, z] of kayitlar) if (z[z.length - 1] < simdi - pencereMs) kayitlar.delete(a);
    const son = (kayitlar.get(kim) ?? []).filter((z) => z > simdi - pencereMs);
    if (son.length >= enFazla) return false;
    son.push(simdi);
    kayitlar.set(kim, son);
    return true;
  };
}
