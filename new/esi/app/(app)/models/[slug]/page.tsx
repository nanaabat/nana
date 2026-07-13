import { redirect } from "next/navigation";
import { ModelSetupPanel, type ModelSlug } from "@/components/models/ModelSetupPanel";
import { getCurrentUser } from "@/lib/auth/session";
import { getBetaMembershipForUser } from "@/lib/beta/membership";
import "@/app/signup-chronicle.css";

const SLUGS: ModelSlug[] = ["orwrd", "mist", "inum"];

type PageProps = { params: Promise<{ slug: string }> };

export default async function ModelSetupPage({ params }: PageProps) {
  const { slug: raw } = await params;
  const slug = raw.toLowerCase() as ModelSlug;
  if (!SLUGS.includes(slug)) {
    redirect("/echo");
  }

  let hasPro = false;
  try {
    const user = await getCurrentUser();
    if (user) {
      const membership = await getBetaMembershipForUser(user.id, user.email);
      hasPro =
        Boolean(membership.subscription_status && membership.plan_label !== "Free") ||
        membership.is_staff ||
        membership.plan_label.toLowerCase().includes("pro");
    }
  } catch {
    hasPro = false;
  }

  return <ModelSetupPanel slug={slug} hasPro={hasPro} />;
}
