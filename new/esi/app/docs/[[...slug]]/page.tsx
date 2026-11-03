import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { DocsModelDetailPage } from "@/components/docs/DocsModelDetailPage";
import { DocsStubPage } from "@/components/docs/DocsStubPage";
import { DocsModelsPricingPage } from "@/components/docs/DocsModelsPricingPage";
import { DocsQuickstartPage } from "@/components/docs/DocsQuickstartPage";
import { DocsHelpPage } from "@/components/docs/DocsHelpPage";
import { DocsWelcomePage } from "@/components/docs/DocsWelcomePage";
import { DocsOooOverviewPage } from "@/components/docs/DocsOooOverviewPage";
import { DocsOooInfrastructurePage } from "@/components/docs/DocsOooInfrastructurePage";
import { DocsOooVocabularyPage } from "@/components/docs/DocsOooVocabularyPage";
import { DocsApiOverviewPage } from "@/components/docs/DocsApiOverviewPage";
import { getModelDetailDoc } from "@/lib/docs/model-detail-registry";
import { DOUD_MODEL_DISPLAY } from "@/lib/doud/model-display";
import { DOOD_NAME } from "@/lib/ooo/dood";

type Props = { params: Promise<{ slug?: string[] }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const path = slug?.filter(Boolean).join("/") ?? "";
  if (!path) {
    return { title: "Documentation Esi" };
  }
  if (path === "get-started/welcome") {
    return {
      title: "Esi Documentation Esi Docs",
      description:
        `Esi is a design time machine: vault memory, ${DOUD_MODEL_DISPLAY.echo}, ${DOUD_MODEL_DISPLAY.orwrd}, ${DOUD_MODEL_DISPLAY.inum}, ${DOUD_MODEL_DISPLAY.mist}, and workflows on web and desk.`,
    };
  }
  if (path === "get-started/quickstart") {
    return {
      title: "Quickstart Esi Docs",
      description: "Install Desk, sign in, and run your first vault workflows.",
    };
  }
  if (path === "get-started/models-pricing") {
    return {
      title: "Models Esi Docs",
      description: `${DOUD_MODEL_DISPLAY.echo}, ${DOUD_MODEL_DISPLAY.orwrd}, ${DOUD_MODEL_DISPLAY.inum}, and ${DOUD_MODEL_DISPLAY.mist}: Doud models for history, lineage, collaboration, and time travel.`,
    };
  }
  if (path.startsWith("get-started/models-pricing/")) {
    const slug = path.replace("get-started/models-pricing/", "");
    const doc = getModelDetailDoc(slug);
    if (doc) {
      return {
        title: `${doc.displayTitle} Esi Docs`,
        description: doc.intro.slice(0, 155),
      };
    }
  }
  if (path === "ooo/overview") {
    return {
      title: "How Esi remembers Esi Docs",
      description: "Vault memory and the three models product capabilities, not engine internals.",
    };
  }
  if (path === "ooo/infrastructure") {
    return {
      title: "Platform Esi Docs",
      description: "Timeline, sync, branch, and restore as you experience them in Esi.",
    };
  }
  if (path === "ooo/vocabulary") {
    return {
      title: "Glossary Esi Docs",
      description: "Vault, timeline, branch, restore everyday product terms.",
    };
  }
  if (path === "api/overview") {
    return {
      title: "API overview Esi Docs",
      description: "Product API scope and how to request partner access.",
    };
  }
  if (path === "customizing/plugins") {
    return {
      title: "Plugins Esi Docs",
      description: `Esi does not ship a public plugin marketplace. See ${DOOD_NAME}, desk, and models instead.`,
    };
  }
  if (path === "help") {
    return {
      title: "Help & support Esi Docs",
      description: `${DOUD_MODEL_DISPLAY.echo}, ${DOUD_MODEL_DISPLAY.orwrd}, ${DOUD_MODEL_DISPLAY.inum}, vaults, billing, and support.`,
    };
  }
  const title = path
    .split("/")
    .pop()
    ?.split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
  return { title: title ? `${title} Esi Docs` : "Esi Docs" };
}

export default async function DocsSlugPage({ params }: Props) {
  const { slug } = await params;
  const path = slug?.filter(Boolean).join("/") ?? "";

  if (!path) {
    redirect("/docs/get-started/welcome");
  }

  if (path === "get-started/welcome") {
    return <DocsWelcomePage />;
  }

  if (path === "get-started/quickstart") {
    return <DocsQuickstartPage />;
  }

  if (path === "get-started/models-pricing") {
    return <DocsModelsPricingPage />;
  }

  if (path.startsWith("get-started/models-pricing/")) {
    const slug = path.replace("get-started/models-pricing/", "");
    const doc = getModelDetailDoc(slug);
    if (doc) {
      return <DocsModelDetailPage doc={doc} />;
    }
  }

  if (path === "ooo/overview") {
    return <DocsOooOverviewPage />;
  }

  if (path === "ooo/infrastructure") {
    return <DocsOooInfrastructurePage />;
  }

  if (path === "ooo/vocabulary") {
    return <DocsOooVocabularyPage />;
  }

  if (path === "api/overview") {
    return <DocsApiOverviewPage />;
  }

  if (path === "customizing/plugins") {
    redirect("/docs/get-started/models-pricing");
  }

  if (path === "help") {
    return <DocsHelpPage />;
  }

  return <DocsStubPage path={path} />;
}
