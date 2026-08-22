"use client";

import { useState } from "react";

type ClonePackage = {
  title?: string;
  clone_dir?: string;
  web_project?: string;
  desktop?: string;
  tips?: string[];
};

/** Member cold-start: folder name + Desk paths (not a second vault; Fork is for that). */
export function ClonePackageButton({ projectId }: { projectId: string }) {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function onClone() {
    setBusy(true);
    setError(null);
    setNote(null);
    try {
      const res = await fetch(`/api/projects/${encodeURIComponent(projectId)}/clone-package`, {
        credentials: "include",
        cache: "no-store",
      });
      const json = (await res.json().catch(() => ({}))) as ClonePackage & { error?: string };
      if (!res.ok) {
        setError(json.error || "Could not load clone package.");
        return;
      }
      const dir = json.clone_dir || "vault-folder";
      const tip = Array.isArray(json.tips) && json.tips[0] ? json.tips[0] : "Open Desk and bind this folder.";
      setNote(`Clone package ready · folder ${dir}. ${tip}`);
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(dir).catch(() => undefined);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="esi-vault-clone-pkg">
      <button
        type="button"
        className="esi-vault-desk__btn"
        disabled={busy}
        onClick={() => void onClone()}
        title="Get Desk folder name and join paths for this vault (members only)"
      >
        {busy ? "Loading…" : "Clone package"}
      </button>
      {note ? (
        <p className="esi-vault-desk__hint" role="status">
          {note}
        </p>
      ) : null}
      {error ? <p className="esi-vault-hub__warn">{error}</p> : null}
    </div>
  );
}
