"use client";

/**
 * Shown only on builds where NEXT_PUBLIC_ESI_SITE_TIER=test (e.g. test-esi-web / Vercel esi-test).
 * Makes x64 vs ia32 expectations obvious for internal testers.
 */
export function DesktopDownloadTestSiteBanner() {
  const tier = process.env.NEXT_PUBLIC_ESI_SITE_TIER;
  if (tier !== "test") return null;

  return (
    <div
      role="region"
      aria-label="Test environment notice"
      className="rounded-xl border border-[var(--esi-border)] bg-[var(--esi-surface-elevated)] px-4 py-3 text-sm text-[var(--esi-text)]"
    >
      <p className="font-semibold text-[var(--esi-text)]">You’re on the test website (test-esi-web)</p>
      <p className="mt-2 text-[var(--esi-text-muted)]">
        <strong className="text-[var(--esi-text)]">Windows installers come in two CPU types.</strong> The
        filename always says which one: look for <code className="rounded bg-[var(--esi-bg)] px-1">Windows-x64</code>{" "}
        (normal PCs) or <code className="rounded bg-[var(--esi-bg)] px-1">Windows-ia32</code> (only if Windows is
        32-bit). Before you run a file, check{" "}
        <strong>Settings → System → About → System type</strong> so you don’t install the wrong build.
      </p>
    </div>
  );
}
