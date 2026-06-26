"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { LandingCloserLook } from "@/components/landing/LandingCloserLook";

/** Dev preview — white-on-black closer look: /dev/closer */
export default function CloserDevPage() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    document.documentElement.dataset.esiTheme = "dark";
    document.documentElement.style.colorScheme = "dark";
    setReady(true);
  }, []);

  if (!ready) return null;

  return (
    <main className="esi-closer-dev">
      <p className="esi-closer-dev__hint">
        Dev preview · all-white bubble card ·{" "}
        <Link href="/#closer" className="esi-closer-dev__link">
          full scroll on landing
        </Link>
      </p>
      <div className="esi-landing esi-landing--aba">
        <LandingCloserLook />
      </div>
    </main>
  );
}
