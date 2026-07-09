import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { DocsModelDetailPage } from "@/components/docs/DocsModelDetailPage";
import { DocsPluginsPage } from "@/components/docs/DocsPluginsPage";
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

type Props = { params: Promise<{ slug?: string[] }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const path = slug?.filter(Boolean).join("/") ?? "";
  if (!path) {
    return { title: "Documentation — Esi" };
  }
  if (path === "get-started/welcome") {
    return {
      title: "Esi Documentation — Esi Docs",
      description:
        "Esi is a design time machine: vault memory, Echo, Orwrd, Tinum, and workflows on web and desk.",
    };
  }
  if (path === "get-started/quickstart") {
    return {
      title: "Quickstart — Esi Docs",
      description: "Install Esi Desktop, sign in, and run your first vault workflows.",
    };
  }
  if (path === "get-started/models-pricing") {
    return {
      title: "Models — Esi Docs",
      description: "Echo, Orwrd, and Tinum — Esi’s three product models for history, lineage, and time travel.",
    };
  }
  if (path.startsWith("get-started/models-pricing/")) {
    const slug = path.replace("get-started/models-pricing/", "");
    const doc = getModelDetailDoc(slug);
    if (doc) {
      return {
        title: `${doc.displayTitle} — Esi Docs`,
        description: doc.intro.slice(0, 155),
      };
    }
  }
  if (path === "ooo/overview") {
    return {
      title: "OOO overview — Esi Docs",
      description: "OOO memory infrastructure, Esi product layer, and the three models.",
    };
  }
  if (path === "ooo/infrastructure") {
    return {
      title: "Model infrastructure — Esi Docs",
      description: "OOO modules, named bundles, Echo pins, and the Esi feature map.",
    };
  }
  if (path === "ooo/vocabulary") {
    return {
      title: "Vocabulary — Esi Docs",
      description: "Vault, Chronicle, Jump, Branch, Merge — OOO and Esi terms.",
    };
  }
  if (path === "api/overview") {
    return {
      title: "API overview — Esi Docs",
      description: "OOO engine-manifest, session, and related Esi APIs.",
    };
  }
  if (path === "customizing/plugins") {
    return {
      title: "Plugins — Esi Docs",
      description: "Plugins, marketplace, MCP servers, rules, and skills for Esi.",
    };
  }
  if (path === "help") {
    return {
      title: "Help & support — Esi Docs",
      description: "OOO vault models, Echo Orwrd Tinum, vaults, billing, and what is not shipped yet.",
    };
  }
  const title = path
    .split("/")
    .pop()
    ?.split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
  return { title: title ? `${title} — Esi Docs` : "Esi Docs" };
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
    return <DocsPluginsPage />;
  }

  if (path === "help") {
    return <DocsHelpPage />;
  }

  return <DocsStubPage path={path} />;
}
