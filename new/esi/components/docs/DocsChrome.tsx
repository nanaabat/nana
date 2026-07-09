"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { EsiHomeLink } from "@/components/brand/EsiHomeLink";
import { EsiLogo } from "@/components/brand/EsiLogo";
import { DocsSidebarNav } from "./DocsSidebarNav";

export function DocsChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "";
  const searchRef = useRef<HTMLInputElement>(null);
  const [kbdSearch, setKbdSearch] = useState("⌘K");
  const [kbdAsk, setKbdAsk] = useState("⌘L");

  useEffect(() => {
    const mac =
      typeof navigator !== "undefined" && /Mac|iPhone|iPod|iPad/i.test(navigator.platform ?? navigator.userAgent);
    setKbdSearch(mac ? "⌘K" : "Ctrl+K");
    setKbdAsk(mac ? "⌘L" : "Ctrl+L");
  }, []);

  const onSearchKey = useCallback((e: KeyboardEvent) => {
    if ((e.metaKey || e.ctrlKey) && (e.key === "k" || e.key === "K")) {
      e.preventDefault();
      searchRef.current?.focus();
    }
  }, []);

  useEffect(() => {
    window.addEventListener("keydown", onSearchKey);
    return () => window.removeEventListener("keydown", onSearchKey);
  }, [onSearchKey]);

  const docsActive = pathname.startsWith("/docs");

  return (
    <div className="docs-root flex min-h-screen flex-col">
      <div className="docs-topbar-shell">
        <header className="docs-topbar">
          <div className="docs-topbar-left">
            <EsiHomeLink className="docs-logo" aria-label="Esi home">
              <EsiLogo markSize={22} />
            </EsiHomeLink>
            <nav className="docs-topnav hidden sm:flex" aria-label="Product">
              <Link href="/docs/get-started/welcome" className={docsActive ? "docs-topnav-active" : ""}>
                Docs
              </Link>
              <Link href="/docs/api/overview" className={pathname.startsWith("/docs/api") ? "docs-topnav-active" : ""}>
                API
              </Link>
              <Link href="/docs/learn" className={pathname.startsWith("/docs/learn") ? "docs-topnav-active" : ""}>
                Learn
              </Link>
              <Link href="/docs/help" className={pathname.startsWith("/docs/help") ? "docs-topnav-active" : ""}>
                Help
              </Link>
            </nav>
          </div>
          <div className="docs-top-center">
            <div className="docs-search-wrap">
              <span className="docs-search-ico" aria-hidden>
                <SearchIcon />
              </span>
              <input
                ref={searchRef}
                type="search"
                placeholder="Search docs…"
                aria-label="Search docs"
                className="docs-search-input"
              />
              <span className="docs-kbd" aria-hidden>
                {kbdSearch}
              </span>
            </div>
            <button type="button" className="docs-btn-ask">
              Ask AI
              <span className="docs-kbd" aria-hidden>
                {kbdAsk}
              </span>
            </button>
          </div>
          <Link href="/dashboard" className="docs-btn-dashboard">
            Dashboard
          </Link>
        </header>
      </div>
      <div className="docs-body">
        <aside className="docs-sidebar">
          <DocsSidebarNav />
        </aside>
        <div className="docs-main-scroll">{children}</div>
      </div>
    </div>
  );
}

function SearchIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden>
      <circle cx="6.5" cy="6.5" r="4.5" />
      <path d="M10 10l4 4" strokeLinecap="round" />
    </svg>
  );
}
