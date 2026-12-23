"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Simge, type SimgeAdi } from "./simge";

export type MenuOgesi = { ad: string; yol: string; simge: SimgeAdi; sayi?: number };

export function Menu({ ogeler }: { ogeler: MenuOgesi[] }) {
  const yol = usePathname();
  // En uzun eşleşen yol etkindir: /komisyon/basvuru/… → Başvurular
  const etkin = ogeler.filter((o) => yol === o.yol || yol.startsWith(`${o.yol}/`) || (o.yol.endsWith("basvurular") && yol.startsWith("/komisyon/basvuru/"))).sort((a, b) => b.yol.length - a.yol.length)[0];
  return (
    <ul className="flex gap-1 overflow-x-auto lg:grid lg:overflow-visible">
      {ogeler.map((o) => (
        <li key={o.yol} className="shrink-0">
          <Link
            href={o.yol} aria-current={o === etkin ? "page" : undefined}
            className="flex items-center gap-3 rounded-xl px-3 py-2.5 whitespace-nowrap text-[#c3cbe8] hover:bg-white/8 hover:text-white focus-visible:outline-white aria-[current]:bg-white/16 aria-[current]:font-semibold aria-[current]:text-white"
          >
            <Simge ad={o.simge} />{o.ad}
            {!!o.sayi && <span className="ml-auto rounded-full bg-fosfor px-2 text-xs leading-5 font-semibold text-[#111a3a]">{o.sayi}</span>}
          </Link>
        </li>
      ))}
    </ul>
  );
}
