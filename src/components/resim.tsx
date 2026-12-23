// SYS için çizilmiş özgün resimler: karşılama çizimi, küçük kart resimleri ve uygulama simgesi.

const Gecis = ({ id, a, b, yatay }: { id: string; a: string; b: string; yatay?: boolean }) => (
  <linearGradient id={id} x1="0" y1="0" x2={yatay ? 1 : 0.4} y2={yatay ? 0 : 1}><stop stopColor={a} /><stop offset="1" stopColor={b} /></linearGradient>
);

/** Karşılama afişinin çizimi: kep, diploma, damga ve takvim. Yalnızca lacivert zeminde kullanılır. */
export function KarsilamaCizimi({ className }: { className?: string }) {
  const kutular = Array.from({ length: 12 }, (_, i) => ({ x: 17 + (i % 4) * 22.8, y: 41 + Math.floor(i / 4) * 22.8, i }));
  return (
    <svg aria-hidden viewBox="19 -4 372 225" className={className}>
      <defs>
        <Gecis id="c-kep" a="#4a55ae" b="#131c56" /><Gecis id="c-bas" a="#232f80" b="#0a1040" />
        <Gecis id="c-altin" a="#ffd16b" b="#e6952a" /><Gecis id="c-kagit" a="#fffaf0" b="#e6d9bf" yatay />
        <Gecis id="c-damga" a="#8496ea" b="#3a4fb8" /><Gecis id="c-sap" a="#5a6fd2" b="#26398f" />
        <Gecis id="c-yaprak" a="#f8f9ff" b="#d5dbf4" /><Gecis id="c-ust" a="#ff90a0" b="#dc4762" />
      </defs>
      <circle cx="35.3" cy="42.7" r="7.3" fill="#ff8c9f" /><circle cx="223.7" cy="50" r="6.5" fill="#5fe0c3" />
      <circle cx="377.3" cy="33.5" r="5.5" fill="#5fe0c3" /><circle cx="372" cy="178" r="8.3" fill="#ff8c9f" />

      <g className="suzulen-gec">
        <g transform="rotate(8 302 101)">
          <rect x="254" y="46" width="108" height="122" rx="16" fill="#0a1040" opacity=".35" />
          <rect x="248" y="40" width="108" height="122" rx="16" fill="url(#c-yaprak)" />
          <path d="M248 69V56a16 16 0 0 1 16-16h76a16 16 0 0 1 16 16v13z" fill="url(#c-ust)" />
          <rect x="271" y="30" width="8" height="20" rx="4" fill="#dfe4f8" /><rect x="326" y="30" width="8" height="20" rx="4" fill="#dfe4f8" />
          <g transform="translate(243 40)">
            {kutular.map(({ x, y, i }) => <rect key={i} x={x} y={y} width="16" height="16" rx="5" fill={i === 5 ? "url(#c-altin)" : "#aab5dd"} opacity={i > 9 ? 0.6 : 1} />)}
          </g>
        </g>
      </g>

      <ellipse cx="231" cy="194" rx="53" ry="8.5" fill="#0a1040" opacity=".4" />
      <path d="M222 122h19l4 34h-27z" fill="url(#c-sap)" />
      <circle cx="231" cy="108.5" r="21" fill="url(#c-damga)" />
      <path d="M218.5 103a14 14 0 0 1 11-9.5" fill="none" stroke="#fff" strokeOpacity=".6" strokeWidth="3.5" strokeLinecap="round" />
      <rect x="185" y="154" width="92" height="23" rx="10" fill="url(#c-damga)" />
      <rect x="191.5" y="177" width="79" height="10" rx="3" fill="#ff8398" />
      <circle cx="178" cy="191" r="6.3" fill="#ffd56e" />

      <g transform="rotate(-14 96 161)">
        <rect x="37" y="144" width="118" height="35" rx="17.5" fill="url(#c-kagit)" />
        <ellipse cx="142" cy="161.5" rx="12.5" ry="17.5" fill="#cbb98f" /><ellipse cx="142" cy="161.5" rx="5.5" ry="9" fill="#a8966a" />
        <rect x="82" y="142.5" width="15" height="38" rx="3" fill="url(#c-altin)" />
      </g>

      <g className="suzulen">
        <path d="M73 96l3 26c2 11 22 16 48 13 28-3 50-15 50-27l-3-27z" fill="url(#c-bas)" />
        <path d="M31.5 89 112.5 39.5 206 61.5 124.5 113.500z" fill="url(#c-kep)" stroke="#6b78c8" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M118 75.5 183 82l5.5 30" fill="none" stroke="url(#c-altin)" strokeWidth="4" strokeLinejoin="round" />
        <circle cx="118.5" cy="75.5" r="5.5" fill="url(#c-altin)" />
        <path d="M180 112.500l14-2.5 8 24-22 3.500z" fill="url(#c-altin)" />
      </g>
    </svg>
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
      <defs><Gecis id={`k-${tur}`} a="#7f86cb" b="#0a2878" /></defs>
      <g fill={`url(#k-${tur})`}>
        {tur === "gun" && <>{[10, 20, 30, 44].map((h, i) => <rect key={h} x={6 + i * 14} y={52 - h} width="10" height={h} rx="2.5" />)}</>}
        {tur === "belge" && <path d="M14 4h24l14 14v30a5 5 0 0 1-5 5H14a5 5 0 0 1-5-5V9a5 5 0 0 1 5-5zm24 3v12h11zM18 28v4h26v-4zm0 10v4h18v-4z" fillRule="evenodd" />}
        {tur === "tarih" && <path d="M12 9h6V4h5v5h18V4h5v5h6a5 5 0 0 1 5 5v34a5 5 0 0 1-5 5H12a5 5 0 0 1-5-5V14a5 5 0 0 1 5-5zm1 14v24h38V23zm6 6h8v8h-8zm13 0h8v8h-8z" fillRule="evenodd" />}
        {tur === "onay" && <path d="M32 3a25 25 0 1 1 0 50 25 25 0 0 1 0-50zm-4 36L46 21l-5-5-13 13-6-6-5 5z" fillRule="evenodd" />}
      </g>
    </svg>
  );
}

/** Uygulama simgesi: menüde ve kurulan uygulamada aynı çizim */
export const Amblem = ({ boy = 56 }: { boy?: number }) => (
  <svg aria-hidden width={boy} height={boy} viewBox="0 0 72 72" className="shrink-0">
    <rect width="72" height="72" rx="18" fill="#2349a5" />
    <path d="M36 16 63 28.3 36 40.5 9 28.300z" fill="#fff" /><path d="M20 37.3 36 44.500l16-7.200v9.200c0 4.5-7 7.8-16 7.800s-16-3.3-16-7.800z" fill="#fff" />
    <path d="M57.5 30v18" stroke="#fff" strokeWidth="3" /><circle cx="57.5" cy="48.5" r="3.5" fill="#ffcf5a" />
  </svg>
);
