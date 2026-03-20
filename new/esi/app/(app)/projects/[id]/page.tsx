"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useRouter, useParams } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { ProjectMemoryPanel } from "@/components/projects/ProjectMemoryPanel";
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
  const [linkCopied, setLinkCopied] = useState(false);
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
        setError("Project not found");
      }
    } catch {
      setError("Failed to load project");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    setOrigin(typeof window !== "undefined" ? window.location.origin : "");
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("created") === "1") {
      setJustCreated(true);
      params.delete("created");
      const q = params.toString();
      window.history.replaceState({}, "", `${window.location.pathname}${q ? `?${q}` : ""}`);
    }
  }, []);

  const copyProjectLink = useCallback(() => {
    if (!id || !origin) return;
    const url = `${origin}/projects/${id}`;
    void navigator.clipboard.writeText(url).then(() => {
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 2000);
    });
  }, [id, origin]);

  useEffect(() => {
    void loadProject();
  }, [loadProject]);

  async function handleDelete() {
    if (!id || !confirm("Delete this project? You can create a new one afterward.")) return;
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
      setError("Failed to delete project");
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
        <p className="text-[var(--esi-error)]">{error ?? "Project not found"}</p>
        <Link href="/projects" className="mt-4 inline-block text-sm text-[var(--esi-accent)] hover:underline">
          ← Back to projects
        </Link>
      </div>
    );
  }

  const projectUrl = id && origin ? `${origin}/projects/${id}` : "";

  return (
    <div className="esi-project-overview">
      {justCreated && (
        <div
          className="mb-6 rounded-xl border border-[var(--esi-success)]/40 bg-[var(--esi-success)]/10 px-4 py-3"
          role="status"
        >
          <p className="text-sm font-medium text-[var(--esi-text)]">
            Project created
          </p>
          <p className="mt-1 text-sm text-[var(--esi-text-muted)]">
            This page is home for your design history—like a new empty repo on GitHub.
            Next you&apos;ll add files here from the browser.
          </p>
        </div>
      )}

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-[var(--esi-text)]">{project.title}</h1>
          {project.description && (
            <p className="mt-1 text-sm text-[var(--esi-text-muted)]">{project.description}</p>
          )}
          <p className="mt-2 text-xs text-[var(--esi-text-muted)]">
            Created {new Date(project.created_at).toLocaleDateString()} · {project.state_count}{" "}
            {project.state_count === 1 ? "state" : "states"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            onClick={handleDelete}
            disabled={deleting}
          >
            {deleting ? "Deleting…" : "Delete project"}
          </Button>
        </div>
      </div>

      <div className="mt-6 rounded-xl border border-[var(--esi-border)] bg-[var(--esi-surface-elevated)] p-4">
        <p className="text-sm font-medium text-[var(--esi-text)]">
          Connect your work (like linking a repo on GitHub)
        </p>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-[var(--esi-text-muted)]">
          <li>
            <strong className="text-[var(--esi-text)]">Bookmark this project</strong> — it
            lives at this URL only for you until you share it.
          </li>
          <li>
            <strong className="text-[var(--esi-text)]">Copy link</strong> — same idea as a
            GitHub repo URL.
            <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
              {projectUrl ? (
                <code className="block max-w-full flex-1 break-all rounded bg-[var(--esi-bg)] px-2 py-1.5 text-xs text-[var(--esi-text-muted)]">
                  {projectUrl}
                </code>
              ) : null}
              <Button
                type="button"
                variant="secondary"
                className="shrink-0 self-start text-xs sm:text-sm"
                onClick={copyProjectLink}
                disabled={!projectUrl}
              >
                {linkCopied ? "Copied" : "Copy project link"}
              </Button>
            </div>
          </li>
          <li>
            <strong className="text-[var(--esi-text)]">Add files</strong> — On GitHub you{" "}
            <code className="rounded bg-[var(--esi-bg)] px-1 text-xs">git push</code>. Here,
            your first upload will create a <strong>state</strong> on this project (Illustrator,
            InDesign, Rhino, etc.). The button above is next to build.
          </li>
        </ol>
        <p className="mt-4 text-xs text-[var(--esi-text-muted)]">
          Details: <code className="text-[0.7rem]">docs/esi-mvp-connect-work-after-create.md</code>
        </p>
      </div>

      <ProjectMemoryPanel projectId={project.id} onProjectChanged={() => void loadProject()} />
    </div>
  );
}
