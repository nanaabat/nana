"use client";

import Link from "next/link";
import type { ProjectWithMeta } from "@/types/project";

type TimeMachineIgnitionProps = {
  variant: "no-vault" | "awaiting-save";
  project?: ProjectWithMeta | null;
};

const STEPS = [
  {
    n: "01",
    title: "Link a vault",
    body: "One home for your project — states, files, and the Chronicle that remembers every save.",
    cta: { label: "Link vault", href: "/projects/new" },
  },
  {
    n: "02",
    title: "Pair your folder",
    body: "Esi Desktop watches the folder once. After that, every save becomes a moment — automatically.",
    cta: { label: "Get desktop", href: "/download/desktop" },
  },
  {
    n: "03",
    title: "Keep working",
    body: "Rhino, Illustrator, AutoCAD — save like you always do. Esi captures. You scrub backward anytime.",
    cta: null,
  },
] as const;

export function TimeMachineIgnition({ variant, project }: TimeMachineIgnitionProps) {
  return (
    <div className="esi-tm-ignition" aria-labelledby="tm-ignition-heading">
      <div className="esi-tm-ignition__dial" aria-hidden>
        <svg viewBox="0 0 200 200" className="esi-tm-ignition__dial-svg">
          <circle cx="100" cy="100" r="88" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="1" />
          <circle cx="100" cy="100" r="72" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="1.2" strokeDasharray="4 8" />
          <circle cx="100" cy="100" r="54" fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth="1.4" />
          <line x1="100" y1="100" x2="100" y2="28" stroke="rgba(255,255,255,0.55)" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="100" cy="100" r="5" fill="#ffffff" />
          <circle cx="100" cy="100" r="12" fill="none" stroke="rgba(255,255,255,0.25)" strokeWidth="0.8" className="esi-tm-ignition__pulse" />
        </svg>
        <p className="esi-tm-ignition__dial-label">v00</p>
      </div>

      <div className="esi-tm-ignition__copy">
        <p className="esi-studio__eyebrow">Ignition sequence</p>
        <h2 id="tm-ignition-heading" className="esi-tm-ignition__title">
          {variant === "no-vault" ? "Start the machine." : "Waiting for first save."}
        </h2>
        <p className="esi-tm-ignition__lede">
          {variant === "no-vault"
            ? "Esi is a design time machine. Link a vault, pair a folder, and your Chronicle begins on the first commit."
            : project
              ? `“${project.title}” is linked. Pair desktop or add the first commit — then this dial fills with every moment you can restore.`
              : "Your vault is ready. Add the first commit to light up the timeline."}
        </p>

        <ol className="esi-tm-ignition__steps">
          {STEPS.map((step) => (
            <li key={step.n} className="esi-tm-ignition__step">
              <span className="esi-tm-ignition__step-n">{step.n}</span>
              <div>
                <p className="esi-tm-ignition__step-title">{step.title}</p>
                <p className="esi-tm-ignition__step-body">{step.body}</p>
                {step.cta ? (
                  <Link href={step.cta.href} className="esi-tm-ignition__step-link">
                    {step.cta.label} →
                  </Link>
                ) : null}
              </div>
            </li>
          ))}
        </ol>

        {variant === "awaiting-save" && project ? (
          <div className="esi-tm-ignition__actions">
            <Link href={`/projects/${project.id}`} className="esi-workspace__cta esi-workspace__cta--primary">
              Add first commit
            </Link>
            <Link href="/download/desktop" className="esi-workspace__cta">
              Pair desktop
            </Link>
          </div>
        ) : (
          <div className="esi-tm-ignition__actions">
            <Link href="/projects/new" className="esi-workspace__cta esi-workspace__cta--primary">
              Link first vault
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
