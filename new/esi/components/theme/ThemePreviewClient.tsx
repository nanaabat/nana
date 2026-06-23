"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

const PREVIEW_ROUTES = [
  { label: "Landing", path: "/" },
  { label: "Pricing", path: "/pricing" },
  { label: "Login", path: "/login" },
  { label: "Waitlist", path: "/waitlist?tier=plus" },
  { label: "Checkout", path: "/checkout" },
] as const;

type PreviewPath = (typeof PREVIEW_ROUTES)[number]["path"];
type ThemeMode = "light" | "dark";

function frameSrc(path: string, theme: ThemeMode) {
  const join = path.includes("?") ? "&" : "?";
  return `${path}${join}esi-theme=${theme}&embed=1`;
}

export function ThemePreviewClient() {
  const [mobileTheme, setMobileTheme] = useState<ThemeMode>("light");
  const [mobileRoute, setMobileRoute] = useState<PreviewPath>(PREVIEW_ROUTES[1].path);

  const mobileSrc = useMemo(
    () => frameSrc(mobileRoute, mobileTheme),
    [mobileRoute, mobileTheme],
  );

  const mobileRouteLabel =
    PREVIEW_ROUTES.find((route) => route.path === mobileRoute)?.label ?? "Page";

  return (
    <div className="esi-theme-preview-page">
      <header className="esi-theme-preview-page__bar">
        <div>
          <h1 className="esi-theme-preview-page__title">Light vs dark</h1>
          <p className="esi-theme-preview-page__hint">
            Desktop: both columns at once · Phone: pick a theme and page below
          </p>
        </div>
        <nav className="esi-theme-preview-page__links" aria-label="Open full pages">
          <Link href="/pricing?esi-theme=light">Pricing (light)</Link>
          <Link href="/pricing?esi-theme=dark">Pricing (dark)</Link>
          <Link href="/login?esi-theme=light">Login (light)</Link>
          <Link href="/login?esi-theme=dark">Login (dark)</Link>
        </nav>
      </header>

      <div className="esi-theme-preview-page__mobile" aria-label="Mobile theme preview">
        <div className="esi-theme-preview-page__mobile-tabs" role="tablist" aria-label="Theme">
          <button
            type="button"
            role="tab"
            aria-selected={mobileTheme === "light"}
            className={
              mobileTheme === "light"
                ? "esi-theme-preview-page__mobile-tab is-active is-light"
                : "esi-theme-preview-page__mobile-tab is-light"
            }
            onClick={() => setMobileTheme("light")}
          >
            Light
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mobileTheme === "dark"}
            className={
              mobileTheme === "dark"
                ? "esi-theme-preview-page__mobile-tab is-active is-dark"
                : "esi-theme-preview-page__mobile-tab is-dark"
            }
            onClick={() => setMobileTheme("dark")}
          >
            Dark
          </button>
        </div>

        <div className="esi-theme-preview-page__mobile-routes" role="tablist" aria-label="Page">
          {PREVIEW_ROUTES.map((route) => (
            <button
              key={route.path}
              type="button"
              role="tab"
              aria-selected={mobileRoute === route.path}
              className={
                mobileRoute === route.path
                  ? "esi-theme-preview-page__mobile-route is-active"
                  : "esi-theme-preview-page__mobile-route"
              }
              onClick={() => setMobileRoute(route.path)}
            >
              {route.label}
            </button>
          ))}
        </div>

        <div className="esi-theme-preview-page__mobile-frame-wrap">
          <p className="esi-theme-preview-page__frame-label">
            {mobileRouteLabel} — {mobileTheme}
          </p>
          <iframe
            key={mobileSrc}
            className="esi-theme-preview-page__mobile-frame"
            title={`${mobileRouteLabel} — ${mobileTheme} theme`}
            src={mobileSrc}
          />
        </div>
      </div>

      <div className="esi-theme-preview-page__grid">
        <section className="esi-theme-preview-page__col" aria-label="Light theme">
          <p className="esi-theme-preview-page__label esi-theme-preview-page__label--light">
            Light — white background
          </p>
          <div className="esi-theme-preview-page__frames">
            {PREVIEW_ROUTES.map((route) => (
              <div key={`light-${route.path}`} className="esi-theme-preview-page__frame-wrap">
                <p className="esi-theme-preview-page__frame-label">{route.label}</p>
                <iframe
                  className="esi-theme-preview-page__frame"
                  title={`${route.label} — light theme`}
                  src={frameSrc(route.path, "light")}
                  loading="lazy"
                />
              </div>
            ))}
          </div>
        </section>

        <section className="esi-theme-preview-page__col" aria-label="Dark theme">
          <p className="esi-theme-preview-page__label esi-theme-preview-page__label--dark">
            Dark — instrument panel
          </p>
          <div className="esi-theme-preview-page__frames">
            {PREVIEW_ROUTES.map((route) => (
              <div key={`dark-${route.path}`} className="esi-theme-preview-page__frame-wrap">
                <p className="esi-theme-preview-page__frame-label">{route.label}</p>
                <iframe
                  className="esi-theme-preview-page__frame"
                  title={`${route.label} — dark theme`}
                  src={frameSrc(route.path, "dark")}
                  loading="lazy"
                />
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
