"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { CommitComposerShell } from "@/components/projects/CommitComposerShell";
import { TimeMachineEngineDial } from "@/components/studio/TimeMachineEngineDial";
import { TimeMachineAskButton } from "@/components/ooo/TimeMachineAskButton";
import { DatabaseSetupNotice } from "@/components/projects/DatabaseSetupNotice";
import { formatBytes, formatRelativeTime } from "@/lib/utils/format";
import { sha256Hex } from "@/lib/utils/hash";
import {
  isDatabaseSetupErrorMessage,
  isSoftChronicleSchemaLagError,
} from "@/lib/utils/db-setup";
import { getInlinePreviewFile, getStateTitle } from "@/lib/utils/state-display";
import type {
  StateLaneKey,
  StateLineageType,
  StateWithFile,
} from "@/types/state";
import type { OooEngineProfile } from "@/lib/ooo/engine-profiles";

const LANE_OPTIONS: { value: StateLaneKey; label: string }[] = [
  { value: "model", label: "Model / 3D" },
  { value: "drawings", label: "Drawings / 2D" },
  { value: "presentation", label: "Presentation" },
  { value: "other", label: "Other" },
];

const LINEAGE_OPTIONS: { value: StateLineageType; label: string }[] = [
  { value: "continues", label: "Continues" },
  { value: "derived_from", label: "Derived from" },
  { value: "forks_from", label: "Forks from" },
  { value: "restores", label: "Restores" },
];

function getLineageLabel(lineageType: StateLineageType | null | undefined): string {
  switch (lineageType) {
    case "derived_from":
      return "Derived from";
    case "forks_from":
      return "Forks from";
    case "restores":
      return "Restores";
    case "continues":
    default:
      return "Continues from";
  }
}

interface ProjectMemoryPanelProps {
  projectId: string;
  onProjectChanged?: () => void;
}

interface FolderPickedFile {
  id: string;
  path: string;
  file: File;
}

function getRelativeFilePath(file: File): string {
  const maybeRelative = (file as File & { webkitRelativePath?: string }).webkitRelativePath;
  return maybeRelative && maybeRelative.trim() ? maybeRelative : file.name;
}

function isPreviewCandidate(file: File): boolean {
  return file.type.startsWith("image/") || file.type === "application/pdf";
}

function isSameFile(a: File | null, b: File): boolean {
  return Boolean(
    a &&
      a.name === b.name &&
      a.size === b.size &&
      a.type === b.type &&
      a.lastModified === b.lastModified
  );
}

export function ProjectMemoryPanel({
  projectId,
  onProjectChanged,
}: ProjectMemoryPanelProps) {
  const [states, setStates] = useState<StateWithFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [commitMessage, setCommitMessage] = useState("");
  const [laneKey, setLaneKey] = useState<StateLaneKey>("other");
  const [parentStateId, setParentStateId] = useState("");
  const [lineageType, setLineageType] = useState<StateLineageType>("continues");
  const [primaryFile, setPrimaryFile] = useState<File | null>(null);
  const [previewFile, setPreviewFile] = useState<File | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [folderFiles, setFolderFiles] = useState<FolderPickedFile[]>([]);
  const [folderName, setFolderName] = useState("");
  const [folderError, setFolderError] = useState<string | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const primaryInputRef = useRef<HTMLInputElement | null>(null);
  const previewInputRef = useRef<HTMLInputElement | null>(null);
  /** Visual parity with desktop composer (not sent with state API yet). */
  const [echoTier, setEchoTier] = useState<
    "moment" | "echo" | "trace" | "snapshot" | "arc"
  >("echo");
  const [engineProfile, setEngineProfile] = useState<OooEngineProfile | null>(null);

  const loadStates = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/projects/${projectId}/states`, {
        cache: "no-store",
        credentials: "include",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const raw = String((data as { error?: string }).error ?? "Failed to load Chronicle");
        // Optional columns / event tables may lag prod; empty vault should feel ready, not broken.
        if (isSoftChronicleSchemaLagError(raw)) {
          setError(null);
          setStates([]);
          return;
        }
        setError(raw);
        setStates([]);
        return;
      }
      setError(null);
      setStates(data as StateWithFile[]);
    } catch {
      setError("Failed to load Chronicle");
      setStates([]);
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    void loadStates();
  }, [loadStates]);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") void loadStates();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, [loadStates]);

  const compareStates = useMemo(
    () => states.filter((s) => compareIds.includes(s.id)).slice(0, 2),
    [states, compareIds]
  );
  const stateById = useMemo(
    () => new Map(states.map((state) => [state.id, state])),
    [states]
  );
  const currentState = useMemo(
    () => states.find((state) => state.current) ?? null,
    [states]
  );

  useEffect(() => {
    setParentStateId((prev) => {
      if (prev && stateById.has(prev)) return prev;
      return currentState?.id ?? "";
    });
  }, [currentState?.id, stateById]);

  useEffect(() => {
    const input = folderInputRef.current;
    if (!input) return;
    input.setAttribute("webkitdirectory", "");
    input.setAttribute("directory", "");
  }, []);

  const visibleFolderFiles = useMemo(() => folderFiles.slice(0, 8), [folderFiles]);

  async function submitCommit() {
    setError(null);
    if (!primaryFile) {
      setError("Choose a primary file to record this state.");
      return;
    }
    if (!commitMessage.trim()) {
      setError("Add a short commit message.");
      return;
    }

    setSubmitting(true);
    try {
      const [primaryHash, previewHash] = await Promise.all([
        sha256Hex(primaryFile),
        previewFile ? sha256Hex(previewFile) : Promise.resolve(""),
      ]);
      const form = new FormData();
      form.append("commit_message", commitMessage.trim());
      form.append("lane_key", laneKey);
      if (parentStateId) {
        form.append("parent_state_id", parentStateId);
        form.append("lineage_type", lineageType);
      }
      form.append("primary_file", primaryFile);
      form.append("primary_sha256", primaryHash);
      if (previewFile) {
        form.append("preview_file", previewFile);
        form.append("preview_sha256", previewHash);
      }
      form.append("ooo_version", echoTier);
      if (engineProfile?.id) {
        form.append("engine_profile_id", engineProfile.id);
      }
      const res = await fetch(`/api/projects/${projectId}/states`, {
        method: "POST",
        credentials: "include",
        body: form,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError((data as { error?: string }).error ?? "Could not create commit");
        return;
      }
      setCommitMessage("");
      setPrimaryFile(null);
      setPreviewFile(null);
      setCompareIds([]);
      await loadStates();
      onProjectChanged?.();
    } catch {
      setError("Upload failed. Try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function markCurrent(stateId: string) {
    setError(null);
    try {
      const res = await fetch(`/api/states/${stateId}/restore`, {
        method: "POST",
        credentials: "include",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError((data as { error?: string }).error ?? "Could not mark state current");
        return;
      }
      await loadStates();
      onProjectChanged?.();
    } catch {
      setError("Could not mark state current");
    }
  }

  function openDownload(stateId: string) {
    if (typeof window === "undefined") return;
    window.open(`/api/states/${stateId}/download`, "_blank", "noopener,noreferrer");
  }

  function openPreviewDownload(stateId: string) {
    if (typeof window === "undefined") return;
    window.open(
      `/api/states/${stateId}/download?role=preview`,
      "_blank",
      "noopener,noreferrer"
    );
  }

  function toggleCompare(stateId: string) {
    setCompareIds((prev) => {
      if (prev.includes(stateId)) return prev.filter((id) => id !== stateId);
      if (prev.length >= 2) return [prev[1], stateId];
      return [...prev, stateId];
    });
  }

  function openFolderPicker() {
    setFolderError(null);
    folderInputRef.current?.click();
  }

  function handleFolderPicked(event: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    if (files.length === 0) {
      setFolderError("No files were found in that folder.");
      return;
    }

    const pickedFiles = files
      .map((file, index) => ({
        id: `${getRelativeFilePath(file)}-${index}`,
        path: getRelativeFilePath(file),
        file,
      }))
      .sort((a, b) => a.path.localeCompare(b.path));

    setFolderFiles(pickedFiles);
    setFolderName(pickedFiles[0]?.path.split("/")[0] ?? "Selected folder");
    setFolderError(null);

    const defaultPrimary = files.find((file) => !isPreviewCandidate(file)) ?? files[0] ?? null;
    const defaultPreview = files.find((file) => isPreviewCandidate(file)) ?? null;

    if (defaultPrimary) {
      setPrimaryFile((prev) => prev ?? defaultPrimary);
    }
    if (defaultPreview) {
      setPreviewFile((prev) => prev ?? defaultPreview);
    }

    event.target.value = "";
  }

  function clearFolderSelection() {
    setFolderFiles([]);
    setFolderName("");
    setFolderError(null);
  }

  const composerFilesCount = useMemo(() => {
    if (folderFiles.length > 0) return folderFiles.length;
    let n = 0;
    if (primaryFile) n += 1;
    if (previewFile) n += 1;
    return n;
  }, [folderFiles.length, primaryFile, previewFile]);

  const contextThumbUrl = useMemo(() => {
    const pick =
      previewFile && previewFile.type.startsWith("image/")
        ? previewFile
        : primaryFile && primaryFile.type.startsWith("image/")
          ? primaryFile
          : null;
    if (!pick) return null;
    return URL.createObjectURL(pick);
  }, [previewFile, primaryFile]);

  useEffect(() => {
    return () => {
      if (contextThumbUrl) URL.revokeObjectURL(contextThumbUrl);
    };
  }, [contextThumbUrl]);

  function handleComposerUndoAll() {
    setCommitMessage("");
    setPrimaryFile(null);
    setPreviewFile(null);
    clearFolderSelection();
  }

  function handleComposerKeepAll() {
    /* Draft stays parity with desktop “Keep All”. */
  }

  function handleComposerReview() {
    document
      .getElementById("add-to-chronicle")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <div className="mt-8 space-y-6">
      <section
        id="add-to-chronicle"
        className="scroll-mt-24 rounded-2xl border border-[var(--esi-border)] bg-[var(--esi-surface)] p-5"
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-[var(--esi-text)]">
              Add to Chronicle
            </h2>
            <p className="mt-1 text-sm text-[var(--esi-text-muted)]">
              Prefer Seal from Desktop or Echo so tip CAD and process land here. Web seed is a
              browser fallback when you are not on CAD yet.
            </p>
          </div>
          <div className="rounded-lg border border-[var(--esi-border)] bg-[var(--esi-surface-elevated)] px-3 py-2 text-xs text-[var(--esi-text-muted)]">
            Secondary to GOS
          </div>
        </div>

        <input
          ref={folderInputRef}
          type="file"
          multiple
          className="hidden"
          onChange={handleFolderPicked}
        />

        <details className="mt-5 rounded-xl border border-[var(--esi-border)] bg-[var(--esi-surface-elevated)] p-4">
          <summary className="cursor-pointer text-sm font-medium text-[var(--esi-text)]">
            Browser folder picker (beta shortcut)
          </summary>
          <div className="mt-4 flex flex-wrap items-start justify-between gap-3">
            <p className="text-sm text-[var(--esi-text-muted)]">
              Pick files from a local folder to assemble one web commit. Not a substitute for
              Desktop Seal or GOS CLI.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="secondary" onClick={openFolderPicker}>
                Pick folder
              </Button>
              {folderFiles.length > 0 && (
                <Button type="button" variant="secondary" onClick={clearFolderSelection}>
                  Clear folder
                </Button>
              )}
            </div>
          </div>

          {folderError && (
            <div className="mt-4 rounded-xl border border-[var(--esi-error)] bg-[var(--esi-surface)] px-4 py-3 text-sm text-[var(--esi-text)]">
              {folderError}
            </div>
          )}

          {folderFiles.length > 0 && (
            <div className="mt-4">
              <p className="text-xs text-[var(--esi-text-muted)]">
                {folderName || "Selected folder"} · {folderFiles.length}{" "}
                {folderFiles.length === 1 ? "file" : "files"} found. The first matching
                source file and preview were prefilled for you.
              </p>
              <div className="mt-3 space-y-2">
                {visibleFolderFiles.map((item) => {
                  const primarySelected = isSameFile(primaryFile, item.file);
                  const previewSelected = isSameFile(previewFile, item.file);
                  return (
                    <div
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--esi-border)] bg-[var(--esi-surface)] px-3 py-2"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm text-[var(--esi-text)]">{item.path}</p>
                        <p className="mt-0.5 text-xs text-[var(--esi-text-muted)]">
                          {formatBytes(item.file.size)}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          variant={primarySelected ? "primary" : "secondary"}
                          className="text-xs"
                          onClick={() => setPrimaryFile(item.file)}
                        >
                          {primarySelected ? "Primary selected" : "Use as primary"}
                        </Button>
                        {isPreviewCandidate(item.file) && (
                          <Button
                            type="button"
                            variant={previewSelected ? "primary" : "secondary"}
                            className="text-xs"
                            onClick={() => setPreviewFile(item.file)}
                          >
                            {previewSelected ? "Preview selected" : "Use as preview"}
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
              {folderFiles.length > visibleFolderFiles.length && (
                <p className="mt-2 text-xs text-[var(--esi-text-muted)]">
                  Showing the first {visibleFolderFiles.length} files here. You can reopen
                  the folder or pick files manually below if the file you want is not in
                  this preview list.
                </p>
              )}
            </div>
          )}
        </details>

        <input
          ref={primaryInputRef}
          type="file"
          className="hidden"
          accept=".3dm,.ai,.psd,.indd,.pdf,.png,.jpg,.jpeg"
          onChange={(e) => setPrimaryFile(e.target.files?.[0] ?? null)}
        />
        <input
          ref={previewInputRef}
          type="file"
          className="hidden"
          accept=".png,.jpg,.jpeg,.pdf"
          onChange={(e) => setPreviewFile(e.target.files?.[0] ?? null)}
        />

        <div className="mt-5">
          <CommitComposerShell
            fileCountLabel={`> ${composerFilesCount} Files`}
            onUndoAll={handleComposerUndoAll}
            onKeepAll={handleComposerKeepAll}
            onReview={handleComposerReview}
            echoControl={
              <div className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.08] bg-[var(--esi-surface-elevated)] px-2 py-1">
                <span className="text-xs font-semibold text-[var(--esi-text)]">Echo</span>
                <div className="relative inline-flex items-center">
                  <select
                    className="appearance-none rounded border border-white/[0.06] bg-[var(--esi-bg)] py-0.5 pl-1.5 pr-6 text-[11px] font-medium text-[var(--esi-text)] hover:bg-white/[0.06] focus:outline-none focus:ring-1 focus:ring-[var(--esi-accent)]"
                    aria-label="Echo bundle tier"
                    value={echoTier}
                    onChange={(e) =>
                      setEchoTier(e.target.value as typeof echoTier)
                    }
                  >
                    <option value="moment">Moment</option>
                    <option value="echo">Echo</option>
                    <option value="trace">Trace</option>
                    <option value="snapshot">Snapshot</option>
                    <option value="arc">Arc</option>
                  </select>
                  <span
                    className="pointer-events-none absolute right-1 top-1/2 -translate-y-1/2 text-[10px] text-[var(--esi-text-muted)]"
                    aria-hidden="true"
                  >
                    ▾
                  </span>
                </div>
              </div>
            }
            contextThumb={
              contextThumbUrl ? (
                <img
                  src={contextThumbUrl}
                  alt=""
                  className="h-full w-full object-cover"
                />
              ) : undefined
            }
            footerLeft={
              <>
                <div className="inline-flex items-center gap-1 rounded-full border border-white/[0.1] bg-white/[0.04] py-1 pl-2 pr-1 text-[11px] font-medium text-[var(--esi-text)]">
                  <span className="text-[var(--esi-text-muted)]" aria-hidden="true">
                    ∞
                  </span>
                  <span className="text-[var(--esi-text)]">Agent</span>
                  <select
                    className="max-w-[120px] cursor-pointer border-0 bg-transparent py-0.5 text-[11px] font-medium text-[var(--esi-text)] focus:outline-none focus:ring-0"
                    value={laneKey}
                    onChange={(e) => setLaneKey(e.target.value as StateLaneKey)}
                    aria-label="Lane"
                  >
                    {LANE_OPTIONS.map((lane) => (
                      <option key={lane.value} value={lane.value}>
                        {lane.label}
                      </option>
                    ))}
                  </select>
                  <span className="text-[9px] text-[var(--esi-text-muted)]" aria-hidden="true">
                    ⌄
                  </span>
                </div>
                <div className="inline-flex items-center gap-1 rounded-full border border-white/[0.1] bg-white/[0.04] py-1 pl-2 pr-1 text-[11px]">
                  <span className="text-[var(--esi-text-muted)]">Auto</span>
                  <select
                    className="max-w-[88px] cursor-pointer border-0 bg-transparent py-0.5 text-[11px] font-medium text-[var(--esi-text)] focus:outline-none focus:ring-0"
                    value={echoTier}
                    onChange={(e) =>
                      setEchoTier(e.target.value as typeof echoTier)
                    }
                    aria-label="Auto tier"
                  >
                    <option value="moment">Moment</option>
                    <option value="echo">Echo</option>
                    <option value="trace">Trace</option>
                    <option value="snapshot">Snapshot</option>
                    <option value="arc">Arc</option>
                  </select>
                  <span className="text-[9px] text-[var(--esi-text-muted)]" aria-hidden="true">
                    ⌄
                  </span>
                </div>
              </>
            }
            footerRight={
              <>
                <button
                  type="button"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-white/[0.08] text-[var(--esi-text-muted)] hover:bg-white/[0.06] hover:text-[var(--esi-text)]"
                  title="Refresh Chronicle"
                  onClick={() => void loadStates()}
                  disabled={loading}
                >
                  <span className="text-xs" aria-hidden="true">
                    ↻
                  </span>
                </button>
                <button
                  type="button"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-white/[0.08] text-[var(--esi-text-muted)] hover:bg-white/[0.06] hover:text-[var(--esi-text)]"
                  title="Primary source file"
                  onClick={() => primaryInputRef.current?.click()}
                >
                  <span className="text-xs" aria-hidden="true">
                    ⧉
                  </span>
                </button>
                <button
                  type="button"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-white/[0.08] text-[var(--esi-text-muted)] hover:bg-white/[0.06] hover:text-[var(--esi-text)]"
                  title="Preview image"
                  onClick={() => previewInputRef.current?.click()}
                >
                  <span className="text-xs" aria-hidden="true">
                    🖼
                  </span>
                </button>
                <button
                  type="button"
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--esi-text)] text-[var(--esi-bg)] hover:opacity-90 disabled:opacity-50"
                  title={submitting ? "Saving…" : "Create commit"}
                  disabled={submitting}
                  onClick={() => void submitCommit()}
                >
                  <span className="text-sm leading-none" aria-hidden="true">
                    ↑
                  </span>
                </button>
              </>
            }
            usageHint="Commit size and storage follow your plan. Primary file is required before send."
          >
            <textarea
              className="min-h-[120px] w-full resize-y rounded-lg border border-white/[0.06] bg-[#121212] px-3 py-3 pb-12 text-sm leading-relaxed text-[var(--esi-text)] placeholder:text-[var(--esi-text-muted)] focus:border-[var(--esi-accent)] focus:outline-none focus:ring-1 focus:ring-[var(--esi-accent)]"
              rows={4}
              placeholder="Plan, @ for context, / for commands"
              value={commitMessage}
              onChange={(e) => setCommitMessage(e.target.value)}
            />
            {(primaryFile || previewFile) && (
              <p className="mt-2 text-[11px] text-[var(--esi-text-muted)]">
                {primaryFile && (
                  <span>
                    Primary:{" "}
                    <span className="text-[var(--esi-text)]">
                      {primaryFile.name} · {formatBytes(primaryFile.size)}
                    </span>
                  </span>
                )}
                {primaryFile && previewFile ? " · " : null}
                {previewFile && (
                  <span>
                    Preview:{" "}
                    <span className="text-[var(--esi-text)]">
                      {previewFile.name} · {formatBytes(previewFile.size)}
                    </span>
                  </span>
                )}
              </p>
            )}
          </CommitComposerShell>
        </div>

        <details className="mt-5 rounded-xl border border-[var(--esi-border)] bg-[var(--esi-surface-elevated)] p-4">
          <summary className="cursor-pointer text-sm font-medium text-[var(--esi-text)]">
            Lineage &amp; source state
          </summary>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm text-[var(--esi-text-muted)]">
                Source state
              </label>
              <select
                className="w-full rounded-lg border border-[var(--esi-border)] bg-[var(--esi-surface)] px-3 py-2 text-sm text-[var(--esi-text)] focus:border-[var(--esi-accent)] focus:outline-none"
                value={parentStateId}
                onChange={(e) => setParentStateId(e.target.value)}
              >
                <option value="">No source state</option>
                {states.map((state) => (
                  <option key={state.id} value={state.id}>
                    {state.current ? "Current - " : ""}
                    {getStateTitle(state)}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-xs text-[var(--esi-text-muted)]">
                New commits continue from the current state by default when one exists.
              </p>
            </div>
            <div>
              <label className="mb-1 block text-sm text-[var(--esi-text-muted)]">
                Relationship
              </label>
              <select
                className="w-full rounded-lg border border-[var(--esi-border)] bg-[var(--esi-surface)] px-3 py-2 text-sm text-[var(--esi-text)] focus:border-[var(--esi-accent)] focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
                value={lineageType}
                onChange={(e) => setLineageType(e.target.value as StateLineageType)}
                disabled={!parentStateId}
              >
                {LINEAGE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-xs text-[var(--esi-text-muted)]">
                Use <span className="text-[var(--esi-text)]">Derived from</span> when a 2D
                or presentation state comes from another source state.
              </p>
            </div>
          </div>
        </details>

        {error && (
          <div className="mt-4">
            {isDatabaseSetupErrorMessage(error) ? (
              <DatabaseSetupNotice />
            ) : (
              <div className="rounded-xl border border-[var(--esi-error)] bg-[var(--esi-surface-elevated)] px-4 py-3 text-sm text-[var(--esi-text)]">
                {error}
              </div>
            )}
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-[var(--esi-text-muted)]">
            Tip: the ↑ button in the composer saves your state. Lineage options are in the
            section above.
          </p>
          <Button
            type="button"
            variant="secondary"
            onClick={() => void submitCommit()}
            disabled={submitting}
          >
            {submitting
              ? "Saving state…"
              : states.length === 0
                ? "Add first commit (button)"
                : "Create commit (button)"}
          </Button>
        </div>
      </section>

      {compareStates.length === 2 && (
        <section className="rounded-2xl border border-[var(--esi-border)] bg-[var(--esi-surface)] p-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-[var(--esi-text)]">Compare states</h2>
              <p className="mt-1 text-sm text-[var(--esi-text-muted)]">
                Compare two recorded moments side by side.
              </p>
            </div>
            <Button variant="secondary" onClick={() => setCompareIds([])}>
              Clear compare
            </Button>
          </div>
          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            {compareStates.map((state) => {
              const preview = getInlinePreviewFile(state);
              return (
                <div
                  key={state.id}
                  className="rounded-xl border border-[var(--esi-border)] bg-[var(--esi-surface-elevated)] p-4"
                >
                  <p className="text-sm font-medium text-[var(--esi-text)]">
                    {state.commit_message || "Untitled state"}
                  </p>
                  <p className="mt-1 text-xs text-[var(--esi-text-muted)]">
                    {new Date(state.created_at).toLocaleString()} · {state.original_filename}
                  </p>
                  {preview?.signed_url ? (
                    preview.mime_type.startsWith("image/") ? (
                      <img
                        src={preview.signed_url}
                        alt={`Preview for ${state.commit_message || state.original_filename}`}
                        className="mt-3 max-h-56 w-full rounded-lg border border-[var(--esi-border)] object-contain"
                      />
                    ) : preview.mime_type === "application/pdf" ? (
                      <iframe
                        src={preview.signed_url}
                        title={`Preview for ${state.commit_message || state.original_filename}`}
                        className="mt-3 h-72 w-full rounded-lg border border-[var(--esi-border)] bg-white"
                      />
                    ) : (
                      <div className="mt-3 rounded-lg border border-dashed border-[var(--esi-border)] px-3 py-6 text-center text-xs text-[var(--esi-text-muted)]">
                        Preview attached. Download it to inspect.
                      </div>
                    )
                  ) : (
                    <div className="mt-3 rounded-lg border border-dashed border-[var(--esi-border)] px-3 py-6 text-center text-xs text-[var(--esi-text-muted)]">
                      No browser preview available.
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      <section
        id="states"
        className="rounded-2xl border border-[var(--esi-border)] bg-[var(--esi-surface)] p-5 scroll-mt-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-[var(--esi-text)]">States</h2>
            <p className="mt-1 text-sm text-[var(--esi-text-muted)]">
              Commit list for compare and download. Scrub process lives in Chronicle above.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <TimeMachineEngineDial
              projectId={projectId}
              variant="inline"
              onChange={(profile) => {
                setEngineProfile(profile);
                const tier =
                  profile.bundle_code === "OOO-MOMENT"
                    ? "moment"
                    : profile.id.includes("merge-classic")
                      ? "arc"
                      : "echo";
                setEchoTier(tier);
              }}
            />
            <TimeMachineAskButton projectId={projectId} />
          </div>
          {compareIds.length > 0 && (
            <p className="text-xs text-[var(--esi-text-muted)]">
              {compareIds.length} / 2 selected for compare
            </p>
          )}
        </div>

        {loading ? (
          <div className="mt-4 text-sm text-[var(--esi-text-muted)]">Loading Chronicle…</div>
        ) : states.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-[var(--esi-border)] bg-[var(--esi-surface-elevated)] p-5">
            <p className="text-sm font-medium text-[var(--esi-text)]">No Chronicle activity yet</p>
            <p className="mt-1 text-sm text-[var(--esi-text-muted)]">
              Bind a working folder in Desktop, save your sheet in CAD, then Seal when you
              want an immutable moment here. Web seed below is optional.
            </p>
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            {states.map((state) => {
              const preview = getInlinePreviewFile(state);
              const previewArtifact = state.files?.find((f) => f.artifact_role === "preview");
              const compareSelected = compareIds.includes(state.id);
              const parentState = state.parent_state_id
                ? stateById.get(state.parent_state_id) ?? null
                : null;
              return (
                <article
                  key={state.id}
                  id={`state-${state.id}`}
                  className="rounded-xl border border-[var(--esi-border)] bg-[var(--esi-surface-elevated)] p-4 scroll-mt-6"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        {state.current && (
                          <span className="rounded-full bg-[var(--esi-success)]/15 px-2 py-0.5 text-xs font-medium text-[var(--esi-success)]">
                            Current
                          </span>
                        )}
                        {state.lane_key && (
                          <span className="rounded-full border border-[var(--esi-border)] px-2 py-0.5 text-xs text-[var(--esi-text-muted)]">
                            {state.lane_key}
                          </span>
                        )}
                        <span className="text-xs text-[var(--esi-text-muted)]">
                          {formatRelativeTime(state.created_at)}
                        </span>
                      </div>
                      <p className="mt-2 text-sm font-medium text-[var(--esi-text)]">
                        {state.commit_message || "Untitled state"}
                      </p>
                      <p className="mt-1 text-xs text-[var(--esi-text-muted)]">
                        {state.original_filename} · {formatBytes(state.file_size_bytes ?? 0)} ·{" "}
                        {state.source}
                      </p>
                      {state.parent_state_id && (
                        <p className="mt-1 text-xs text-[var(--esi-text-muted)]">
                          {getLineageLabel(state.lineage_type)}{" "}
                          <span className="text-[var(--esi-text)]">
                            {parentState ? getStateTitle(parentState) : "another state"}
                          </span>
                        </p>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        variant={compareSelected ? "primary" : "secondary"}
                        className="text-xs"
                        onClick={() => toggleCompare(state.id)}
                      >
                        {compareSelected ? "Selected" : "Compare"}
                      </Button>
                      <Button
                        variant="secondary"
                        className="text-xs"
                        onClick={() => openDownload(state.id)}
                      >
                        Download
                      </Button>
                      {previewArtifact && (
                        <Button
                          variant="secondary"
                          className="text-xs"
                          onClick={() => openPreviewDownload(state.id)}
                        >
                          Download preview
                        </Button>
                      )}
                      <Button
                        variant="secondary"
                        className="text-xs"
                        onClick={() => void markCurrent(state.id)}
                        disabled={state.current}
                      >
                        Mark current
                      </Button>
                    </div>
                  </div>

                  {preview?.signed_url &&
                    (preview.mime_type.startsWith("image/") ? (
                      <img
                        src={preview.signed_url}
                        alt={`Preview for ${state.commit_message || state.original_filename}`}
                        className="mt-3 max-h-60 w-full rounded-lg border border-[var(--esi-border)] object-contain"
                      />
                    ) : preview.mime_type === "application/pdf" ? (
                      <iframe
                        src={preview.signed_url}
                        title={`Preview for ${state.commit_message || state.original_filename}`}
                        className="mt-3 h-72 w-full rounded-lg border border-[var(--esi-border)] bg-white"
                      />
                    ) : null)}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
