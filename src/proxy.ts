import { NextResponse, type NextRequest } from "next/server";
import { CEREZ, jetonOku } from "@/lib/jeton";
import { ROL_BILGISI, yolunRolu } from "@/lib/roller";

export async function proxy(istek: NextRequest) {
  const gereken = yolunRolu(istek.nextUrl.pathname);
  if (!gereken) return NextResponse.next();
  const j = await jetonOku(istek.cookies.get(CEREZ)?.value);
  if (!j) return NextResponse.redirect(new URL("/giris", istek.url));
  if (j.rol !== gereken) return NextResponse.redirect(new URL(ROL_BILGISI[j.rol].yol, istek.url));
  return NextResponse.next();
}

export const config = {
  // /api kendi yetki denetimini yapar; buradan geçmemesi büyük dosya yüklemelerini de kısıtlamaz.
  matcher: ["/((?!api/|_next|belgeler|.*\\..*).*)"],
};
