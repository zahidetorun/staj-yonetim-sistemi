import { Kabuk } from "@/components/kabuk";
import { rolGerekli } from "@/lib/oturum";

export default async function YonetimDuzeni({ children }: { children: React.ReactNode }) {
  const k = await rolGerekli("YONETICI");
  return <Kabuk kullanici={k}>{children}</Kabuk>;
}
