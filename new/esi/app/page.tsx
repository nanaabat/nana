import Link from "next/link";
import { Button } from "@/components/ui/Button";

/**
 * Landing welcome page. Cursor-style entry: left-aligned hero, Begin + See How It Works.
 * Esi UI showcase replaces video. See docs/esi-mvp-ui-requirements.md §10.
 */
export default function LandingPage() {
  const corePoints = [
    {
      title: "Project memory",
      description: "Keep every file state in one timeline so your work can move forward without losing the path behind it.",
    },
    {
      title: "Intentional commits",
      description: "Record milestones with a message, a primary file, and supporting previews when the work is ready.",
    },
    {
      title: "Restore anytime",
      description: "Return to older states, compare decisions, and share the version that matters without guesswork.",
    },
  ];

  const workflowSteps = [
    "Sign in, open a project, and create a commit from the web app.",
    "Choose the file you want to record and add a clear message for that moment in the project.",
    "See the new state on the timeline, then restore or download it whenever you need it.",
  ];

  const supportedFiles = [
    ".3dm (Rhino)",
    ".ai (Illustrator)",
    ".psd (Photoshop)",
    ".indd (InDesign)",
    ".pdf",
    ".png",
    ".jpg",
  ];

  const roadmapPhases = [
    {
      label: "Phase 1",
      title: "Now",
      description: "Web-only manual commits. Upload in the browser, create commits, and review the timeline.",
      accent: true,
    },
    {
      label: "Phase 2",
      title: "Next",
      description: "Faster uploads, richer previews, and deeper workflow shortcuts while keeping the same project memory model.",
      accent: false,
    },
    {
      label: "Phase 3",
      title: "Later",
      description: "Collaboration, branching, and richer review flows for teams working across multiple creative directions.",
      accent: false,
    },
  ];

  return (
    <div className="esi-landing min-h-screen bg-[var(--esi-bg)]">
      <header className="esi-landing__header px-6 py-6 md:px-10">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-6">
          <span className="esi-landing__logo text-lg font-semibold text-[var(--esi-text)]">
            Esi
          </span>
          <nav className="esi-landing__nav flex items-center gap-6">
            <Link
              href="#product"
              className="text-sm text-[var(--esi-text-muted)] hover:text-[var(--esi-text)]"
            >
              Product
            </Link>
            <Link
              href="#roadmap"
              className="text-sm text-[var(--esi-text-muted)] hover:text-[var(--esi-text)]"
            >
              Roadmap
            </Link>
            <Link
              href="/login"
              className="text-sm text-[var(--esi-text-muted)] hover:text-[var(--esi-text)]"
            >
              Sign in
            </Link>
            <Link href="/login">
              <Button
                variant="primary"
                className="rounded-full bg-white px-6 py-3 text-base font-medium text-black hover:bg-gray-100"
              >
                Begin
              </Button>
            </Link>
          </nav>
        </div>
      </header>

      <section className="esi-landing__hero px-6 pt-10 pb-18 md:px-10 md:pt-14 md:pb-24">
        <div className="mx-auto flex w-full max-w-5xl flex-col items-center gap-10">
          <div className="esi-landing__hero-copy max-w-3xl text-center">
            <p className="text-lg font-medium tracking-tight text-[var(--esi-text)]">
              Built for evolution.
            </p>
            <h1 className="mt-3 text-4xl font-semibold leading-tight tracking-tight text-[var(--esi-text)] sm:text-5xl lg:text-6xl">
              Time machine
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-lg leading-8 text-[var(--esi-text-muted)]">
              Control every moment of your design
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Link href="/login">
                <Button
                  variant="primary"
                  className="rounded-full bg-white px-6 py-3 text-base font-medium text-black hover:bg-gray-100"
                >
                  Begin
                </Button>
              </Link>
              <a
                href="#esi-ui-showcase"
                className="inline-flex items-center justify-center rounded-full border border-[var(--esi-border)] bg-[var(--esi-surface)] px-6 py-3 text-base font-medium text-[var(--esi-text)] transition hover:bg-[var(--esi-surface-elevated)]"
              >
                See how it works
              </a>
            </div>
          </div>

          <div className="w-full max-w-4xl rounded-2xl border border-[var(--esi-border)] bg-[var(--esi-surface)] p-5 shadow-[0_0_0_1px_rgba(255,255,255,0.02)]">
            <div className="flex items-center justify-between border-b border-[var(--esi-border)] pb-4">
              <div>
                <p className="text-xs uppercase tracking-[0.16em] text-[var(--esi-text)]">
                  Current project
                </p>
                <h2 className="mt-2 text-xl font-semibold text-[var(--esi-text)]">
                  Midreview Housing Study
                </h2>
              </div>
              <span className="border border-[var(--esi-border)] px-3 py-1 text-xs text-[var(--esi-text-muted)]">
                Timeline active
              </span>
            </div>

            <div className="space-y-4 py-5">
              <div className="border border-[var(--esi-border)] bg-[var(--esi-surface-elevated)] p-4">
                <p className="text-xs uppercase tracking-[0.12em] text-[var(--esi-text-muted)]">
                  Latest state
                </p>
                <p className="mt-2 text-sm font-medium text-[var(--esi-text)]">
                  Presentation export for pin-up review
                </p>
                <p className="mt-1 text-sm text-[var(--esi-text-muted)]">
                  `presentation` lane · preview attached · ready to share
                </p>
              </div>

              <div className="space-y-3">
                {["Model massing options explored", "Drawing set aligned with review comments", "Presentation board captured as a recoverable state"].map((item) => (
                  <div key={item} className="flex items-start gap-3 border-l border-[var(--esi-border)] pl-4">
                    <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-[var(--esi-text)]" />
                    <p className="text-sm leading-6 text-[var(--esi-text-muted)]">{item}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-[var(--esi-border)] pt-4 text-sm">
              <span className="text-[var(--esi-text-muted)]">Restore any state when needed</span>
              <span className="text-[var(--esi-text)]">Timeline ready</span>
            </div>
          </div>
        </div>
      </section>

      <section id="product" className="esi-landing__welcome px-6 py-16 scroll-mt-20 md:px-10">
        <div className="mx-auto max-w-5xl">
          <div className="mx-auto max-w-3xl text-center">
            <p className="text-sm uppercase tracking-[0.18em] text-[var(--esi-text)]">Product</p>
            <h2 className="mt-4 mb-6 text-3xl font-semibold text-[var(--esi-text)]">
              What is Esi?
            </h2>
            <p className="text-lg leading-8 text-[var(--esi-text-muted)]">
              Esi gives every project a timeline of recoverable states. Each commit becomes a deliberate checkpoint with enough context to restore, compare, or present what changed.
            </p>
          </div>

          <div className="mt-12 grid gap-4 md:grid-cols-3">
            {corePoints.map((point) => (
              <div key={point.title} className="border border-[var(--esi-border)] bg-[var(--esi-surface)] p-5">
                <p className="text-sm font-medium text-[var(--esi-text)]">{point.title}</p>
                <p className="mt-3 text-sm leading-7 text-[var(--esi-text-muted)]">
                  {point.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="esi-landing__how px-6 py-16 md:px-10">
        <div className="mx-auto max-w-5xl">
          <div className="mx-auto max-w-3xl text-center">
            <p className="text-sm uppercase tracking-[0.18em] text-[var(--esi-text)]">Workflow</p>
            <h2 className="mt-4 mb-2 text-3xl font-semibold text-[var(--esi-text)]">
              How it works today
            </h2>
            <p className="mb-10 text-sm text-[var(--esi-text-muted)]">
              Phase 1 stays intentionally simple: web-first commits, manual control, and a clear timeline.
            </p>
          </div>

          <ol className="mx-auto grid max-w-5xl gap-4 md:grid-cols-3">
            {workflowSteps.map((step, index) => (
              <li key={step} className="border border-[var(--esi-border)] bg-[var(--esi-surface)] p-5">
                <span className="inline-flex h-8 w-8 items-center justify-center border border-[var(--esi-text)] text-sm font-semibold text-[var(--esi-text)]">
                  {index + 1}
                </span>
                <p className="mt-4 text-sm leading-7 text-[var(--esi-text-muted)]">{step}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="esi-landing__files px-6 py-16 md:px-10">
        <div className="esi-landing__files-inner mx-auto max-w-3xl text-center">
          <h2 className="esi-landing__files-title mb-2 text-2xl font-semibold text-[var(--esi-text)]">
            Supported files
          </h2>
          <p className="esi-landing__files-desc mb-6 text-sm text-[var(--esi-text-muted)]">
            Whitelist only. Other extensions are rejected.
          </p>
          <div className="esi-landing__files-pills flex flex-wrap justify-center gap-2">
            {supportedFiles.map(
              (label) => (
                <span
                  key={label}
                  className="border border-[var(--esi-border)] bg-[var(--esi-surface)] px-3 py-1.5 text-xs text-[var(--esi-text-muted)]"
                >
                  {label}
                </span>
              )
            )}
          </div>
        </div>
      </section>

      <section id="roadmap" className="esi-landing__roadmap px-6 py-16 scroll-mt-20 md:px-10">
        <div className="mx-auto max-w-5xl">
          <div className="mx-auto max-w-3xl text-center">
            <p className="text-sm uppercase tracking-[0.18em] text-[var(--esi-text)]">Roadmap</p>
            <h2 className="mt-4 mb-6 text-3xl font-semibold text-[var(--esi-text)]">
              Roadmap
            </h2>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            {roadmapPhases.map((phase) => (
              <div key={phase.label} className="border border-[var(--esi-border)] bg-[var(--esi-surface)] p-5">
                <p className={`text-xs font-medium uppercase tracking-[0.16em] ${phase.accent ? "text-[var(--esi-text)]" : "text-[var(--esi-text-muted)]"}`}>
                  {phase.label}
                </p>
                <p className="mt-3 text-lg font-semibold text-[var(--esi-text)]">{phase.title}</p>
                <p className="mt-2 text-sm leading-7 text-[var(--esi-text-muted)]">{phase.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section
        id="esi-ui-showcase"
        className="esi-landing__ui px-6 py-16 scroll-mt-20 md:px-10"
        aria-labelledby="esi-ui-heading"
      >
        <div className="esi-landing__ui-inner mx-auto max-w-5xl">
          <h2 id="esi-ui-heading" className="esi-landing__ui-title mb-2 text-center text-2xl font-semibold text-[var(--esi-text)]">
            Esi in action
          </h2>
          <p className="esi-landing__ui-definition mb-8 text-center text-[var(--esi-text-muted)]">
            Your dashboard: plan strip, activity heatmap, and your worlds. Create commits, restore any state, and keep every version in one timeline.
          </p>
          <div className="esi-landing__ui-mockup overflow-hidden border border-[var(--esi-border)] bg-[var(--esi-surface)]">
            <div className="flex min-h-[420px]">
              <aside className="esi-landing__mock-sidebar w-48 shrink-0 border-r border-[var(--esi-border)] bg-[var(--esi-surface-elevated)] p-3">
                <div className="mb-3 h-8 w-24 rounded bg-[var(--esi-surface-elevated)]" />
                <div className="mb-1 h-3 w-20 rounded bg-[var(--esi-text-muted)]/30" />
                <div className="mb-4 h-3 w-16 rounded bg-[var(--esi-text-muted)]/20" />
                <nav className="space-y-0.5">
                  {["Overview", "Projects", "Activity", "Billing & Plan"].map((label, i) => (
                    <div key={label} className={`h-8 rounded-lg ${i === 0 ? "bg-[var(--esi-surface-elevated)]" : ""}`} />
                  ))}
                </nav>
              </aside>
              <div className="esi-landing__mock-main flex-1 p-4">
                <div className="mb-4 h-6 w-32 rounded bg-[var(--esi-surface-elevated)]" />
                <div className="mb-6 flex gap-3">
                  {[1, 2, 3].map((i) => (
                    <div
                      key={i}
                      className="h-36 w-full max-w-[180px] border border-[var(--esi-border)] bg-[var(--esi-surface)] p-3"
                    >
                      <div className="h-4 w-12 rounded bg-[var(--esi-text-muted)]/30" />
                      <div className="mt-2 h-5 w-14 rounded bg-[var(--esi-text-muted)]/20" />
                      <div className="mt-3 h-3 w-full rounded bg-[var(--esi-text-muted)]/10" />
                      <div className="mt-2 h-3 w-3/4 rounded bg-[var(--esi-text-muted)]/10" />
                      <div className="mt-3 h-8 w-full rounded bg-[var(--esi-surface-elevated)]" />
                    </div>
                  ))}
                </div>
                <div className="mb-2 h-4 w-24 rounded bg-[var(--esi-text-muted)]/20" />
                <div className="mb-1 h-8 w-16 rounded bg-[var(--esi-text)]/80" />
                <div className="mb-4 h-3 w-28 rounded bg-[var(--esi-text-muted)]/20" />
                <div className="mb-2 grid grid-cols-7 gap-0.5" style={{ width: "min(100%, 280px)" }}>
                  {Array.from({ length: 14 * 7 }).map((_, i) => (
                    <div
                      key={i}
                      className={`h-2 rounded-sm ${i % 5 === 0 ? "bg-[var(--esi-heat-mid)]" : i % 7 === 0 ? "bg-[var(--esi-heat-low)]" : "bg-[var(--esi-surface-elevated)]"}`}
                    />
                  ))}
                </div>
                <div className="flex items-center justify-between gap-2">
                  <div className="h-5 w-28 rounded bg-[var(--esi-text-muted)]/20" />
                  <div className="h-9 w-36 rounded bg-[var(--esi-surface-elevated)]" />
                </div>
                <div className="mt-4 flex gap-3">
                  <div className="h-20 flex-1 border border-[var(--esi-border)] bg-[var(--esi-surface)] p-3">
                    <div className="h-4 w-3/4 rounded bg-[var(--esi-text)]/60" />
                    <div className="mt-2 h-3 w-1/2 rounded bg-[var(--esi-text-muted)]/30" />
                  </div>
                  <div className="h-20 flex-1 border border-[var(--esi-border)] bg-[var(--esi-surface)] p-3 opacity-80">
                    <div className="h-4 w-2/3 rounded bg-[var(--esi-text-muted)]/40" />
                    <div className="mt-2 h-3 w-1/3 rounded bg-[var(--esi-text-muted)]/20" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="esi-landing__works px-6 py-16 md:px-10">
        <p className="esi-landing__works-title mb-6 text-center text-sm font-medium text-[var(--esi-text-muted)]">
          Works with Rhino and the applications you already use
        </p>
        <div className="esi-landing__works-pills mx-auto flex max-w-2xl flex-wrap justify-center gap-3">
          {["Rhino", "Adobe Illustrator", "InDesign", "SketchUp", "AutoCAD"].map(
            (app) => (
              <span
                key={app}
                className="border border-[var(--esi-border)] bg-[var(--esi-surface)] px-4 py-2 text-sm text-[var(--esi-text-muted)]"
              >
                {app}
              </span>
            )
          )}
        </div>
      </section>

      <section className="esi-landing__final px-6 py-16 text-center md:px-10">
        <p className="esi-landing__final-text text-lg text-[var(--esi-text-muted)]">
          Start building with Esi
        </p>
        <Link href="/login" className="esi-landing__final-cta mt-4 inline-block">
          <Button
            variant="primary"
            className="rounded-full bg-white px-6 py-3 text-base font-medium text-black hover:bg-gray-100"
          >
            Begin
          </Button>
        </Link>
      </section>

      <footer className="esi-landing__footer px-6 py-8 text-center text-xs text-[var(--esi-text-muted)]">
        <p className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
          <Link href="#product" className="hover:text-[var(--esi-text)]">
            Product
          </Link>
          <span aria-hidden>·</span>
          <span className="text-[var(--esi-text-muted)]/60">Resources</span>
          <span aria-hidden>·</span>
          <Link href="/legal" className="hover:text-[var(--esi-text)]">
            Legal
          </Link>
          <span aria-hidden>·</span>
          <Link href="/legal/installer-agreement" className="hover:text-[var(--esi-text)]">
            Installer license
          </Link>
        </p>
      </footer>
    </div>
  );
}
