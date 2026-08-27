"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import {
  DESIGN_LICENSES,
  DESIGN_TEMPLATES,
  DESCRIPTION_MAX_WORDS,
} from "@/lib/constants/project-create";
import { vaultPlanLimitHint } from "@/lib/constants/plans";
import type { PlanSlug } from "@/types/user";
import { slugify } from "@/lib/utils/slug";
import { countWords } from "@/lib/utils/text";
import { isDatabaseSetupErrorMessage } from "@/lib/utils/db-setup";
import { DatabaseSetupNotice } from "@/components/projects/DatabaseSetupNotice";

function suggestName(): string {
  const words = ["creative", "design", "studio", "world", "pitch", "handoff"];
  const a = words[Math.floor(Math.random() * words.length)];
  const b = words[Math.floor(Math.random() * words.length)];
  return `${a}-${b}`;
}

export function CreateProjectForm() {
  const router = useRouter();
  const [ownerHandle, setOwnerHandle] = useState("…");
  const [meLoading, setMeLoading] = useState(true);
  const [plan, setPlan] = useState<PlanSlug>("free");

  const [title, setTitle] = useState("");
  const [slugCustom, setSlugCustom] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [description, setDescription] = useState("");
  const [visibility, setVisibility] = useState<"private" | "unlisted" | "public">(
    "private"
  );
  const [templateKey, setTemplateKey] = useState("none");
  const [readmeEnabled, setReadmeEnabled] = useState(false);
  const [readme, setReadme] = useState("");
  const [license, setLicense] = useState("none");

  const [suggestion] = useState(() => suggestName());
  const [touched, setTouched] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** True after GET /api/projects indicates migrations not applied */
  const [dbNotReadyFromApi, setDbNotReadyFromApi] = useState(false);

  const probeProjectsApi = useCallback(() => {
    fetch("/api/projects", { cache: "no-store", credentials: "include" })
      .then(async (res) => {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        if (res.ok) {
          setDbNotReadyFromApi(false);
          return;
        }
        if (data.error && isDatabaseSetupErrorMessage(data.error)) {
          setDbNotReadyFromApi(true);
        } else {
          setDbNotReadyFromApi(false);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    probeProjectsApi();
  }, [probeProjectsApi]);

  useEffect(() => {
    const onFocus = () => probeProjectsApi();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [probeProjectsApi]);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/me", { credentials: "include" })
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return;
        if (data.ownerHandle) setOwnerHandle(data.ownerHandle);
        const raw = String(data.plan || "free").trim().toLowerCase();
        if (
          raw === "plus" ||
          raw === "pro" ||
          raw === "beta" ||
          raw === "staff" ||
          raw === "free"
        ) {
          setPlan(raw);
        }
      })
      .finally(() => {
        if (!cancelled) setMeLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const derivedSlug = useMemo(() => {
    if (slugTouched && slugCustom.trim()) return slugify(slugCustom);
    if (title.trim()) return slugify(title);
    return "vault-name";
  }, [title, slugCustom, slugTouched]);

  const wordCount = useMemo(() => countWords(description.trim()), [description]);
  const descOver = wordCount > DESCRIPTION_MAX_WORDS;

  const titleError = useMemo(() => {
    if (!touched) return undefined;
    if (!title.trim()) return "Vault name is required.";
    if (title.trim().length < 2) return "At least 2 characters.";
    return undefined;
  }, [title, touched]);

  const submit = useCallback(async () => {
    setTouched(true);
    setError(null);
    if (!title.trim() || title.trim().length < 2 || descOver) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          title: title.trim(),
          slug: slugTouched && slugCustom.trim() ? slugify(slugCustom) : undefined,
          description: description.trim() || undefined,
          visibility,
          template_key: templateKey,
          readme: readmeEnabled && readme.trim() ? readme.trim() : null,
          license: license === "none" ? null : license,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not create vault.");
        return;
      }
      router.push(`/projects/${data.project.id}?created=1`);
    } catch {
      setError("Network error. Try again.");
    } finally {
      setSubmitting(false);
    }
  }, [
    title,
    slugCustom,
    slugTouched,
    description,
    visibility,
    templateKey,
    readmeEnabled,
    readme,
    license,
    descOver,
    router,
  ]);

  const showSetupNotice =
    dbNotReadyFromApi ||
    (!!error && isDatabaseSetupErrorMessage(error));

  return (
    <div className="esi-create-project mx-auto max-w-3xl">
      <div className="mb-8 border-b border-[var(--esi-border)] pb-8">
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--esi-text)]">
          Create a new vault
        </h1>
        <p className="mt-2 text-sm text-[var(--esi-text-muted)]">
          A <strong className="text-[var(--esi-text)]">vault</strong> is the home for
          your design sheets and their immutable sealed moments. Create the vault
          here; you will connect working files afterward.
        </p>
        <p className="mt-2 text-sm text-[var(--esi-text-muted)]">
          After creation, use Desk to link any working folder and Seal sheets
          with GOS. OOO Connect is optional for live, object-aware CAD moments.
        </p>
        <p className="mt-2 text-xs text-[var(--esi-text-muted)]">
          Required fields are marked with an asterisk (*).
        </p>
      </div>

      {showSetupNotice && (
        <div className="mb-10">
          <DatabaseSetupNotice />
        </div>
      )}

      {/* 1 General */}
      <section className="mb-10">
        <h2 className="mb-4 flex items-baseline gap-2 text-lg font-semibold text-[var(--esi-text)]">
          <span className="text-[var(--esi-text-muted)]">1</span>
          General
        </h2>

        <div className="space-y-5 rounded-xl border border-[var(--esi-border)] bg-[var(--esi-surface)] p-6">
          <div>
            <label className="mb-1 block text-sm text-[var(--esi-text-muted)]">
              Owner <span className="text-[var(--esi-error)]">*</span>
            </label>
            <div className="flex flex-wrap items-center gap-1 rounded-lg border border-[var(--esi-border)] bg-[var(--esi-surface-elevated)] px-3 py-2.5 text-sm">
              <span className="font-medium text-[var(--esi-text)]">
                {meLoading ? "…" : ownerHandle}
              </span>
              <span className="text-[var(--esi-text-muted)]">/</span>
              <span className="text-[var(--esi-text-muted)]">{derivedSlug}</span>
            </div>
            <p className="mt-1 text-xs text-[var(--esi-text-muted)]">
              Public path: /u/{ownerHandle || "you"}/{derivedSlug || "vault-name"} when the vault is
              public or unlisted.
            </p>
          </div>

          <Input
            label="Vault name *"
            placeholder="e.g. spring-2026-pavilion"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={() => setTouched(true)}
            error={titleError}
          />
          <p className="-mt-2 text-xs text-[var(--esi-text-muted)]">
            Good names are short and memorable. How about{" "}
            <button
              type="button"
              className="text-[var(--esi-success)] hover:underline"
              onClick={() => setTitle(suggestion)}
            >
              {suggestion}
            </button>
            ?
          </p>

          <div>
            <label className="mb-1 block text-sm text-[var(--esi-text-muted)]">
              URL slug (optional)
            </label>
            <input
              type="text"
              className="w-full rounded-lg border border-[var(--esi-border)] bg-[var(--esi-surface-elevated)] px-3 py-2 text-sm text-[var(--esi-text)] placeholder:text-[var(--esi-text-muted)] focus:border-[var(--esi-accent)] focus:outline-none focus:ring-1 focus:ring-[var(--esi-accent)]"
              placeholder={derivedSlug}
              value={slugCustom}
              onChange={(e) => {
                setSlugCustom(e.target.value);
                setSlugTouched(true);
              }}
            />
            <p className="mt-1 text-xs text-[var(--esi-text-muted)]">
              Leave blank to generate from the vault name. Letters, numbers, and hyphens
              only.
            </p>
          </div>

          <div>
            <label className="mb-1 block text-sm text-[var(--esi-text-muted)]">
              Description
            </label>
            <textarea
              className={`w-full rounded-lg border bg-[var(--esi-surface-elevated)] px-3 py-2 text-sm text-[var(--esi-text)] placeholder:text-[var(--esi-text-muted)] focus:outline-none focus:ring-1 focus:ring-[var(--esi-accent)] ${
                descOver ? "border-[var(--esi-error)]" : "border-[var(--esi-border)] focus:border-[var(--esi-accent)]"
              }`}
              placeholder="Short summary for cards and lists (optional)"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={4}
            />
            <p
              className={`mt-1 text-xs ${descOver ? "text-[var(--esi-error)]" : "text-[var(--esi-text-muted)]"}`}
            >
              {wordCount} / {DESCRIPTION_MAX_WORDS} words
            </p>
          </div>
        </div>
      </section>

      {/* 2 Configuration */}
      <section className="mb-10">
        <h2 className="mb-4 flex items-baseline gap-2 text-lg font-semibold text-[var(--esi-text)]">
          <span className="text-[var(--esi-text-muted)]">2</span>
          Configuration
        </h2>

        <div className="space-y-6 rounded-xl border border-[var(--esi-border)] bg-[var(--esi-surface)] p-6">
          <div>
            <label className="mb-1 block text-sm font-medium text-[var(--esi-text)]">
              Choose visibility <span className="text-[var(--esi-error)]">*</span>
            </label>
            <p className="mb-2 text-xs text-[var(--esi-text-muted)]">
              Choose who can see this vault and (later) contribute states.
            </p>
            <div className="flex flex-wrap gap-2">
              {(["private", "unlisted", "public"] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setVisibility(v)}
                  className={`rounded-lg border px-4 py-2 text-sm font-medium transition ${
                    visibility === v
                      ? "border-[var(--esi-accent)] bg-[var(--esi-surface-elevated)] text-[var(--esi-text)]"
                      : "border-[var(--esi-border)] text-[var(--esi-text-muted)] hover:bg-[var(--esi-surface-elevated)]"
                  }`}
                >
                  {v === "private" && "Private"}
                  {v === "unlisted" && "Unlisted"}
                  {v === "public" && "Public"}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-[var(--esi-text)]">
              Start with a template
            </label>
            <p className="mb-2 text-xs text-[var(--esi-text-muted)]">
              Templates suggest how you might structure your design README (optional).
            </p>
            <select
              className="w-full max-w-md rounded-lg border border-[var(--esi-border)] bg-[var(--esi-surface-elevated)] px-3 py-2.5 text-sm text-[var(--esi-text)] focus:border-[var(--esi-accent)] focus:outline-none"
              value={templateKey}
              onChange={(e) => setTemplateKey(e.target.value)}
            >
              {DESIGN_TEMPLATES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>

          <div className="border-t border-[var(--esi-border)] pt-6">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-[var(--esi-text)]">Design README</p>
                <p className="text-xs text-[var(--esi-text-muted)]">
                  Context for viewers: intent, audience, and references.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={readmeEnabled}
                onClick={() => setReadmeEnabled(!readmeEnabled)}
                className={`relative h-7 w-12 shrink-0 rounded-full transition ${
                  readmeEnabled ? "bg-[var(--esi-accent)]" : "bg-[var(--esi-border)]"
                }`}
              >
                <span
                  className={`absolute top-1 left-1 h-5 w-5 rounded-full bg-white transition ${
                    readmeEnabled ? "translate-x-5" : ""
                  }`}
                />
              </button>
            </div>
            {readmeEnabled && (
              <textarea
                className="mt-3 w-full rounded-lg border border-[var(--esi-border)] bg-[var(--esi-surface-elevated)] px-3 py-2 text-sm text-[var(--esi-text)] focus:border-[var(--esi-accent)] focus:outline-none"
                placeholder="What should someone know when they open this vault?"
                value={readme}
                onChange={(e) => setReadme(e.target.value)}
                rows={6}
              />
            )}
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-[var(--esi-text)]">
              License
            </label>
            <p className="mb-2 text-xs text-[var(--esi-text-muted)]">
              How others may use your work when the vault is shared publicly.
            </p>
            <select
              className="w-full max-w-md rounded-lg border border-[var(--esi-border)] bg-[var(--esi-surface-elevated)] px-3 py-2.5 text-sm text-[var(--esi-text)] focus:border-[var(--esi-accent)] focus:outline-none"
              value={license}
              onChange={(e) => setLicense(e.target.value)}
            >
              {DESIGN_LICENSES.map((l) => (
                <option key={l.value} value={l.value}>
                  {l.label}
                </option>
              ))}
            </select>
          </div>

            <p className="text-xs text-[var(--esi-text-muted)]">
            {meLoading ? "Loading plan…" : vaultPlanLimitHint(plan)}
          </p>
        </div>
      </section>

      {error && !isDatabaseSetupErrorMessage(error) && (
        <div
          className="mb-8 rounded-xl border border-[var(--esi-error)] bg-[var(--esi-surface-elevated)] p-4"
          role="alert"
        >
          <p className="text-sm font-medium text-[var(--esi-text)]">
            Could not create vault
          </p>
          <p className="mt-1 text-sm text-[var(--esi-text-muted)]">{error}</p>
        </div>
      )}

      <div className="mt-10 flex flex-wrap items-center justify-end gap-3 border-t border-[var(--esi-border)] pt-8">
        <Link
          href="/projects"
          className="rounded-lg px-4 py-2 text-sm font-medium text-[var(--esi-text-muted)] hover:bg-[var(--esi-surface-elevated)] hover:text-[var(--esi-text)]"
        >
          Cancel
        </Link>
        <Button
          variant="primary"
          disabled={submitting || descOver || !title.trim()}
          onClick={submit}
          className="min-w-[160px]"
        >
          {submitting ? "Creating…" : "Create vault"}
        </Button>
      </div>
    </div>
  );
}
