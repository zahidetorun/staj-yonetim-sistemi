export const ROLLER = ["OGRENCI", "KOMISYON", "DANISMAN", "BURO", "YONETICI"] as const;
export type Rol = (typeof ROLLER)[number];

export const ROL_BILGISI: Record<Rol, { ad: string; yol: string }> = {
  OGRENCI: { ad: "Öğrenci", yol: "/ogrenci" },
  KOMISYON: { ad: "Staj komisyonu", yol: "/komisyon" },
  DANISMAN: { ad: "Danışman", yol: "/danisman" },
  BURO: { ad: "Staj bürosu", yol: "/buro" },
  YONETICI: { ad: "Sistem yöneticisi", yol: "/yonetim" },
};

/** Korunan bir yolun hangi role ait olduğu; korunmuyorsa null */
export function yolunRolu(yol: string): Rol | null {
  return ROLLER.find((r) => yol === ROL_BILGISI[r].yol || yol.startsWith(`${ROL_BILGISI[r].yol}/`)) ?? null;
}
