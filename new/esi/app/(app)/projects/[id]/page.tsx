"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useRouter, useParams } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { ProjectMemoryPanel } from "@/components/projects/ProjectMemoryPanel";
import { VaultChronicleMachine } from "@/components/projects/VaultChronicleMachine";
import { VaultConnectBanner } from "@/components/projects/VaultConnectBanner";
import { VaultQuickSetup } from "@/components/projects/VaultQuickSetup";
import { VaultLinkStrip } from "@/components/projects/VaultLinkStrip";
import { VaultAccessControls } from "@/components/projects/VaultAccessControls";
import { VaultCollaboratorsPanel } from "@/components/projects/VaultCollaboratorsPanel";
import { ForkCreditLine } from "@/components/projects/ForkCreditLine";
import { VaultMembershipIcon } from "@/components/projects/VaultMembershipIcon";
import type { ProjectWithMeta } from "@/types/project";
import type { PlanSlug } from "@/types/user";

export default function ProjectPage() {
  const params = useParams();
  const router = useRouter();
  const id = params?.id as string | undefined;
  const [project, setProject] = useState<ProjectWithMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [justCreated, setJustCreated] = useState(false);
  const [justForked, setJustForked] = useState(false);
  const [forkTipStateId, setForkTipStateId] = useState<string | null>(null);
  const [origin, setOrigin] = useState("");
  const [plan, setPlan] = useState<PlanSlug | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [chronicleFrameCount, setChronicleFrameCount] = useState<number | null>(null);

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
    const search = new URLSearchParams(window.location.search);
    let landedForked = false;
    if (search.get("created") === "1") {
      setJustCreated(true);
      search.delete("created");
    }
    if (search.get("forked") === "1") {
      landedForked = true;
      setJustForked(true);
      const tip = search.get("tip")?.trim();
      if (tip) setForkTipStateId(tip);
      search.delete("forked");
      search.delete("tip");
    }
    const q = search.toString();
    const hash = landedForked ? "#chronicle" : window.location.hash || "";
    window.history.replaceState({}, "", `${window.location.pathname}${q ? `?${q}` : ""}${hash}`);
    setShowAdvancedSetup(search.get("setup") === "1" || hash === "#connect");
  }, []);

  useEffect(() => {
    void loadProject();
  }, [loadProject]);

  useEffect(() => {
    if (!justForked) return;
    const t = window.setTimeout(() => {
      document.getElementById("chronicle")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 120);
    return () => window.clearTimeout(t);
  }, [justForked]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch("/api/me", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as { plan?: string; id?: string };
        const raw = String(data.plan || "").trim().toLowerCase();
        const key = raw === "pro-plus" || raw === "pro+" ? "pro_plus" : raw;
        const allowed: PlanSlug[] = ["free", "plus", "pro", "pro_plus", "beta", "staff"];
        if (!cancelled && (allowed as string[]).includes(key)) {
          setPlan(key as PlanSlug);
        }
        if (!cancelled && data.id) setCurrentUserId(String(data.id));
      } catch {
        /* ignore */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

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
  const isFork = Boolean(project.fork_parent_id || project.fork_credit);
  const hasChronicleFrames = (chronicleFrameCount ?? 0) > 0;
  const showFullSetup = isEmptyVault && !isFork && (justCreated || showAdvancedSetup);
  const ownerLabel = project.owner_slug || "you";
  const isOwner = (project.membership_role || "owner") === "owner";
  const isShared = Boolean(project.membership_role && project.membership_role !== "owner");

  return (
    <div className="esi-project-overview">
      {justCreated && (
        <div
          className="mb-6 rounded-xl border border-[var(--esi-border)] bg-[var(--esi-surface-elevated)] px-4 py-3"
          role="status"
        >
          <p className="text-sm font-medium text-[var(--esi-text)]">Vault created</p>
          <p className="mt-1 text-sm text-[var(--esi-text-muted)]">
            Next: open this vault in Desktop and Bind your working folder. Save in CAD as usual;
            Seal when you want a Chronicle moment. Download Desktop if you do not have it yet.
          </p>
        </div>
      )}

      {justForked && (
        <div
          className="mb-6 rounded-xl border border-[var(--esi-border)] bg-[var(--esi-surface-elevated)] px-4 py-3"
          role="status"
        >
          <p className="text-sm font-medium text-[var(--esi-text)]">Fork ready</p>
          <p className="mt-1 text-sm text-[var(--esi-text-muted)]">
            {hasChronicleFrames
              ? "Copied Chronicle is below. Scrub process, download tip CAD, or Open in CAD when Echo/Desk can open the sheet. New Seals land on this fork, not the parent."
              : "Lineage credit is on this vault. Parent had no Chronicle moments to copy, or tip was empty. Add a web seed below, or Seal from Desktop/Echo on this fork."}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {forkTipStateId ? (
              <a
                href={`/api/states/${forkTipStateId}/download`}
                className="inline-flex items-center rounded-lg bg-[var(--esi-accent)] px-3 py-1.5 text-sm font-medium text-[var(--esi-on-accent)]"
              >
                Download tip CAD
              </a>
            ) : null}
            <Link
              href={`/studio?vault=${encodeURIComponent(project.id)}`}
              className="inline-flex items-center rounded-lg border border-[var(--esi-border-subtle)] px-3 py-1.5 text-sm text-[var(--esi-text)]"
            >
              Open in Studio
            </Link>
            <Link
              href="/download"
              className="inline-flex items-center rounded-lg border border-[var(--esi-border-subtle)] px-3 py-1.5 text-sm text-[var(--esi-text)]"
            >
              Open in Desktop
            </Link>
            <a
              href="#add-to-chronicle"
              className="inline-flex items-center rounded-lg border border-[var(--esi-border-subtle)] px-3 py-1.5 text-sm text-[var(--esi-text)]"
            >
              Add to Chronicle
            </a>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <VaultMembershipIcon shared={isShared} size={18} />
            <h1 className="text-xl font-semibold text-[var(--esi-text)]">{project.title}</h1>
          </div>
          {project.description && (
            <p className="mt-1 text-sm text-[var(--esi-text-muted)]">{project.description}</p>
          )}
          {isFork && (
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
            {hasChronicleFrames ? (
              <>
                {" "}
                · {chronicleFrameCount}{" "}
                {chronicleFrameCount === 1 ? "Chronicle moment" : "Chronicle moments"}
              </>
            ) : isEmptyVault ? (
              <> · Ready for first Seal</>
            ) : (
              <>
                {" "}
                · {project.state_count} {project.state_count === 1 ? "state" : "states"}
              </>
            )}
            {isShared ? (
              <>
                {" "}
                · {project.membership_role}
                {ownerLabel ? ` · @${ownerLabel}` : ""}
              </>
            ) : null}
          </p>
          {isOwner ? (
            <div className="mt-3">
              <VaultAccessControls project={project} onUpdated={setProject} />
            </div>
          ) : null}
          {id ? (
            <div className="mt-4">
              <VaultCollaboratorsPanel
                projectId={id}
                plan={plan}
                currentUserId={currentUserId}
              />
            </div>
          ) : null}
        </div>
        {isOwner ? (
          <div className="flex items-center gap-2">
            <Button variant="secondary" onClick={handleDelete} disabled={deleting}>
              {deleting ? "Deleting…" : "Delete vault"}
            </Button>
          </div>
        ) : null}
      </div>

      {showFullSetup && projectUrl ? (
        <div className="mt-6">
          <VaultQuickSetup
            vaultTitle={project.title}
            vaultId={project.id}
            webOrigin={origin}
            vaultUrl={projectUrl}
            ownerLabel={ownerLabel}
            slug={project.slug}
          />
        </div>
      ) : null}

      {id ? (
        <div id="chronicle">
          <VaultChronicleMachine
            projectId={id}
            projectTitle={project.title}
            forkParentId={project.fork_parent_id}
            focusStateId={forkTipStateId}
            isFork={isFork}
            onFrameCountChange={setChronicleFrameCount}
          />
        </div>
      ) : null}

      {isEmptyVault && !showFullSetup ? (
        <div className="mt-6">
          <VaultConnectBanner vaultTitle={project.title} vaultId={project.id} />
        </div>
      ) : projectUrl && !isEmptyVault ? (
        <div className="mt-6">
          <VaultLinkStrip vaultUrl={projectUrl} vaultId={project.id} />
        </div>
      ) : null}

      <ProjectMemoryPanel projectId={project.id} onProjectChanged={() => void loadProject()} />
    </div>
  );
}
