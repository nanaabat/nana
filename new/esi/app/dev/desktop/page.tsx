"use client";

import Link from "next/link";
import { useEffect } from "react";
import { DesktopCompareBento } from "@/components/desktop/DesktopCompareBento";

/** Standalone preview — Cursor Simple Browser: /dev/desktop */
export default function DesktopBentoDevPage() {
  useEffect(() => {
    document.documentElement.dataset.esiTheme = "dark";
    document.documentElement.style.colorScheme = "dark";
  }, []);

  return (
    <main className="esi-desk-dev">
      <p className="esi-desk-dev__hint">
        Dev preview · Apple bento desktop band ·{" "}
        <Link href="/#desktop" className="esi-desk-dev__link">
          full scroll on landing
        </Link>
      </p>
      <div className="esi-landing esi-landing--aba esi-desk-dev__stage">
        <DesktopCompareBento />
      </div>
    </main>
  );
}
