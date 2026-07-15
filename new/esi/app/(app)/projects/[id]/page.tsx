"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useRouter, useParams } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { ProjectMemoryPanel } from "@/components/projects/ProjectMemoryPanel";
import { VaultConnectBanner } from "@/components/projects/VaultConnectBanner";
import { VaultQuickSetup } from "@/components/projects/VaultQuickSetup";
import { VaultLinkStrip } from "@/components/projects/VaultLinkStrip";
import { VaultAccessControls } from "@/components/projects/VaultAccessControls";
import { ForkCreditLine } from "@/components/projects/ForkCreditLine";
import type { ProjectWithMeta } from "@/types/project";

export default function ProjectPage() {
  const params = useParams();
  const router = useRouter();
  const id = params?.id as string | undefined;
  const [project, setProject] = useState<ProjectWithMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [justCreated, setJustCreated] = useState(false);
  const [origin, setOrigin] = useState("");

  const loadProject = useCallback(async () => {
    if (!id) return;
    try {
      const res = await fetch(`/api/projects/${id}`, { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as ProjectWithMeta;
        setProject(data);
        setError(null);
      } else {
        setError("Vault not found");
      }
    } catch {
      setError("Failed to load vault");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    setOrigin(typeof window !== "undefined" ? window.location.origin : "");
  }, []);

  const [showAdvancedSetup, setShowAdvancedSetup] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("created") === "1") {
      setJustCreated(true);
      params.delete("created");
      const q = params.toString();
      window.history.replaceState({}, "", `${window.location.pathname}${q ? `?${q}` : ""}`);
    }
    setShowAdvancedSetup(params.get("setup") === "1" || window.location.hash === "#connect");
  }, []);

  useEffect(() => {
    void loadProject();
  }, [loadProject]);

  /** Count visits to public/unlisted vault pages (owner session counts once per tab session). */
  useEffect(() => {
    if (!project || !id) return;
    if (project.visibility !== "public" && project.visibility !== "unlisted") return;
    const k = `esi_public_view_${id}`;
    if (typeof sessionStorage !== "undefined" && sessionStorage.getItem(k)) return;
    void fetch(`/api/public/projects/${id}/view`, { method: "POST" }).then(() => {
      try {
        sessionStorage.setItem(k, "1");
      } catch {
        /* quota / private mode */
      }
    });
  }, [project, id]);

  async function handleDelete() {
    if (!id || !confirm("Delete this vault? You can create a new one afterward.")) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/projects/${id}`, { method: "DELETE" });
      if (res.ok) {
        router.push("/projects");
        return;
      }
      const data = await res.json();
      setError(data.error ?? "Failed to delete");
    } catch {
      setError("Failed to delete vault");
    } finally {
      setDeleting(false);
    }
  }

  if (loading) {
    return (
      <div className="esi-project-overview">
        <p className="text-[var(--esi-text-muted)]">Loading…</p>
      </div>
    );
  }

  if (error || !project) {
    return (
      <div className="esi-project-overview">
        <p className="text-[var(--esi-error)]">{error ?? "Vault not found"}</p>
        <Link href="/projects" className="mt-4 inline-block text-sm text-[var(--esi-accent)] hover:underline">
          ← Back to vaults
        </Link>
      </div>
    );
  }

  const projectUrl = id && origin ? `${origin}/projects/${id}` : "";
  const isEmptyVault = project.state_count === 0;
  const showFullSetup = isEmptyVault && (justCreated || showAdvancedSetup);
  const ownerLabel = project.owner_slug || "you";

  return (
    <div className="esi-project-overview">
      {justCreated && (
        <div
          className="mb-6 rounded-xl border border-[var(--esi-border)] bg-[var(--esi-surface-elevated)] px-4 py-3"
          role="status"
        >
          <p className="text-sm font-medium text-[var(--esi-text)]">Vault created</p>
          <p className="mt-1 text-sm text-[var(--esi-text-muted)]">
            Run <strong className="text-[var(--esi-text)]">OooConnect</strong> in Rhino on your saved
            file it binds the folder and syncs History. Use web upload only if this work never had
            OOO History.
          </p>
        </div>
      )}

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-[var(--esi-text)]">{project.title}</h1>
          {project.description && (
            <p className="mt-1 text-sm text-[var(--esi-text-muted)]">{project.description}</p>
          )}
          {(project.fork_parent_id || project.fork_credit) && (
            <div className="mt-2">
              <ForkCreditLine
                credit={project.fork_credit}
                forkParentId={project.fork_parent_id}
                licenseKey={project.license}
              />
            </div>
          )}
          <p className="mt-2 text-xs text-[var(--esi-text-muted)]">
            Created {new Date(project.created_at).toLocaleDateString()}
            {isEmptyVault ? (
              <> · Waiting for first History sync</>
            ) : (
              <>
                {" "}
                · {project.state_count} {project.state_count === 1 ? "state" : "states"}
              </>
            )}
          </p>
          <div className="mt-3">
            <VaultAccessControls project={project} onUpdated={setProject} />
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            onClick={handleDelete}
            disabled={deleting}
          >
            {deleting ? "Deleting…" : "Delete vault"}
          </Button>
        </div>
      </div>

      {isEmptyVault ? (
        <div className="mt-6">
          {showFullSetup && projectUrl ? (
            <VaultQuickSetup
              vaultTitle={project.title}
              vaultId={project.id}
              webOrigin={origin}
              vaultUrl={projectUrl}
              ownerLabel={ownerLabel}
              slug={project.slug}
            />
          ) : (
            <VaultConnectBanner vaultTitle={project.title} vaultId={project.id} />
          )}
        </div>
      ) : projectUrl ? (
        <VaultLinkStrip vaultUrl={projectUrl} vaultId={project.id} />
      ) : null}

      <ProjectMemoryPanel projectId={project.id} onProjectChanged={() => void loadProject()} />
    </div>
  );
}
