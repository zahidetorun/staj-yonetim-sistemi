import type { NextConfig } from "next";

const guvenlikBasliklari = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "same-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const config: NextConfig = {
  poweredByHeader: false,
  headers: async () => [{ source: "/:path*", headers: guvenlikBasliklari }, { source: "/api/belge/:id", headers: [{ key: "X-Frame-Options", value: "SAMEORIGIN" }] }],
};

export default config;
