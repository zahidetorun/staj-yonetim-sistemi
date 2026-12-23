import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo } from "@/components/resim";
import { SoruCevap } from "@/components/soru-cevap";
import { oturumdaki } from "@/lib/oturum";

export const metadata: Metadata = { title: "Staj soruları" };

export default async function Sorular({ searchParams }: { searchParams: Promise<{ ara?: string | string[] }> }) {
  const [k, { ara }] = [await oturumdaki(), await searchParams];
  if (k?.rol === "OGRENCI") redirect("/ogrenci/sorular");
  return (
    <div className="levha p-3 sm:p-5">
      <header className="mx-auto mb-8 flex max-w-4xl items-center justify-between gap-3 rounded-full py-2 pr-2 pl-3 ring-1 ring-cizgi">
        <Link href="/" className="flex items-center gap-3 rounded-full font-semibold"><Logo boy={44} />BAÜN Staj</Link>
        <Link href={k ? "/" : "/giris"} className="dugme dugme-ikincil">{k ? "Ana sayfa" : "Giriş yap"}</Link>
      </header>
      <main className="mx-auto max-w-4xl px-1 pb-14">
        <h1 className="mb-8 text-4xl">Staj soruları</h1>
        <SoruCevap ara={typeof ara === "string" ? ara.trim().slice(0, 80) : ""} yol="/sorular" />
      </main>
    </div>
  );
}
