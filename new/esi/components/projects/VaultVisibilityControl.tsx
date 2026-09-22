"use client";

import { useEffect, useState } from "react";
import type { Visibility, ProjectWithMeta } from "@/types/project";

const OPTIONS: { value: Visibility; label: string; hint: string }[] = [
  { value: "private", label: "Private", hint: "You and invited members" },
  { value: "unlisted", label: "Unlisted", hint: "Anyone with the link" },
  { value: "public", label: "Public", hint: "Discoverable on portfolios" },
];

type Props = {
  projectId: string;
  visibility: Visibility;
  onUpdated: (next: Visibility) => void;
  compact?: boolean;
};

/** Owner visibility: Private / Unlisted / Public. PATCHes immediately. */
export function VaultVisibilityControl({
  projectId,
  visibility,
  onUpdated,
  compact = true,
}: Props) {
  const [value, setValue] = useState<Visibility>(visibility);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setValue(visibility);
  }, [visibility]);

  async function save(next: Visibility) {
    if (saving || next === value) return;
    const prev = value;
    setValue(next);
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/projects/${projectId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ visibility: next }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setValue(prev);
        setError(data.error ?? "Could not update visibility");
        return;
      }
      const data = (await res.json()) as {
        project?: Pick<ProjectWithMeta, "visibility">;
        visibility?: Visibility;
      };
      const saved = data.project?.visibility ?? data.visibility ?? next;
      if (saved !== next) {
        setValue(prev);
        setError("Visibility was not saved");
        return;
      }
      setValue(saved);
      onUpdated(saved);
    } catch {
      setValue(prev);
      setError("Could not update visibility");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className={`esi-vault-vis${compact ? " esi-vault-vis--compact" : ""}${saving ? " is-saving" : ""}`}
    >
      <div className="esi-vault-vis__seg" role="radiogroup" aria-label="Vault visibility" aria-busy={saving}>
        {OPTIONS.map((opt) => (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={value === opt.value}
            className={`esi-vault-vis__opt${value === opt.value ? " is-active" : ""}`}
            title={opt.hint}
            disabled={saving}
            onClick={() => void save(opt.value)}
          >
            {opt.label}
          </button>
        ))}
      </div>
      {error ? (
        <p role="alert" className="esi-vault-vis__err">
          {error}
        </p>
      ) : null}
    </div>
  );
}
