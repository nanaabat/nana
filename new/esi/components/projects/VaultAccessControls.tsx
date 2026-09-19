"use client";

import { useEffect, useMemo, useState } from "react";
import type { Visibility, ProjectWithMeta } from "@/types/project";
import { ForkIcon } from "@/components/icons/ForkZipIcons";
import { ForkVaultModal } from "@/components/projects/ForkVaultModal";
import { II1_FORK_LABEL } from "@/lib/ii1/fork-copy";
import {
  fetchDecodedPinnedProjectIds,
  softDefaultPinIds,
  toggleVaultProfilePin,
  vaultIsPinEligible,
} from "@/lib/morpho/profile-pins-client";

type VaultAccessControlsProps = {
  project: ProjectWithMeta;
  onUpdated: (project: ProjectWithMeta) => void;
};

const OPTIONS: { value: Visibility; label: string; hint: string }[] = [
  { value: "private", label: "Private", hint: "You and invited members" },
  { value: "unlisted", label: "Unlisted", hint: "Anyone with the link" },
  { value: "public", label: "Public", hint: "Discoverable on portfolios" },
];

/** Visibility + profile pin + fork for a vault. */
export function VaultAccessControls({ project, onUpdated }: VaultAccessControlsProps) {
  const [visibility, setVisibility] = useState<Visibility>(project.visibility);
  const [saving, setSaving] = useState(false);
  const [pinBusy, setPinBusy] = useState(false);
  const [pinIds, setPinIds] = useState<string[] | null>(null);
  const [softSeedIds, setSoftSeedIds] = useState<string[]>([]);
  const [pinsLoaded, setPinsLoaded] = useState(false);
  const [forkOpen, setForkOpen] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const liveProject = useMemo(
    () => ({ ...project, visibility }),
    [project, visibility],
  );
  const eligible = vaultIsPinEligible(liveProject);
  const pinned =
    pinIds == null ? softSeedIds.includes(project.id) : pinIds.includes(project.id);

  useEffect(() => {
    setVisibility(project.visibility);
  }, [project.visibility]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const [decoded, projectsRes] = await Promise.all([
          fetchDecodedPinnedProjectIds(),
          fetch("/api/projects", { credentials: "include", cache: "no-store" }),
        ]);
        if (cancelled) return;
        setPinIds(decoded);
        if (projectsRes.ok) {
          const list = (await projectsRes.json()) as ProjectWithMeta[];
          setSoftSeedIds(softDefaultPinIds(list));
        } else {
          setSoftSeedIds(softDefaultPinIds([liveProject]));
        }
        setPinsLoaded(true);
      } catch {
        if (!cancelled) {
          setSoftSeedIds(softDefaultPinIds([liveProject]));
          setPinsLoaded(true);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load once on mount
  }, [project.id]);

  async function saveVisibility(next: Visibility) {
    if (saving || next === visibility) return;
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
      const nextVis = data.project?.visibility ?? data.visibility;
      if (nextVis !== next) throw new Error("Visibility was not saved");
      setVisibility(nextVis);
      onUpdated({ ...project, visibility: nextVis });
      setMessage("Visibility updated");
    } catch {
      setError("Could not update visibility");
    } finally {
      setSaving(false);
    }
  }

  async function togglePin() {
    if (pinBusy || !pinsLoaded) return;
    if (!eligible && !pinned) {
      setError(null);
      setMessage("Make public to pin on profile");
      return;
    }
    setPinBusy(true);
    setError(null);
    setMessage(null);
    try {
      const result = await toggleVaultProfilePin({
        projectId: project.id,
        pin: !pinned,
        eligibleSeedIds: softSeedIds.length ? softSeedIds : softDefaultPinIds([liveProject]),
        current: pinIds,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setPinIds(result.pinIds);
      setMessage(pinned ? "Unpinned from profile" : "Pinned on profile");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save pins");
    } finally {
      setPinBusy(false);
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
          className={`esi-vault-access__pin${pinned ? " is-on" : ""}`}
          disabled={pinBusy || !pinsLoaded || (!eligible && !pinned)}
          title={
            !eligible && !pinned
              ? "Make public to pin on profile"
              : pinned
                ? "Unpin from profile"
                : "Pin on profile"
          }
          onClick={() => void togglePin()}
        >
          {pinBusy ? "Saving…" : pinned ? "Pinned · Unpin" : "Pin on profile"}
        </button>
        <button
          type="button"
          className="esi-vault-access__fork"
          title="Create your own copy of this vault with OOO History"
          onClick={() => setForkOpen(true)}
        >
          <ForkIcon size={14} />
          <span>{II1_FORK_LABEL}</span>
        </button>
      </div>
      {message ? <p role="status" className="esi-vault-access__msg">{message}</p> : null}
      {error ? <p role="alert" className="esi-vault-access__err">{error}</p> : null}
      <ForkVaultModal
        open={forkOpen}
        onClose={() => setForkOpen(false)}
        parentProjectId={project.id}
        parentTitle={project.title}
      />
    </div>
  );
}
