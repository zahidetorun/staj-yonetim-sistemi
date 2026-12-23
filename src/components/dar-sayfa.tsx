import Link from "next/link";
import { KarsilamaCizimi, Logo } from "./resim";

/** Giriş ve şifre ekranları: solda afiş, sağda form */
export function DarSayfa({ baslik, aciklama, children }: { baslik: string; aciklama: string; children: React.ReactNode }) {
  return (
    <main className="levha grid gap-4 p-3 lg:grid-cols-2 lg:p-5">
      <div className="afis flex flex-col justify-between gap-6 p-6 lg:p-10">
        <Link href="/" className="relative z-10 flex items-center gap-3 text-lg font-semibold focus-visible:outline-white"><Logo boy={48} /><span className="leading-tight">Staj Yönetim Sistemi<span className="block text-sm font-normal text-soluk">Balıkesir Üniversitesi</span></span></Link>
        <KarsilamaCizimi className="mx-auto hidden w-full max-w-md lg:block" />
        <p className="buyuk-baslik hidden text-3xl lg:block">Stajını <span className="text-lacivert">yönet</span></p>
      </div>
      <div className="grid place-items-center px-3 py-8">
        <div className="w-full max-w-sm">
          <h1 className="text-3xl">{baslik}</h1>
          <p className="mt-2 mb-7 text-soluk">{aciklama}</p>
          {children}
        </div>
      </div>
    </main>
  );
}
