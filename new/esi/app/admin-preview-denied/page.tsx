import Link from "next/link";
import {
  ESI_BETA_PREVIEW_HOST,
  ESI_DEV_PREVIEW_WEB_URL,
  ESI_MAIN_WEB_URL,
} from "@/lib/config/public-hosts";

export default function AdminPreviewDeniedPage() {
  return (
    <main className="mx-auto flex min-h-[60vh] max-w-lg flex-col justify-center gap-4 px-6 py-16">
      <p className="text-sm font-medium uppercase tracking-wide text-amber-700 dark:text-amber-300">
        Admin beta only
      </p>
      <h1 className="text-2xl font-semibold text-[var(--esi-text)]">This preview is for admins</h1>
      <p className="text-[var(--esi-text-muted)]">
        <strong>{ESI_BETA_PREVIEW_HOST}</strong> uses production Supabase and Echo, but only{" "}
        <code className="rounded bg-[var(--esi-bg)] px-1">ESI_ADMIN_EMAILS</code> can access it before we ship to{" "}
        {ESI_MAIN_WEB_URL}.
      </p>
      <p className="text-[var(--esi-text-muted)]">
        Developers: use{" "}
        <Link href={ESI_DEV_PREVIEW_WEB_URL} className="underline">
          {ESI_DEV_PREVIEW_WEB_URL.replace("https://", "")}
        </Link>{" "}
        or esi-test for feature work.
      </p>
      <div className="flex flex-wrap gap-3 pt-2">
        <Link
          href="/login"
          className="rounded-lg bg-[var(--esi-text)] px-4 py-2 text-sm font-medium text-[var(--esi-bg)]"
        >
          Sign in as admin
        </Link>
        <Link href="/" className="rounded-lg border border-[var(--esi-border)] px-4 py-2 text-sm">
          Back home
        </Link>
      </div>
    </main>
  );
}
