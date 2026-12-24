import { redirect } from "next/navigation";

/** Üyelik artık kodla tamamlanıyor; eski postalardaki bağlantılar girişe gider, orada yeni kod gönderilir. */
export default function Dogrula() {
  redirect("/giris");
}
