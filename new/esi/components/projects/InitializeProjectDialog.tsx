"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

const DESCRIPTION_MAX = 350;

interface InitializeProjectDialogProps {
  open: boolean;
  projectLimitLabel?: string;
  /** Shown next to the project name field (e.g. "Your account" or username). */
  ownerLabel?: string;
  onClose: () => void;
  onCreate: (input: {
    title: string;
    description?: string;
    visibility: "private" | "unlisted" | "public";
  }) => void | Promise<void>;
}

function suggestName(): string {
  const words = ["creative", "design", "project", "work", "studio", "draft", "final"];
  const a = words[Math.abs(Math.floor(Math.sin(Date.now() % 1000) * words.length)) % words.length];
  const b = words[Math.abs(Math.floor(Math.cos((Date.now() % 1000) * 0.7) * words.length)) % words.length];
  return `${a}-${b}`;
}

export function InitializeProjectDialog({
  open,
  projectLimitLabel = "Free plan",
  ownerLabel = "Your account",
  onClose,
  onCreate,
}: InitializeProjectDialogProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [visibility, setVisibility] = useState<"private" | "unlisted" | "public">(
    "private"
  );
  const [touched, setTouched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [existingProject, setExistingProject] = useState<{ id: string; title: string } | null>(null);
  const [suggestion] = useState(() => suggestName());

  const titleError = useMemo(() => {
    if (!touched) return undefined;
    if (!title.trim()) return "Project name is required.";
    if (title.trim().length < 2) return "Name is too short.";
    return undefined;
  }, [title, touched]);

  const isSetupError = useMemo(
    () => error?.toLowerCase().includes("database not set up") ?? false,
    [error]
  );

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Create a new project"
    >
      <div className="w-full max-w-xl rounded-2xl border border-[var(--esi-border)] bg-[var(--esi-surface)] shadow-2xl">
        {/* Header: title + intro */}
        <div className="border-b border-[var(--esi-border)] p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold text-[var(--esi-text)]">
                Create a new project
              </h2>
              <p className="mt-1 text-sm text-[var(--esi-text-muted)]">
                Projects contain your states (drafts and commits) and the files you link to each state. Have work elsewhere? You’ll add it as states in this project.
              </p>
              <p className="mt-2 text-xs text-[var(--esi-text-muted)]">
                Required fields are marked with an asterisk (*).
              </p>
            </div>
            <Button variant="ghost" onClick={onClose} aria-label="Close">
              Close
            </Button>
          </div>
        </div>

        <div className="max-h-[70vh] overflow-y-auto p-6">
          {/* General */}
          <section className="mb-6">
            <h3 className="text-sm font-medium text-[var(--esi-text)]">General</h3>
            <div className="mt-3 space-y-4">
              <div>
                <label className="mb-1 block text-sm text-[var(--esi-text-muted)]">
                  Owner <span className="text-[var(--esi-error)]">*</span>
                </label>
                <div className="flex items-center gap-1 rounded-lg border border-[var(--esi-border)] bg-[var(--esi-surface-elevated)] px-3 py-2 text-sm text-[var(--esi-text-muted)]">
                  <span>{ownerLabel}</span>
                  <span className="text-[var(--esi-text)]">/</span>
                </div>
              </div>
              <div>
                <Input
                  label="Project name *"
                  placeholder="e.g. brand-identity-2025"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  onBlur={() => setTouched(true)}
                  error={titleError}
                />
                <p className="mt-1 text-xs text-[var(--esi-text-muted)]">
                  Good project names are short and memorable. How about{" "}
                  <button
                    type="button"
                    onClick={() => setTitle(suggestion)}
                    className="text-[var(--esi-accent)] hover:underline"
                  >
                    {suggestion}
                  </button>
                  ?
                </p>
              </div>
              <div>
                <label className="mb-1 block text-sm text-[var(--esi-text-muted)]">
                  Description
                </label>
                <textarea
                  className="w-full rounded-lg border border-[var(--esi-border)] bg-[var(--esi-surface)] px-3 py-2 text-sm text-[var(--esi-text)] placeholder:text-[var(--esi-text-muted)] focus:border-[var(--esi-accent)] focus:outline-none focus:ring-1 focus:ring-[var(--esi-accent)]"
                  placeholder="What are you building? (optional)"
                  value={description}
                  onChange={(e) => setDescription(e.target.value.slice(0, DESCRIPTION_MAX))}
                  rows={3}
                />
                <p className="mt-1 text-xs text-[var(--esi-text-muted)]">
                  {description.length}/{DESCRIPTION_MAX} characters
                </p>
              </div>
            </div>
          </section>

          {/* Configuration */}
          <section>
            <h3 className="text-sm font-medium text-[var(--esi-text)]">Configuration</h3>
            <div className="mt-3 space-y-4">
              <div>
                <label className="mb-2 block text-sm text-[var(--esi-text-muted)]">
                  Choose visibility <span className="text-[var(--esi-error)]">*</span>
                </label>
                <p className="mb-2 text-xs text-[var(--esi-text-muted)]">
                  Choose who can see and contribute to this project.
                </p>
                <div className="flex flex-wrap gap-2">
                  {(["private", "unlisted", "public"] as const).map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setVisibility(v)}
                      className={`rounded-lg border px-3 py-2 text-sm font-medium transition ${
                        visibility === v
                          ? "border-[var(--esi-accent)] bg-[var(--esi-surface-elevated)] text-[var(--esi-text)]"
                          : "border-[var(--esi-border)] text-[var(--esi-text-muted)] hover:bg-[var(--esi-surface-elevated)] hover:text-[var(--esi-text)]"
                      }`}
                      aria-pressed={visibility === v}
                    >
                      {v.charAt(0).toUpperCase() + v.slice(1)}
                    </button>
                  ))}
                </div>
              </div>
              <p className="text-xs text-[var(--esi-text-muted)]">
                {projectLimitLabel}: up to 5 projects. You can upgrade later for more.
              </p>
            </div>
          </section>

          {/* Error / What’s happening */}
          {error && (
            <div
              className={`mt-6 rounded-xl border p-4 ${
                isSetupError
                  ? "border-[var(--esi-warning)] bg-[var(--esi-surface-elevated)]"
                  : "border-[var(--esi-error)] bg-[var(--esi-surface-elevated)]"
              }`}
              role="alert"
            >
              <p className="text-sm font-medium text-[var(--esi-text)]">
                {isSetupError ? "What’s happening" : "Something went wrong"}
              </p>
              <p className={`mt-1 text-sm ${isSetupError ? "text-[var(--esi-text-muted)]" : "text-[var(--esi-error)]"}`}>
                {error}
              </p>
              {isSetupError && (
                <ol className="mt-3 list-inside list-decimal space-y-1 text-xs text-[var(--esi-text-muted)]">
                  <li>In Supabase, open <strong>SQL Editor</strong> (left sidebar).</li>
                  <li>Open <code className="rounded bg-[var(--esi-bg)] px-1">supabase/migrations/20260304000000_create_projects.sql</code> in your repo and copy its contents.</li>
                  <li>Paste into the SQL Editor and click <strong>Run</strong>.</li>
                  <li>Refresh this page and try again.</li>
                </ol>
              )}
              <div className="mt-3 flex flex-wrap gap-2">
                {existingProject ? (
                  <a
                    href={`/projects/${existingProject.id}`}
                    className="text-sm font-medium text-[var(--esi-accent)] hover:underline"
                  >
                    Open your project &quot;{existingProject.title || "Untitled"}&quot; →
                  </a>
                ) : (
                  <a
                    href="/projects"
                    className="text-sm font-medium text-[var(--esi-accent)] hover:underline"
                  >
                    Open Projects page →
                  </a>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer: primary action */}
        <div className="flex items-center justify-end gap-3 border-t border-[var(--esi-border)] p-6">
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button
            variant="primary"
            disabled={loading}
            onClick={async () => {
              setTouched(true);
              setError(null);
              setExistingProject(null);
              if (title.trim().length < 2) return;
              setLoading(true);
              try {
                await onCreate({ title, description, visibility });
                setTitle("");
                setDescription("");
                setVisibility("private");
                setTouched(false);
                onClose();
              } catch (e: unknown) {
                const err = e as { message?: string; existing?: { id: string; title: string }[] };
                setError(err?.message ?? "Something went wrong.");
                if (err?.existing?.[0]) setExistingProject({ id: err.existing[0].id, title: err.existing[0].title });
              } finally {
                setLoading(false);
              }
            }}
            className="bg-[var(--esi-success)] text-white hover:opacity-90"
          >
            {loading ? "Creating…" : "Create project"}
          </Button>
        </div>
      </div>
    </div>
  );
}
