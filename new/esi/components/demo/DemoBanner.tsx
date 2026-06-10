import Link from "next/link";

type DemoBannerProps = {
  active: "profile" | "studio" | "hub";
};

export function DemoBanner({ active }: DemoBannerProps) {
  return (
    <div className="esi-demo-banner">
      <div className="esi-demo-banner__inner">
        <p className="esi-demo-banner__label">Preview · sample data</p>
        <p className="esi-demo-banner__copy">
          7 vaults · 59 commits · photos, video, and portfolio feed — no database required.
        </p>
        <nav className="esi-demo-banner__nav" aria-label="Demo views">
          <Link href="/demo" className={active === "hub" ? "is-active" : ""}>
            Overview
          </Link>
          <Link href="/demo/profile" className={active === "profile" ? "is-active" : ""}>
            Public profile
          </Link>
          <Link href="/demo/studio" className={active === "studio" ? "is-active" : ""}>
            Time machine
          </Link>
          <Link href="/login">Sign in for real data →</Link>
        </nav>
      </div>
    </div>
  );
}
