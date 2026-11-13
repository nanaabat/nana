import {
  ESI_DOUD_IT_HREF,
  ESI_II1_WEB_URL,
  ESI_INSTAGRAM_HREF,
  ESI_VAULT_WEB_URL,
  ESI_X_HREF,
} from "@/lib/config/public-hosts";

const navLinkStyle = { display: "inline-flex", gap: "1.25rem", alignItems: "center" };

/**
 * ESI nav. "Doud it" and Doud both open https://wedoudin.com.
 */
export function EsiSiteNav() {
  return (
    <header className="esi-landing__header esi-site-bar">
      <div className="esi-site-bar__inner">
        <nav aria-label="ESI" style={navLinkStyle}>
          <a href="/">Home</a>
          <a href={ESI_DOUD_IT_HREF}>Doud</a>
          <a href="/ooo">OOO</a>
        </nav>
        <a className="esi-site-bar__download" href={ESI_DOUD_IT_HREF}>
          Doud it
        </a>
      </div>
    </header>
  );
}

/** Simple ESI home. The Doud scroll stays on wedoudin.com. */
export function EsiHome() {
  return (
    <div className="esi-landing min-h-screen">
      <EsiSiteNav />
      <main className="esi-landing__hero-copy">
        <h1>ESI</h1>
        <nav aria-label="Connect" style={navLinkStyle}>
          <a href={ESI_INSTAGRAM_HREF}>Instagram</a>
          <a href={ESI_X_HREF}>X</a>
          <a href={`${ESI_II1_WEB_URL}/u/esi`}>II.I</a>
          <a href={`${ESI_VAULT_WEB_URL}/u/esi`}>Vault</a>
        </nav>
      </main>
    </div>
  );
}
