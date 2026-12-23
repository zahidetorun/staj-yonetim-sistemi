import type { Metadata, Viewport } from "next";
import { UygulamaKaydi } from "@/components/uygulama-kaydi";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Staj Yönetim Sistemi", template: "%s | Staj Yönetim Sistemi" },
  description: "Balıkesir Üniversitesi Bilgisayar Mühendisliği staj başvuru ve takip sistemi",
  applicationName: "Staj Yönetim Sistemi",
  appleWebApp: { capable: true, title: "Stajım", statusBarStyle: "default" },
  icons: { icon: "/simgeler/simge-192.png", apple: "/simgeler/simge-maske.png" },
};
export const viewport: Viewport = { themeColor: "#27448f" };

export default function KokDuzen({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr">
      <body>{children}<UygulamaKaydi /></body>
    </html>
  );
}
