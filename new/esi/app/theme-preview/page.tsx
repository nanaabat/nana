import type { Metadata } from "next";
import { headers } from "next/headers";
import { ThemePreviewClient } from "@/components/theme/ThemePreviewClient";
import { titleForServingHost } from "@/lib/seo/doud-document-title";
import "../theme-preview.css";

export async function generateMetadata(): Promise<Metadata> {
  const host = (await headers()).get("host");
  return {
    title: titleForServingHost(host, "Theme preview Esi"),
    robots: { index: false, follow: false },
  };
}

export default function ThemePreviewPage() {
  return <ThemePreviewClient />;
}
