"use client";

import { useState } from "react";
import type { Visibility, ProjectWithMeta } from "@/types/project";

type VaultAccessControlsProps = {
  project: ProjectWithMeta;
  onUpdated: (project: ProjectWithMeta) => void;
};

const OPTIONS: { value: Visibility; label: string; hint: string }[] = [
  { value: "private", label: "Private", hint: "Only you" },
  { value: "unlisted", label: "Unlisted", hint: "Anyone with the link" },
  { value: "public", label: "Public", hint: "Discoverable on portfolios" },
];

/** Visibility + fork for a vault (repository-style access without saying so). */
export function VaultAccessControls({ project, onUpdated }: VaultAccessControlsProps) {
  const [visibility, setVisibility] = useState<Visibility>(project.visibility);
  const [saving, setSaving] = useState(false);
  const [forking, setForking] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function saveVisibility(next: Visibility) {
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch(`/api/projects/${project.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ visibility: next }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setError(data.error ?? "Could not update visibility");
        return;
      }
      const data = (await res.json()) as ProjectWithMeta;
      setVisibility(data.visibility);
      onUpdated(data);
      setMessage("Visibility updated");
    } catch {
      setError("Could not update visibility");
    } finally {
      setSaving(false);
    }
  }

  async function forkVault() {
    setForking(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch(`/api/projects/${project.id}/fork`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        project?: { id: string };
      };
      if (!res.ok || !data.project?.id) {
        setError(data.error ?? "Could not fork vault");
        return;
      }
      window.location.href = `/projects/${data.project.id}?forked=1`;
    } catch {
      setError("Could not fork vault");
    } finally {
      setForking(false);
    }
  }

  return (
    <div className="esi-vault-access">
      <div className="esi-vault-access__row">
        <label className="esi-vault-access__label" htmlFor="esi-vault-visibility">
          Visibility
        </label>
        <select
          id="esi-vault-visibility"
          className="esi-vault-access__select"
          value={visibility}
          disabled={saving}
          title="Who can see this vault"
          onChange={(e) => void saveVisibility(e.target.value as Visibility)}
        >
          {OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label} · {opt.hint}
            </option>
          ))}
        </select>
        <button
          type="button"
          className="esi-vault-access__fork"
          disabled={forking}
          title="Create your own copy of this vault"
          onClick={() => void forkVault()}
        >
          {forking ? "Forking…" : "Fork vault"}
        </button>
      </div>
      {message ? <p className="esi-vault-access__msg">{message}</p> : null}
      {error ? <p className="esi-vault-access__err">{error}</p> : null}
    </div>
  );
}
