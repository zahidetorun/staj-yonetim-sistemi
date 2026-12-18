"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Arka plandaki iş bitene kadar sayfayı belli aralıkla tazeler. */
export function Yenile({ saniye }: { saniye: number }) {
  const yonlendirici = useRouter();
  useEffect(() => {
    const z = setInterval(() => { if (!document.hidden) yonlendirici.refresh(); }, saniye * 1000);
    return () => clearInterval(z);
  }, [yonlendirici, saniye]);
  return null;
}
