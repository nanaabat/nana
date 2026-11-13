import Link from "next/link";

const NAV = [
  { href: "/work", id: "work", label: "Work" },
  { href: "/research", id: "research", label: "Research" },
  { href: "/writing", id: "writing", label: "Writing" },
  { href: "/features", id: "features", label: "Features" },
  { href: "/about", id: "about", label: "About" },
] as const;

export function ArchiveShell({
  current,
  children,
}: {
  current: (typeof NAV)[number]["id"] | "home";
  children: React.ReactNode;
}) {
  return (
    <div className="nat">
      <a className="nat-skip" href="#nat-content">
        Skip to content
      </a>
      <div className="nat-wrap">
        <header className="nat-header">
          <Link className="nat-brand" href="/">
            Nana Aba Aprewa Turkson
          </Link>
          <nav className="nat-nav-bar" aria-label="Archive">
            {NAV.map((item) => (
              <Link key={item.id} href={item.href} aria-current={current === item.id ? "page" : undefined}>
                {item.label}
              </Link>
            ))}
          </nav>
          <details className="nat-nav">
            <summary className="nat-nav__toggle">Menu</summary>
            <nav className="nat-nav__links" aria-label="Archive">
              {NAV.map((item) => (
                <Link key={item.id} href={item.href} aria-current={current === item.id ? "page" : undefined}>
                  {item.label}
                </Link>
              ))}
            </nav>
          </details>
        </header>
        <main id="nat-content">{children}</main>
        <footer className="nat-footer">Nana Aba Aprewa Turkson. Personal archive.</footer>
      </div>
    </div>
  );
}
