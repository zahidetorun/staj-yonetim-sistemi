// SYS için çizilmiş özgün resimler: logolu halka, küçük kart resimleri ve uygulama simgesi.

const Gecis = ({ id, a, b, yatay }: { id: string; a: string; b: string; yatay?: boolean }) => (
  <linearGradient id={id} x1="0" y1="0" x2={yatay ? 1 : 0.4} y2={yatay ? 0 : 1}><stop stopColor={a} /><stop offset="1" stopColor={b} /></linearGradient>
);

/** Logonun çevresinde yavaşça dönen turkuaz halkalar; afişlerin süsü */
export function Halka({ className }: { className?: string }) {
  const noktalar = [0, 72, 144, 216, 288];
  return (
    <div aria-hidden className={`relative grid place-items-center ${className ?? ""}`}>
      <svg viewBox="0 0 300 300" className="w-full">
        <defs><radialGradient id="h-isik"><stop stopColor="#5ce1e6" stopOpacity=".28" /><stop offset="1" stopColor="#5ce1e6" stopOpacity="0" /></radialGradient></defs>
        <circle cx="150" cy="150" r="150" fill="url(#h-isik)" />
        <g className="donen">
          <circle cx="150" cy="150" r="128" fill="none" stroke="#22324e" strokeWidth="2" />
          <circle cx="150" cy="150" r="128" fill="none" stroke="#5ce1e6" strokeWidth="6" strokeLinecap="round" strokeDasharray="300 504" />
          {noktalar.map((d) => <circle key={d} cx={150 + 128 * Math.cos((d * Math.PI) / 180)} cy={150 + 128 * Math.sin((d * Math.PI) / 180)} r="5" fill="#8ff0f3" />)}
        </g>
        <g className="donen-ters"><circle cx="150" cy="150" r="100" fill="none" stroke="#2c3f66" strokeWidth="2" strokeDasharray="4 10" /></g>
      </svg>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/baun-logo.png" alt="" className="absolute w-[46%] rounded-full ring-8 ring-[#0b1424]" />
    </div>
  );
}

/** Balıkesir Üniversitesi'nin resmî logosu */
export const Logo = ({ boy = 48, alt = "" }: { boy?: number; alt?: string }) => (
  // eslint-disable-next-line @next/next/no-img-element
  <img src="/baun-logo.png" alt={alt} width={boy} height={boy} className="shrink-0 rounded-full" />
);

type KucukResim = "gun" | "belge" | "tarih" | "onay";
/** Sayı kartlarının küçük resimleri */
export function KartResmi({ tur }: { tur: KucukResim }) {
  return (
    <svg aria-hidden viewBox="0 0 64 56" width="64" height="56">
      <defs><Gecis id={`k-${tur}`} a="#a6f4f6" b="#2bc4cb" /></defs>
      <g fill={`url(#k-${tur})`}>
        {tur === "gun" && <>{[10, 20, 30, 44].map((h, i) => <rect key={h} x={6 + i * 14} y={52 - h} width="10" height={h} rx="2.5" />)}</>}
        {tur === "belge" && <path d="M14 4h24l14 14v30a5 5 0 0 1-5 5H14a5 5 0 0 1-5-5V9a5 5 0 0 1 5-5zm24 3v12h11zM18 28v4h26v-4zm0 10v4h18v-4z" fillRule="evenodd" />}
        {tur === "tarih" && <path d="M12 9h6V4h5v5h18V4h5v5h6a5 5 0 0 1 5 5v34a5 5 0 0 1-5 5H12a5 5 0 0 1-5-5V14a5 5 0 0 1 5-5zm1 14v24h38V23zm6 6h8v8h-8zm13 0h8v8h-8z" fillRule="evenodd" />}
        {tur === "onay" && <path d="M32 3a25 25 0 1 1 0 50 25 25 0 0 1 0-50zm-4 36L46 21l-5-5-13 13-6-6-5 5z" fillRule="evenodd" />}
      </g>
    </svg>
  );
}

export const Amblem = ({ boy = 56 }: { boy?: number }) => (
  <svg aria-hidden width={boy} height={boy} viewBox="0 0 64 64">
    <rect width="64" height="64" rx="17" fill="#0b1424" />
    <path d="M32 14 56 25 32 36 8 25z" fill="#5ce1e6" /><path d="M18 33v8c0 4 6 7 14 7s14-3 14-7v-8l-14 6.500z" fill="#5ce1e6" /><path d="M51 28v12" stroke="#5ce1e6" strokeWidth="3" strokeLinecap="round" /><circle cx="51" cy="43" r="3" fill="#fff" />
  </svg>
);
