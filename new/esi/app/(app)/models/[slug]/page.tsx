import { redirect } from "next/navigation";
import { ModelSetupPanel, type ModelSlug } from "@/components/models/ModelSetupPanel";
import { MistSetupContent } from "@/components/models/MistSetupContent";
import { OrwrdSetupContent } from "@/components/models/OrwrdSetupContent";
import { InumSetupContent } from "@/components/models/InumSetupContent";
import { getCurrentUser } from "@/lib/auth/session";
import { userHasModelsProAccess } from "@/lib/models/access";
import "@/app/signup-chronicle.css";

const SLUGS: ModelSlug[] = ["orwrd", "mist", "inum"];

type PageProps = { params: Promise<{ slug: string }> };

export default async function ModelSetupPage({ params }: PageProps) {
  const { slug: raw } = await params;
  const rawSlug = raw.toLowerCase();
  if (rawSlug === "ooo") {
    redirect("/models/ooo");
  }
  const slug = rawSlug as ModelSlug;
  if (!SLUGS.includes(slug)) {
    redirect("/echo");
  }

  let hasPro = false;
  try {
    const user = await getCurrentUser();
    if (user) {
      const access = await userHasModelsProAccess({
        userId: user.id,
        email: user.email,
      });
      hasPro = access.hasPro;
    }
  } catch {
    hasPro = false;
  }

  const setupContent =
    slug === "orwrd" ? (
      <OrwrdSetupContent />
    ) : slug === "mist" ? (
      <MistSetupContent />
    ) : (
      <InumSetupContent />
    );

  return <ModelSetupPanel slug={slug} hasPro={hasPro} setupContent={setupContent} />;
}
