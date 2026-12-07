"use client";

import { useState } from "react";
import { applyThemeAttribute, writeThemeCookie } from "@/lib/theme/doud-theme-client";
import "./homepage-doudt-click.css";

const LINES = [
  "You clicked.",
  "Now see how far back you can go.",
  "Doud makes going back part of moving forward.",
] as const;

function returnToDark() {
  const host = window.location.hostname;
  applyThemeAttribute(host, "dark");
  writeThemeCookie(host, "dark");
}

/** White Doud't click beat. The click shows the lines and puts the page back on dark. */
export function HomepageDoudtClick() {
  const [clicked, setClicked] = useState(false);

  return (
    <section className="esi-home-doudt" aria-label="Doud't click">
      {clicked ? (
        <div className="esi-home-doudt__reveal" role="status">
          {LINES.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </div>
      ) : (
        <button
          type="button"
          className="esi-home-doudt__trap"
          onClick={() => {
            setClicked(true);
            returnToDark();
          }}
        >
          Doud&apos;t click.
        </button>
      )}
    </section>
  );
}
