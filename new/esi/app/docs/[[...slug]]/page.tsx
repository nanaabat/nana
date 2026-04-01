import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { DocsPluginsPage } from "@/components/docs/DocsPluginsPage";
import { DocsStubPage } from "@/components/docs/DocsStubPage";
import { DocsWelcomePage } from "@/components/docs/DocsWelcomePage";

type Props = { params: Promise<{ slug?: string[] }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const path = slug?.filter(Boolean).join("/") ?? "";
  if (!path) {
    return { title: "Documentation — Esi" };
  }
  if (path === "get-started/welcome") {
    return { title: "Welcome — Esi Docs", description: "Get started with Esi documentation." };
  }
  if (path === "customizing/plugins") {
    return {
      title: "Plugins — Esi Docs",
      description: "Plugins, marketplace, MCP servers, rules, and skills for Esi.",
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

  if (path === "customizing/plugins") {
    return <DocsPluginsPage />;
  }

  return <DocsStubPage path={path} />;
}
