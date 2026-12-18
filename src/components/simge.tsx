const YOLLAR = {
  ev: "M4 5h7v6H4zM13 5h7v3h-7zM13 11h7v8h-7zM4 14h7v5H4z",
  takvim: "M5 6h14v14H5zM5 10h14M9 3v4M15 3v4M9 14h2M13 14h2M9 17h2",
  rehber: "M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11M9 8h6",
  kisi: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20a7.5 7.5 0 0 1 15 0",
  kisiler: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 19a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 6.4M18 13.5a6.5 6.5 0 0 1 3.5 5.5",
  zil: "M6 16V11a6 6 0 1 1 12 0v5l2 2H4zM10 21h4",
  dosya: "M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6",
  gonder: "M4 12 20 4l-6 16-3-7zM11 13l4-4",
  kalkan: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM8.5 12l2.5 2.5 4.5-5",
  ayar: "M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5",
  liste: "M9 6h11M9 12h11M9 18h11M4 6h1M4 12h1M4 18h1",
  kilit: "M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3",
  cikis: "M14 4H5v16h9M10 12h11M17 8l4 4-4 4",
  soru: "M4 5h16v11H9l-5 4zM9.5 9a2.5 2.5 0 1 1 3.4 2.3c-.6.2-.9.6-.9 1.2M12 14h.01",
  ara: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM16 16l5 5",
} as const;
export type SimgeAdi = keyof typeof YOLLAR;

export const Simge = ({ ad, boy = 20 }: { ad: SimgeAdi; boy?: number }) => (
  <svg aria-hidden width={boy} height={boy} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
    <path d={YOLLAR[ad]} />
  </svg>
);
