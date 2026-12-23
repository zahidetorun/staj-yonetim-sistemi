import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/", name: "Staj Yönetim Sistemi", short_name: "Stajım", lang: "tr",
    description: "Balıkesir Üniversitesi Bilgisayar Mühendisliği staj başvuru ve takip sistemi",
    start_url: "/giris", scope: "/", display: "standalone", background_color: "#f6f8fd", theme_color: "#27448f",
    icons: [
      { src: "/simgeler/simge-192.png", sizes: "192x192", type: "image/png" },
      { src: "/simgeler/simge-512.png", sizes: "512x512", type: "image/png" },
      { src: "/simgeler/simge-maske.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
