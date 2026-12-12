import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { TEMP_ENGINEER_AGREEMENT } from "@/lib/legal/beta-program-agreements";

export const metadata: Metadata = {
  title: `Sign · ${TEMP_ENGINEER_AGREEMENT.shortTitle} | Doud`,
  robots: { index: false, follow: false },
};

type Props = { searchParams: Promise<{ token?: string }> };

export default async function TempEngineerSignLandingPage({ searchParams }: Props) {
  const { token } = await searchParams;
  const t = token?.trim() || "";
  if (!t) {
    redirect("/login?next=/engineer");
  }
  redirect(
    `${TEMP_ENGINEER_AGREEMENT.href}?token=${encodeURIComponent(t)}#acceptance`,
  );
}
