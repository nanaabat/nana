"use client";

import { useState } from "react";
import type { Visibility, ProjectWithMeta } from "@/types/project";
import { ForkIcon } from "@/components/icons/ForkZipIcons";
import { ForkVaultModal } from "@/components/projects/ForkVaultModal";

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
  const [forkOpen, setForkOpen] = useState(false);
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
      const data = (await res.json()) as {
        project?: Pick<ProjectWithMeta, "id" | "title" | "visibility" | "updated_at">;
        visibility?: Visibility;
      };
      const nextVis = (data.project?.visibility ?? data.visibility ?? next) as Visibility;
      setVisibility(nextVis);
      onUpdated({ ...project, visibility: nextVis });
      setMessage("Visibility updated");
    } catch {
      setError("Could not update visibility");
    } finally {
      setSaving(false);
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
          title="Create your own copy of this vault with OOO History"
          onClick={() => setForkOpen(true)}
        >
          <ForkIcon size={14} />
          <span>Fork vault</span>
        </button>
      </div>
      {message ? <p className="esi-vault-access__msg">{message}</p> : null}
      {error ? <p className="esi-vault-access__err">{error}</p> : null}
      <ForkVaultModal
        open={forkOpen}
        onClose={() => setForkOpen(false)}
        parentProjectId={project.id}
        parentTitle={project.title}
      />
    </div>
  );
}
