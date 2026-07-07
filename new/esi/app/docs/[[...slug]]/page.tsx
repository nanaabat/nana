import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { DocsModelDetailPage } from "@/components/docs/DocsModelDetailPage";
import { DocsPluginsPage } from "@/components/docs/DocsPluginsPage";
import { DocsStubPage } from "@/components/docs/DocsStubPage";
import { DocsModelsPricingPage } from "@/components/docs/DocsModelsPricingPage";
import { DocsQuickstartPage } from "@/components/docs/DocsQuickstartPage";
import { DocsHelpPage } from "@/components/docs/DocsHelpPage";
import { DocsWelcomePage } from "@/components/docs/DocsWelcomePage";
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
      description: "Get started with Esi: vaults, desktop, web, models, and integrations.",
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
      title: "Models & Pricing — Esi Docs",
      description: "Plans, usage pools, and per-model token pricing for Esi.",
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
  if (path === "customizing/plugins") {
    return {
      title: "Plugins — Esi Docs",
      description: "Plugins, marketplace, MCP servers, rules, and skills for Esi.",
    };
  }
  if (path === "help") {
    return {
      title: "Help & support — Esi Docs",
      description: "OOO vault models vs AI assistants, vaults, billing, and what is not shipped yet.",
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

  if (path === "customizing/plugins") {
    return <DocsPluginsPage />;
  }

  if (path === "help") {
    return <DocsHelpPage />;
  }

  return <DocsStubPage path={path} />;
}
