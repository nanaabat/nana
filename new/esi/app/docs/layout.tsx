import type { ReactNode } from "react";
import { Inter } from "next/font/google";
import "@/app/docs/docs-globals.css";
import { DocsChrome } from "@/components/docs/DocsChrome";

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-docs-inter",
});

export default function DocsLayout({ children }: { children: ReactNode }) {
  return (
    <div className={`${inter.className} ${inter.variable}`}>
      <DocsChrome>{children}</DocsChrome>
    </div>
  );
}
