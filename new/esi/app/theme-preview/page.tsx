import type { Metadata } from "next";
import { ThemePreviewClient } from "@/components/theme/ThemePreviewClient";
import "../theme-preview.css";

export const metadata: Metadata = {
  title: "Theme preview — Esi",
  robots: { index: false, follow: false },
};

export default function ThemePreviewPage() {
  return <ThemePreviewClient />;
}
