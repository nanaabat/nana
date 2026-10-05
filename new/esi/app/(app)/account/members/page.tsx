import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { TeamOnboarding } from "@/components/account/TeamOnboarding";
import { EsiPrivacyArticle } from "@/app/legal/privacy/page";
import { getCurrentUser } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Team",
};

export default async function AccountMembersPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/account/members");
  return <TeamOnboarding privacy={<EsiPrivacyArticle />} />;
}
