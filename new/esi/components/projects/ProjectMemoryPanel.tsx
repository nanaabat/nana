"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { CommitComposerShell } from "@/components/projects/CommitComposerShell";
import { DatabaseSetupNotice } from "@/components/projects/DatabaseSetupNotice";
import { ComparePastPresentDiff } from "@/components/projects/ComparePastPresentDiff";
import { formatBytes, formatRelativeTime } from "@/lib/utils/format";
import { sha256Hex } from "@/lib/utils/hash";
import { isDatabaseSetupErrorMessage } from "@/lib/utils/db-setup";
import type {
  PreviewJobStatus,
  StateFile,
  StateLaneKey,
  StateLineageType,
  StateWithFile,
} from "@/types/state";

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

function getStateTitle(state: StateWithFile): string {
  return state.commit_message?.trim() || state.original_filename || "Untitled state";
}

function fileHasResolvableStorage(f: StateFile): boolean {
  return Boolean(
    String(f.resolved_storage_path || f.storage_path || "").trim() || String(f.cas_object_id || "").trim()
  );
}

function looksLikeRasterImage(f: StateFile): boolean {
  const m = String(f.mime_type || "").toLowerCase();
  if (m.startsWith("image/")) return true;
  const n = String(f.original_filename || "").toLowerCase();
  return /\.(png|jpe?g|webp|gif)$/i.test(n);
}

/** Same-origin URL for <img> / diff when signed_url is missing but storage exists. */
function fileWebDisplayUrl(state: StateWithFile, file: StateFile | null | undefined): string {
  if (!file) return "";
  if (file.signed_url) return file.signed_url;
  if (file.id && state.id && fileHasResolvableStorage(file)) {
    return `/api/states/${state.id}/files/${file.id}`;
  }
  return "";
}

function getInlinePreviewFile(state: StateWithFile): StateFile | null {
  const preview = state.files?.find(
    (file) => file.artifact_role === "preview" && (file.signed_url || fileHasResolvableStorage(file))
  );
  if (preview) return preview;
  const primary = state.files?.find(
    (file) =>
      file.artifact_role === "primary" &&
      file.signed_url &&
      (file.mime_type.startsWith("image/") || file.mime_type === "application/pdf")
  );
  return primary ?? null;
}

function getPreviewFiles(state: StateWithFile): StateFile[] {
  return (state.files || []).filter(
    (f) => f.artifact_role === "preview" && (Boolean(f.signed_url) || fileHasResolvableStorage(f))
  );
}

function isTurntableFile(file: StateFile): boolean {
  const n = String(file.original_filename || "").toLowerCase();
  const m = String(file.mime_type || "").toLowerCase();
  return n.includes("turntable") || m === "image/gif" || m.startsWith("video/");
}

function getTurntablePreview(state: StateWithFile): StateFile | null {
  return getPreviewFiles(state).find((f) => isTurntableFile(f)) ?? null;
}

const CANONICAL_VIEW_IDS = ["iso", "front", "side", "top"] as const;

function fileMatchesCanonicalView(filename: string, viewId: string): boolean {
  const n = filename.toLowerCase();
  const v = viewId.toLowerCase();
  if (n.includes(`preview-view-${v}`)) return true;
  if (n.includes(`view-${v}`)) return true;
  if (n.includes(`view_${v}`)) return true;
  if (v === "iso") {
    return /\bisometric\b/.test(n) || /(^|[^a-z0-9])iso([^a-z0-9]|$)/i.test(n);
  }
  return new RegExp(`(^|[^a-z0-9])${v}([^a-z0-9]|$)`, "i").test(n);
}

/** Raster previews: non-primary image attachments (signed URL or resolvable via /api/states/.../files/). */
function listRasterPreviewFiles(state: StateWithFile): StateFile[] {
  return (state.files || []).filter((f) => {
    if (f.artifact_role === "primary") return false;
    if (isTurntableFile(f)) return false;
    if (!looksLikeRasterImage(f)) return false;
    if (!f.signed_url && !fileHasResolvableStorage(f)) return false;
    return true;
  });
}

/** Per-angle tiles only (ISO / FRONT / SIDE / TOP); no generic fallback — use flat preview for those. */
function getViewSetFiles(state: StateWithFile): StateFile[] {
  const viewLike = listRasterPreviewFiles(state).filter((f) =>
    CANONICAL_VIEW_IDS.some((id) => fileMatchesCanonicalView(String(f.original_filename || ""), id))
  );
  const order = [...CANONICAL_VIEW_IDS];
  return [...viewLike].sort((a, b) => {
    const an = String(a.original_filename || "").toLowerCase();
    const bn = String(b.original_filename || "").toLowerCase();
    const ai = order.findIndex((k) => fileMatchesCanonicalView(an, k));
    const bi = order.findIndex((k) => fileMatchesCanonicalView(bn, k));
    const av = ai < 0 ? 99 : ai;
    const bv = bi < 0 ? 99 : bi;
    if (av !== bv) return av - bv;
    return an.localeCompare(bn);
  });
}

function findViewFile(files: StateFile[], viewId: string): StateFile | null {
  return (
    files.find((f) => fileMatchesCanonicalView(String(f.original_filename || ""), viewId)) ?? null
  );
}

function hasAlignedMultiViewData(before: StateWithFile, after: StateWithFile): boolean {
  const bv = getViewSetFiles(before);
  const av = getViewSetFiles(after);
  return CANONICAL_VIEW_IDS.some((id) => findViewFile(bv, id) || findViewFile(av, id));
}

function bestFlatPreviewFile(state: StateWithFile): StateFile | null {
  const inline = getInlinePreviewFile(state);
  if (inline && (inline.signed_url || fileHasResolvableStorage(inline))) return inline;
  const r = listRasterPreviewFiles(state);
  return r[0] ?? null;
}

function previewNativeMeta(state: StateWithFile): { viewMode: string | null; engine: string | null } {
  const m =
    state.preview_job?.manifest &&
    typeof state.preview_job.manifest === "object" &&
    state.preview_job.manifest.native_capture &&
    typeof state.preview_job.manifest.native_capture === "object"
      ? (state.preview_job.manifest.native_capture as Record<string, unknown>)
      : null;
  return {
    viewMode: typeof m?.view_mode === "string" ? m.view_mode : null,
    engine: typeof m?.render_engine === "string" ? m.render_engine : null,
  };
}

function matchStateForDesktopFileHint(
  states: StateWithFile[],
  hint: string
): StateWithFile | null {
  const normalized = hint.trim().replace(/\\/g, "/");
  if (!normalized) return null;
  const baseLower = (normalized.split("/").pop() || "").toLowerCase();
  const fullLower = normalized.toLowerCase();
  for (const s of states) {
    const of = (s.original_filename || "").toLowerCase();
    if (of && (of === baseLower || fullLower.endsWith("/" + of) || fullLower.endsWith(of))) {
      return s;
    }
    for (const f of s.files || []) {
      const sp = String(f.source_relative_path || "")
        .replace(/\\/g, "/")
        .toLowerCase();
      const fn = String(f.original_filename || "").toLowerCase();
      if (fn && fn === baseLower) return s;
      if (sp && (sp === fullLower || sp.endsWith("/" + baseLower))) return s;
    }
  }
  return null;
}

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

function previewStatusMeta(status: PreviewJobStatus | null | undefined): {
  label: string;
  className: string;
} {
  switch (status) {
    case "ready":
      return {
        label: "Preview ready",
        className: "bg-[var(--esi-success)]/15 text-[var(--esi-success)]",
      };
    case "processing":
      return {
        label: "Preview processing",
        className: "bg-[var(--esi-accent)]/15 text-[var(--esi-accent)]",
      };
    case "pending":
      return {
        label: "Preview pending",
        className: "bg-[var(--esi-border)] text-[var(--esi-text-muted)]",
      };
    case "degraded":
      return {
        label: "Preview degraded",
        className: "bg-amber-500/15 text-amber-400",
      };
    case "failed":
      return {
        label: "Preview failed",
        className: "bg-red-500/15 text-red-400",
      };
    default:
      return {
        label: "Preview unknown",
        className: "bg-[var(--esi-border)] text-[var(--esi-text-muted)]",
      };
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

interface CasDebugFileRow {
  id: string;
  original_filename: string;
  artifact_role: string;
  source_relative_path: string | null;
  hash_algo: string;
  sha256: string;
  canonical_hash: string | null;
  semantic_hash: string | null;
  cas_object_id: string | null;
  storage_path: string;
  resolved_storage_path: string;
  resolution_source: "cas_object" | "state_file";
}

interface CasDebugStatePayload {
  ok: boolean;
  state_id: string;
  total_files: number;
  cas_linked_files: number;
  files: CasDebugFileRow[];
}

interface AuditEventRow {
  id: string;
  event_type: string;
  actor_user_id: string | null;
  actor_type: string;
  parent_state_id: string | null;
  child_state_id: string | null;
  lane_key: string | null;
  ooo_version: string | null;
  tool_name: string | null;
  tool_version: string | null;
  client_surface: string | null;
  metadata: Record<string, unknown>;
  happened_at: string;
}

interface StateAuditPayload {
  ok: boolean;
  state_id: string;
  total: number;
  events: AuditEventRow[];
}

interface MergeConflictItem {
  path: string;
  role: "primary" | "preview" | "other";
  class: string;
  requires_human: boolean;
  recommended_choice: "left" | "right" | "base" | "auto";
}

interface MergeEnvelopeUi {
  base_state_id: string | null;
  left_state_id: string;
  right_state_id: string;
  risk: "low" | "medium" | "high";
  auto_mergeable: boolean;
  artifact_conflicts: MergeConflictItem[];
  recommended_action: string;
}

interface MergePlanUi {
  id: string;
  status: string;
  envelope: MergeEnvelopeUi;
}

interface StagingSetItemUi {
  id: string;
  relative_path: string;
  operation: "added" | "modified" | "deleted" | "renamed" | "moved";
  role_hint: "primary" | "preview" | "other";
  staged: boolean;
}

interface StagingSetUi {
  id: string;
  project_id: string;
  user_id: string;
  status: string;
  base_state_id: string | null;
  intent_note: string | null;
  items: StagingSetItemUi[];
}

interface StagingHistoryItemUi {
  id: string;
  status: "committed" | "discarded";
  intent_note: string | null;
  committed_state_id: string | null;
  created_at: string;
  updated_at: string;
  staged_items_count: number;
  total_items_count: number;
}

interface StagingSetDetailUi extends StagingSetUi {}

interface PendingCommitConflict {
  expectedParentStateId: string | null;
  actualParentStateId: string | null;
  currentStateId: string | null;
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
  const router = useRouter();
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
  const [casDebugByStateId, setCasDebugByStateId] = useState<
    Record<string, CasDebugStatePayload | null | undefined>
  >({});
  const [casDebugLoadingByStateId, setCasDebugLoadingByStateId] = useState<
    Record<string, boolean>
  >({});
  const [auditByStateId, setAuditByStateId] = useState<
    Record<string, StateAuditPayload | null | undefined>
  >({});
  const [auditLoadingByStateId, setAuditLoadingByStateId] = useState<
    Record<string, boolean>
  >({});
  const [pendingConflict, setPendingConflict] = useState<PendingCommitConflict | null>(null);
  const [mergePlan, setMergePlan] = useState<MergePlanUi | null>(null);
  const [mergeChoices, setMergeChoices] = useState<Record<string, "left" | "right" | "base">>({});
  const [mergeLoading, setMergeLoading] = useState(false);
  const [mergeResolving, setMergeResolving] = useState(false);
  const [stagingSet, setStagingSet] = useState<StagingSetUi | null>(null);
  const [stagingHistory, setStagingHistory] = useState<StagingHistoryItemUi[]>([]);
  const [stagingHistoryPickId, setStagingHistoryPickId] = useState("");
  const [stagingHistoryDetail, setStagingHistoryDetail] = useState<StagingSetDetailUi | null>(null);
  const [stagingHistoryDetailLoading, setStagingHistoryDetailLoading] = useState(false);
  const [stagingHistoryFilterText, setStagingHistoryFilterText] = useState("");
  const [stagingHistoryFilterMode, setStagingHistoryFilterMode] = useState<"all" | "staged" | "unstaged">("all");
  const [stagingSaving, setStagingSaving] = useState(false);
  const [stagingActionLoading, setStagingActionLoading] = useState(false);
  const [stagedPaths, setStagedPaths] = useState<Record<string, boolean>>({});
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const primaryInputRef = useRef<HTMLInputElement | null>(null);
  const previewInputRef = useRef<HTMLInputElement | null>(null);
  const folderSectionRef = useRef<HTMLDivElement | null>(null);
  const previewWorkerLastKickRef = useRef(0);
  const consumedDesktopChronicleRef = useRef(false);
  const pendingFileScrollRef = useRef<string | null>(null);
  const [chronicleFromDesktop, setChronicleFromDesktop] = useState(false);
  const [chronicleHighlightStateId, setChronicleHighlightStateId] = useState<string | null>(null);
  /** Visual parity with desktop composer (not sent with state API yet). */
  const [echoTier, setEchoTier] = useState<
    "moment" | "echo" | "trace" | "snapshot" | "chronicle"
  >("echo");

  const loadStates = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/projects/${projectId}/states`, {
        cache: "no-store",
        credentials: "include",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError((data as { error?: string }).error ?? "Failed to load Chronicle");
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

  const runPreviewWorker = useCallback(async () => {
    try {
      await fetch("/api/preview/worker/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ limit: 12 }),
      });
    } catch {
      /* non-blocking */
    }
  }, []);

  useEffect(() => {
    consumedDesktopChronicleRef.current = false;
    pendingFileScrollRef.current = null;
    setChronicleFromDesktop(false);
    setChronicleHighlightStateId(null);
  }, [projectId]);

  useEffect(() => {
    void loadStates();
  }, [loadStates]);

  useEffect(() => {
    void loadStagingSet();
  }, [projectId]);

  useEffect(() => {
    if (!states.length) return;
    const needsWork = states.some((s) => {
      const st = s.preview_job?.status;
      return st === "pending" || st === "processing";
    });
    if (!needsWork) return;
    const now = Date.now();
    if (now - previewWorkerLastKickRef.current < 15000) return;
    previewWorkerLastKickRef.current = now;
    void runPreviewWorker().then(() => void loadStates());
  }, [states, runPreviewWorker, loadStates]);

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

  useEffect(() => {
    if (typeof window === "undefined" || loading || consumedDesktopChronicleRef.current) return;
    const params = new URLSearchParams(window.location.search);
    const hasIntent = params.get("chronicle") === "1" || params.get("from") === "desktop";
    if (!hasIntent) return;
    consumedDesktopChronicleRef.current = true;
    pendingFileScrollRef.current = params.get("file");
    setChronicleFromDesktop(true);
    const next = new URLSearchParams(params);
    next.delete("chronicle");
    next.delete("from");
    next.delete("file");
    const q = next.toString();
    router.replace(`${window.location.pathname}${q ? `?${q}` : ""}`, { scroll: false });
    requestAnimationFrame(() => {
      document.getElementById("esi-chronicle")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }, [loading, router]);

  useEffect(() => {
    if (loading) return;
    const hint = pendingFileScrollRef.current;
    if (!hint) return;
    if (states.length === 0) {
      pendingFileScrollRef.current = null;
      return;
    }
    const match = matchStateForDesktopFileHint(states, hint);
    pendingFileScrollRef.current = null;
    if (!match) return;
    setChronicleHighlightStateId(match.id);
    requestAnimationFrame(() => {
      document.getElementById(`esi-state-${match.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  }, [loading, states]);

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
        form.append("expected_parent_state_id", parentStateId);
      }
      form.append("primary_file", primaryFile);
      form.append("primary_sha256", primaryHash);
      if (previewFile) {
        form.append("preview_file", previewFile);
        form.append("preview_sha256", previewHash);
      }

      function normProjectPath(p: string) {
        return p.replace(/\\/g, "/").replace(/^\/+/, "").toLowerCase();
      }
      const primaryRelKey = normProjectPath(getRelativeFilePath(primaryFile));
      const previewRelKey = previewFile ? normProjectPath(getRelativeFilePath(previewFile)) : "";

      let otherIdx = 0;
      if (stagingSet?.items?.length) {
        for (const it of stagingSet.items) {
          if (!it.staged) continue;
          const rel = String(it.relative_path || "").trim();
          if (!rel) continue;
          const kn = normProjectPath(rel);
          if (kn === primaryRelKey || (previewRelKey && kn === previewRelKey)) continue;
          const picked = folderFiles.find((f) => normProjectPath(f.path) === kn);
          if (!picked?.file) {
            setError(`Staged file is not in the selected folder: ${rel}`);
            setSubmitting(false);
            return;
          }
          const oh = await sha256Hex(picked.file);
          form.append(`other_${otherIdx}_file`, picked.file);
          form.append(`other_${otherIdx}_sha256`, oh);
          form.append(`other_${otherIdx}_relative_path`, rel.replace(/\\/g, "/"));
          otherIdx += 1;
        }
      }
      form.append("other_count", String(otherIdx));

      const commitUrl = stagingSet?.id
        ? `/api/projects/${projectId}/staging/${stagingSet.id}/commit`
        : `/api/projects/${projectId}/states`;
      const res = await fetch(commitUrl, {
        method: "POST",
        credentials: "include",
        body: form,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status === 409) {
          const conflict = (data as { conflict?: Record<string, unknown> }).conflict || {};
          const actual = String(conflict.actual_parent_state_id || "");
          const expected = String(conflict.expected_parent_state_id || "");
          const current = String(conflict.current_state_id || "");
          if (actual) setParentStateId(actual);
          setPendingConflict({
            expectedParentStateId: expected || null,
            actualParentStateId: actual || null,
            currentStateId: current || null,
          });
          setError(
            (data as { error?: string }).error ??
              "Base changed before commit. Chronicle moved; review latest state and retry."
          );
          return;
        }
        setError((data as { error?: string }).error ?? "Could not create commit");
        return;
      }
      setCommitMessage("");
      setPrimaryFile(null);
      setPreviewFile(null);
      setCompareIds([]);
      setPendingConflict(null);
      await loadStates();
      await loadStagingSet();
      onProjectChanged?.();
    } catch {
      setError("Upload failed. Try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function loadStagingSet() {
    try {
      const res = await fetch(`/api/projects/${projectId}/staging`, {
        method: "GET",
        credentials: "include",
        cache: "no-store",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return;
      const set = (data as { staging_set?: StagingSetUi | null }).staging_set || null;
      const history = (data as { staging_history?: StagingHistoryItemUi[] }).staging_history || [];
      setStagingSet(set);
      setStagingHistory(history);
      setStagingHistoryDetail(null);
      setStagingHistoryFilterText("");
      setStagingHistoryFilterMode("all");
      setStagingHistoryPickId((prev) => {
        if (prev && history.some((h) => h.id === prev)) return prev;
        return history[0]?.id || "";
      });
      if (set?.items?.length) {
        const next: Record<string, boolean> = {};
        for (const it of set.items) {
          next[String(it.relative_path || "").toLowerCase()] = Boolean(it.staged);
        }
        setStagedPaths(next);
      }
    } catch {
      /* non-blocking */
    }
  }

  async function saveStagingSet() {
    setStagingSaving(true);
    setError(null);
    try {
      const items = folderFiles.map((f) => {
        const rel = String(f.path || "").replace(/\\/g, "/").trim();
        const key = rel.toLowerCase();
        const roleHint: "primary" | "preview" | "other" = isSameFile(primaryFile, f.file)
          ? "primary"
          : isSameFile(previewFile, f.file)
            ? "preview"
            : "other";
        return {
          relative_path: rel,
          operation: "modified",
          role_hint: roleHint,
          staged: stagedPaths[key] !== false,
        };
      });
      const res = await fetch(`/api/projects/${projectId}/staging`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          base_state_id: parentStateId || currentState?.id || null,
          intent_note: commitMessage.trim() || null,
          items,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError((data as { error?: string }).error ?? "Could not save staging set.");
        return;
      }
      setStagingSet((data as { staging_set?: StagingSetUi | null }).staging_set || null);
    } catch {
      setError("Could not save staging set.");
    } finally {
      setStagingSaving(false);
    }
  }

  async function discardStagingSet() {
    if (!stagingSet?.id) return;
    setStagingActionLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/projects/${projectId}/staging/${stagingSet.id}/discard`, {
        method: "POST",
        credentials: "include",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError((data as { error?: string }).error ?? "Could not discard staging set.");
        return;
      }
      setStagedPaths({});
      await loadStagingSet();
    } catch {
      setError("Could not discard staging set.");
    } finally {
      setStagingActionLoading(false);
    }
  }

  async function reopenStagingSet() {
    setStagingActionLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/projects/${projectId}/staging/reopen`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source_set_id: stagingHistoryPickId || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError((data as { error?: string }).error ?? "Could not reopen staging set.");
        return;
      }
      await loadStagingSet();
    } catch {
      setError("Could not reopen staging set.");
    } finally {
      setStagingActionLoading(false);
    }
  }

  async function loadStagingHistoryDetail() {
    if (!stagingHistoryPickId) return;
    setStagingHistoryDetailLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/projects/${projectId}/staging/${stagingHistoryPickId}`, {
        method: "GET",
        credentials: "include",
        cache: "no-store",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError((data as { error?: string }).error ?? "Could not load staging set details.");
        return;
      }
      setStagingHistoryDetail((data as { staging_set?: StagingSetDetailUi | null }).staging_set || null);
      setStagingHistoryFilterText("");
      setStagingHistoryFilterMode("all");
    } catch {
      setError("Could not load staging set details.");
    } finally {
      setStagingHistoryDetailLoading(false);
    }
  }

  function resolveConflictContinueFromLatest() {
    const target =
      pendingConflict?.actualParentStateId ||
      pendingConflict?.currentStateId ||
      currentState?.id ||
      "";
    if (!target) {
      setError("Could not determine latest base state. Refresh Chronicle and retry.");
      return;
    }
    setParentStateId(target);
    setLineageType("continues");
    setPendingConflict(null);
    setError("Conflict resolved: commit will continue from latest base. Click Create commit again.");
  }

  function resolveConflictForkFromOldBase() {
    const target = pendingConflict?.expectedParentStateId || "";
    if (!target) {
      setError("Could not determine original base state. Refresh Chronicle and retry.");
      return;
    }
    setParentStateId(target);
    setLineageType("forks_from");
    setPendingConflict(null);
    setError("Conflict resolved: commit will fork from previous base. Click Create commit again.");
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
    setChronicleHighlightStateId(null);
    setCompareIds((prev) => {
      if (prev.includes(stateId)) return prev.filter((id) => id !== stateId);
      if (prev.length >= 2) return [prev[1], stateId];
      return [...prev, stateId];
    });
  }

  async function loadCasDebug(stateId: string) {
    setCasDebugLoadingByStateId((prev) => ({ ...prev, [stateId]: true }));
    try {
      const res = await fetch(`/api/states/${stateId}/cas`, {
        method: "GET",
        credentials: "include",
        cache: "no-store",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError((data as { error?: string }).error ?? "Could not load CAS debug.");
        setCasDebugByStateId((prev) => ({ ...prev, [stateId]: null }));
        return;
      }
      setCasDebugByStateId((prev) => ({
        ...prev,
        [stateId]: data as CasDebugStatePayload,
      }));
    } catch {
      setError("Could not load CAS debug.");
      setCasDebugByStateId((prev) => ({ ...prev, [stateId]: null }));
    } finally {
      setCasDebugLoadingByStateId((prev) => ({ ...prev, [stateId]: false }));
    }
  }

  async function loadAudit(stateId: string) {
    setAuditLoadingByStateId((prev) => ({ ...prev, [stateId]: true }));
    try {
      const res = await fetch(`/api/states/${stateId}/audit`, {
        method: "GET",
        credentials: "include",
        cache: "no-store",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError((data as { error?: string }).error ?? "Could not load audit trail.");
        setAuditByStateId((prev) => ({ ...prev, [stateId]: null }));
        return;
      }
      setAuditByStateId((prev) => ({ ...prev, [stateId]: data as StateAuditPayload }));
    } catch {
      setError("Could not load audit trail.");
      setAuditByStateId((prev) => ({ ...prev, [stateId]: null }));
    } finally {
      setAuditLoadingByStateId((prev) => ({ ...prev, [stateId]: false }));
    }
  }

  async function planMergeFromCompare() {
    if (compareStates.length !== 2) {
      setError("Select two states to create a merge plan.");
      return;
    }
    setMergeLoading(true);
    try {
      const ordered = [...compareStates].sort(
        (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      );
      const left = ordered[0];
      const right = ordered[1];
      const res = await fetch(`/api/projects/${projectId}/merge/plan`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          left_state_id: left.id,
          right_state_id: right.id,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError((data as { error?: string }).error ?? "Could not plan merge.");
        return;
      }
      const plan = (data as { merge_request?: MergePlanUi }).merge_request || null;
      if (!plan) {
        setError("Merge plan response was empty.");
        return;
      }
      setMergePlan(plan);
      const nextChoices: Record<string, "left" | "right" | "base"> = {};
      for (const c of plan.envelope?.artifact_conflicts || []) {
        const pick = c.recommended_choice;
        nextChoices[c.path] = pick === "left" || pick === "right" || pick === "base" ? pick : "left";
      }
      setMergeChoices(nextChoices);
    } catch {
      setError("Could not plan merge.");
    } finally {
      setMergeLoading(false);
    }
  }

  async function executeMergePlan() {
    if (!mergePlan?.id) return;
    setMergeResolving(true);
    try {
      const res = await fetch(`/api/projects/${projectId}/merge/${mergePlan.id}/resolve`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          commit_message: `Merge integration: ${mergePlan.envelope.left_state_id.slice(0, 8)} + ${mergePlan.envelope.right_state_id.slice(0, 8)}`,
          choices: mergeChoices,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError((data as { error?: string }).error ?? "Could not execute merge.");
        return;
      }
      setMergePlan(null);
      setMergeChoices({});
      setCompareIds([]);
      await loadStates();
      onProjectChanged?.();
    } catch {
      setError("Could not execute merge.");
    } finally {
      setMergeResolving(false);
    }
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
    /* Draft stays — parity with desktop “Keep All”. */
  }

  function handleComposerReview() {
    folderSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <div className="mt-8 space-y-6">
      {chronicleFromDesktop && (
        <div
          className="rounded-xl border border-[var(--esi-accent)]/35 bg-[var(--esi-accent)]/10 px-4 py-3"
          role="status"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-[var(--esi-text)]">
                Chronicle from Esi Desktop
              </p>
              <p className="mt-1 text-sm text-[var(--esi-text-muted)]">
                This page loaded your vault&apos;s Chronicle. Select up to two states below and use{" "}
                <span className="text-[var(--esi-text)]">Compare</span> for side‑by‑side previews and
                turntable diff; after two are selected, the compare panel appears above this list.
              </p>
            </div>
            <Button
              type="button"
              variant="secondary"
              className="shrink-0 text-xs"
              onClick={() => setChronicleFromDesktop(false)}
            >
              Dismiss
            </Button>
          </div>
        </div>
      )}
      <section className="rounded-2xl border border-[var(--esi-border)] bg-[var(--esi-surface)] p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-[var(--esi-text)]">
              Record a new state
            </h2>
            <p className="mt-1 text-sm text-[var(--esi-text-muted)]">
              Upload the source file you just changed on your computer. Add an optional
              preview export if the source file is not directly previewable in the browser.
            </p>
          </div>
          <div className="rounded-lg border border-[var(--esi-border)] bg-[var(--esi-surface-elevated)] px-3 py-2 text-xs text-[var(--esi-text-muted)]">
            Web commits now. Folder sync later.
          </div>
        </div>

        <input
          ref={folderInputRef}
          type="file"
          multiple
          className="hidden"
          onChange={handleFolderPicked}
        />

        <div
          ref={folderSectionRef}
          className="mt-5 rounded-xl border border-[var(--esi-border)] bg-[var(--esi-surface-elevated)] p-4"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-[var(--esi-text)]">
                Add from local folder (browser beta)
              </p>
              <p className="mt-1 text-sm text-[var(--esi-text-muted)]">
                Choose a folder from your computer and use files from it in this commit
                form. This is a browser-only shortcut for assembling commits from local files.
              </p>
            </div>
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
                  const stageKey = String(item.path || "").toLowerCase();
                  const staged = stagedPaths[stageKey] !== false;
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
                          variant={staged ? "primary" : "secondary"}
                          className="text-xs"
                          onClick={() =>
                            setStagedPaths((prev) => ({
                              ...prev,
                              [stageKey]: !staged,
                            }))
                          }
                        >
                          {staged ? "Staged" : "Unstaged"}
                        </Button>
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
        </div>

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
                    <option value="chronicle">Chronicle</option>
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
                    <option value="chronicle">Chronicle</option>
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

        {pendingConflict && (
          <div className="mt-4 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4">
            <p className="text-sm font-medium text-amber-300">Resolve conflict</p>
            <p className="mt-1 text-xs text-[var(--esi-text-muted)]">
              Another commit moved the base while you were editing. Choose how this commit should proceed.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button type="button" variant="secondary" onClick={resolveConflictContinueFromLatest}>
                Continue from latest
              </Button>
              <Button type="button" variant="secondary" onClick={resolveConflictForkFromOldBase}>
                Fork from old base
              </Button>
            </div>
            <p className="mt-2 text-[11px] text-[var(--esi-text-muted)]">
              expected: {pendingConflict.expectedParentStateId || "n/a"} · latest:{" "}
              {pendingConflict.actualParentStateId || pendingConflict.currentStateId || "n/a"}
            </p>
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-[var(--esi-text-muted)]">
            Tip: the ↑ button in the composer saves your state. Lineage options are in the
            section above.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => void saveStagingSet()}
              disabled={stagingSaving || stagingActionLoading}
            >
              {stagingSaving ? "Saving staging…" : "Save staging set"}
            </Button>
            {stagingSet?.id ? (
              <Button
                type="button"
                variant="secondary"
                onClick={() => void discardStagingSet()}
                disabled={stagingActionLoading || submitting}
              >
                {stagingActionLoading ? "Working…" : "Discard staging"}
              </Button>
            ) : (
              <Button
                type="button"
                variant="secondary"
                onClick={() => void reopenStagingSet()}
                disabled={stagingActionLoading || submitting}
              >
                {stagingActionLoading ? "Working…" : "Reopen last staging"}
              </Button>
            )}
            <Button
              type="button"
              variant="secondary"
              onClick={() => void submitCommit()}
              disabled={submitting || stagingActionLoading}
            >
              {submitting
                ? "Saving state…"
                : states.length === 0
                  ? "Add first commit (button)"
                  : stagingSet?.id
                    ? "Commit staged set (button)"
                    : "Create commit (button)"}
            </Button>
          </div>
        </div>
        {stagingSet && (
          <p className="mt-2 text-xs text-[var(--esi-text-muted)]">
            Staging set active · {(stagingSet.items || []).filter((i) => i.staged).length}/
            {(stagingSet.items || []).length} staged · intent{" "}
            {stagingSet.intent_note ? "saved" : "not saved"}
          </p>
        )}
        {!stagingSet && stagingHistory.length > 0 && (
          <div className="mt-2 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
            <label className="text-xs text-[var(--esi-text-muted)]" htmlFor="staging-history-select">
              Reopen from history
            </label>
            <select
              id="staging-history-select"
              className="rounded-md border border-[var(--esi-border)] bg-[var(--esi-surface)] px-2 py-1 text-xs text-[var(--esi-text)]"
              value={stagingHistoryPickId}
              onChange={(e) => setStagingHistoryPickId(e.target.value)}
            >
              {stagingHistory.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.status} · {h.staged_items_count}/{h.total_items_count} staged ·{" "}
                  {formatRelativeTime(h.updated_at)} · {h.intent_note ? "intent" : "no intent"}
                </option>
              ))}
            </select>
              <Button
                type="button"
                variant="secondary"
                onClick={() => void loadStagingHistoryDetail()}
                disabled={stagingHistoryDetailLoading || !stagingHistoryPickId}
              >
                {stagingHistoryDetailLoading ? "Loading…" : "View items"}
              </Button>
            </div>
            {stagingHistoryDetail && (
              <div className="max-h-44 overflow-auto rounded-md border border-[var(--esi-border)] bg-[var(--esi-surface)] p-2">
                <p className="text-[11px] text-[var(--esi-text-muted)]">
                  {stagingHistoryDetail.status} · {(stagingHistoryDetail.items || []).length} items
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={stagingHistoryFilterText}
                    onChange={(e) => setStagingHistoryFilterText(e.target.value)}
                    placeholder="Filter by path..."
                    className="min-w-[180px] flex-1 rounded-md border border-[var(--esi-border)] bg-[var(--esi-surface-elevated)] px-2 py-1 text-xs text-[var(--esi-text)]"
                  />
                  <select
                    value={stagingHistoryFilterMode}
                    onChange={(e) =>
                      setStagingHistoryFilterMode(
                        (e.target.value as "all" | "staged" | "unstaged") || "all"
                      )
                    }
                    className="rounded-md border border-[var(--esi-border)] bg-[var(--esi-surface-elevated)] px-2 py-1 text-xs text-[var(--esi-text)]"
                  >
                    <option value="all">All</option>
                    <option value="staged">Staged</option>
                    <option value="unstaged">Unstaged</option>
                  </select>
                </div>
                <div className="mt-1 space-y-1">
                  {(stagingHistoryDetail.items || [])
                    .filter((it) => {
                      if (stagingHistoryFilterMode === "staged" && !it.staged) return false;
                      if (stagingHistoryFilterMode === "unstaged" && it.staged) return false;
                      const needle = stagingHistoryFilterText.trim().toLowerCase();
                      if (!needle) return true;
                      return String(it.relative_path || "").toLowerCase().includes(needle);
                    })
                    .slice(0, 80)
                    .map((it) => (
                      <p key={it.id} className="truncate text-xs text-[var(--esi-text)]">
                        [{it.staged ? "staged" : "unstaged"}] {it.relative_path}
                      </p>
                    ))}
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {compareStates.length === 2 && (
        <section
          id="esi-compare-states"
          className="rounded-2xl border border-[var(--esi-border)] bg-[var(--esi-surface)] p-5"
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-[var(--esi-text)]">Compare states</h2>
              <p className="mt-1 text-sm text-[var(--esi-text-muted)]">
                Past and present are labeled and color-coded; the diff map highlights additions (green),
                deletions (red), and other changes (amber).
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" onClick={() => void planMergeFromCompare()} disabled={mergeLoading}>
                {mergeLoading ? "Planning…" : "Plan merge"}
              </Button>
              <Button variant="secondary" onClick={() => setCompareIds([])}>
                Clear compare
              </Button>
            </div>
          </div>
          {mergePlan && (
            <div className="mt-3 rounded-xl border border-[var(--esi-border)] bg-[var(--esi-surface-elevated)] p-3">
              <p className="text-sm font-medium text-[var(--esi-text)]">
                Merge plan · risk {mergePlan.envelope.risk} · {mergePlan.envelope.auto_mergeable ? "auto-mergeable" : "needs review"}
              </p>
              <p className="mt-1 text-xs text-[var(--esi-text-muted)]">
                base: {mergePlan.envelope.base_state_id || "none"} · left: {mergePlan.envelope.left_state_id} · right: {mergePlan.envelope.right_state_id}
              </p>
              <p className="mt-1 text-[11px] text-[var(--esi-text-muted)]">
                For monolithic 3D `.obj` files, OOO attempts object-group auto-merge when left/right edits do not overlap.
              </p>
              {(mergePlan.envelope.artifact_conflicts || []).length > 0 && (
                <div className="mt-3 space-y-2">
                  {mergePlan.envelope.artifact_conflicts.map((c) => (
                    <div key={c.path} className="rounded border border-[var(--esi-border)] bg-[var(--esi-surface)] p-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="truncate text-xs text-[var(--esi-text)]">
                          {c.path} · {c.role} · {c.class}
                        </p>
                        <select
                          className="rounded border border-[var(--esi-border)] bg-[var(--esi-surface-elevated)] px-2 py-1 text-xs text-[var(--esi-text)]"
                          value={mergeChoices[c.path] || "left"}
                          onChange={(e) =>
                            setMergeChoices((prev) => ({
                              ...prev,
                              [c.path]: e.target.value as "left" | "right" | "base",
                            }))
                          }
                        >
                          <option value="left">left</option>
                          <option value="right">right</option>
                          <option value="base">base</option>
                        </select>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              <div className="mt-3 flex flex-wrap gap-2">
                <Button variant="primary" onClick={() => void executeMergePlan()} disabled={mergeResolving}>
                  {mergeResolving ? "Merging…" : "Create integration state"}
                </Button>
                <Button variant="secondary" onClick={() => setMergePlan(null)} disabled={mergeResolving}>
                  Dismiss plan
                </Button>
              </div>
            </div>
          )}
          {(() => {
            const ordered = [...compareStates].sort(
              (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
            );
            const before = ordered[0];
            const after = ordered[1];
            const beforeViews = getViewSetFiles(before);
            const afterViews = getViewSetFiles(after);
            const beforeTurn = getTurntablePreview(before);
            const afterTurn = getTurntablePreview(after);
            const pastFlat = bestFlatPreviewFile(before);
            const presentFlat = bestFlatPreviewFile(after);
            const pastUrl = fileWebDisplayUrl(before, pastFlat);
            const presentUrl = fileWebDisplayUrl(after, presentFlat);
            const showAligned = hasAlignedMultiViewData(before, after);
            return (
              <div className="mt-4 space-y-4">
                <div
                  className="flex flex-wrap items-center gap-3 rounded-xl border border-[var(--esi-border)] bg-[var(--esi-surface-elevated)] px-3 py-2 text-[11px] text-[var(--esi-text-muted)]"
                  role="note"
                >
                  <span className="font-medium text-[var(--esi-text)]">Legend</span>
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ background: "var(--esi-compare-past-border)" }}
                    />
                    Past (older)
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ background: "var(--esi-compare-present-border)" }}
                    />
                    Present (newer)
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ background: "var(--esi-compare-addition)" }}
                    />
                    Addition
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ background: "var(--esi-compare-deletion)" }}
                    />
                    Deletion
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ background: "var(--esi-compare-replaced)" }}
                    />
                    Changed (other)
                  </span>
                </div>
                <div className="grid gap-4 lg:grid-cols-2">
                  {[before, after].map((state, idx) => (
                    <div
                      key={state.id}
                      className={`rounded-xl border border-[var(--esi-border)] bg-[var(--esi-surface-elevated)] p-4 ${
                        idx === 0
                          ? "border-l-4 border-l-[var(--esi-compare-past-border)]"
                          : "border-l-4 border-l-[var(--esi-compare-present-border)]"
                      }`}
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-medium text-[var(--esi-text)]">
                          {idx === 0 ? "Past" : "Present"} · {state.commit_message || "Untitled state"}
                        </p>
                        {state.branch_name && (
                          <span className="rounded-full border border-[var(--esi-border)] px-2 py-0.5 text-[11px] text-[var(--esi-text-muted)]">
                            {state.branch_name}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-[var(--esi-text-muted)]">
                        {new Date(state.created_at).toLocaleString()} · {state.original_filename}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="rounded-xl border border-[var(--esi-border)] bg-[var(--esi-surface-elevated)] p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-semibold text-[var(--esi-text)]">Flat preview</h3>
                      <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[var(--esi-text-muted)]">
                        Side-by-side stills and a pixel diff map. We pick the best image attached to each state
                        (uploaded preview, worker thumbnail, or other signed image). Large CAD sources are not
                        drawn here — attach PNG/JPG previews when committing, or wait for the preview worker when
                        it supports your format.
                      </p>
                    </div>
                  </div>
                  <div className="mt-4 grid gap-3 md:grid-cols-3">
                    <div className="flex min-h-[220px] flex-col rounded-lg border border-[var(--esi-border)] border-l-4 border-l-[var(--esi-compare-past-border)] bg-[var(--esi-surface)] p-2">
                      <p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-[var(--esi-compare-past-border)]">
                        Past
                      </p>
                      <div className="flex flex-1 flex-col overflow-hidden rounded-md bg-[var(--esi-bg)]">
                        {pastUrl ? (
                          <img
                            src={pastUrl}
                            alt="Past flat preview"
                            className="max-h-[280px] w-full flex-1 object-contain"
                          />
                        ) : (
                          <div className="flex flex-1 flex-col items-center justify-center gap-2 px-3 py-6 text-center">
                            <p className="text-sm text-[var(--esi-text)]">No image preview</p>
                            <p className="text-xs leading-relaxed text-[var(--esi-text-muted)]">
                              {before.preview_job?.status === "processing" || before.preview_job?.status === "pending"
                                ? "Preview is still generating. Refresh in a moment."
                                : "Add a preview image on commit, or ensure the preview worker finished for this state."}
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="flex min-h-[220px] flex-col rounded-lg border border-[var(--esi-border)] border-l-4 border-l-[var(--esi-compare-present-border)] bg-[var(--esi-surface)] p-2">
                      <p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-[var(--esi-compare-present-border)]">
                        Present
                      </p>
                      <div className="flex flex-1 flex-col overflow-hidden rounded-md bg-[var(--esi-bg)]">
                        {presentUrl ? (
                          <img
                            src={presentUrl}
                            alt="Present flat preview"
                            className="max-h-[280px] w-full flex-1 object-contain"
                          />
                        ) : (
                          <div className="flex flex-1 flex-col items-center justify-center gap-2 px-3 py-6 text-center">
                            <p className="text-sm text-[var(--esi-text)]">No image preview</p>
                            <p className="text-xs leading-relaxed text-[var(--esi-text-muted)]">
                              {after.preview_job?.status === "processing" || after.preview_job?.status === "pending"
                                ? "Preview is still generating. Refresh in a moment."
                                : "Add a preview image on commit, or ensure the preview worker finished for this state."}
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="flex min-h-[220px] flex-col rounded-lg border border-[var(--esi-border)] bg-[var(--esi-surface)] p-2">
                      <p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-[var(--esi-text-muted)]">
                        Difference
                      </p>
                      <div className="flex flex-1 flex-col overflow-hidden rounded-md bg-[var(--esi-bg)]">
                        {pastUrl && presentUrl ? (
                          <ComparePastPresentDiff pastUrl={pastUrl} presentUrl={presentUrl} canvasClassName="min-h-[200px]" />
                        ) : (
                          <div className="flex flex-1 flex-col items-center justify-center gap-2 px-3 py-6 text-center">
                            <p className="text-sm text-[var(--esi-text)]">Diff needs two images</p>
                            <p className="text-xs leading-relaxed text-[var(--esi-text-muted)]">
                              When both Past and Present have a flat preview, the map highlights additions (green),
                              deletions (red), and other changes (amber).
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {showAligned ? (
                  <div className="rounded-xl border border-[var(--esi-border)] bg-[var(--esi-surface-elevated)] p-4">
                    <div>
                      <h3 className="text-sm font-semibold text-[var(--esi-text)]">Aligned multi-angle</h3>
                      <p className="mt-1 max-w-3xl text-xs leading-relaxed text-[var(--esi-text-muted)]">
                        ISO / FRONT / SIDE / TOP tiles when the preview worker produced a view set (today: mesh
                        sources such as OBJ/FBX). Each row lines up the same camera on Past and Present.
                      </p>
                    </div>
                    <div className="mt-4 space-y-4">
                      {CANONICAL_VIEW_IDS.map((viewId) => {
                        const bv = findViewFile(beforeViews, viewId);
                        const av = findViewFile(afterViews, viewId);
                        const bsrc = fileWebDisplayUrl(before, bv);
                        const asrc = fileWebDisplayUrl(after, av);
                        const label = viewId.toUpperCase();
                        return (
                          <div key={viewId} className="rounded-lg border border-[var(--esi-border)] bg-[var(--esi-surface)] p-3">
                            <p className="mb-3 text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--esi-text-muted)]">
                              {label}
                            </p>
                            <div className="grid gap-3 md:grid-cols-3">
                              <div className="rounded border border-[var(--esi-border)] border-l-4 border-l-[var(--esi-compare-past-border)] bg-[var(--esi-bg)] p-2">
                                <p className="mb-1 text-[10px] font-medium text-[var(--esi-compare-past-border)]">Past</p>
                                {bsrc ? (
                                  <img src={bsrc} alt={`Past ${label}`} className="h-48 w-full object-contain" />
                                ) : (
                                  <div className="flex h-48 flex-col items-center justify-center gap-1 px-2 text-center">
                                    <span className="text-xs text-[var(--esi-text-muted)]">No tile for this angle</span>
                                    <span className="text-[11px] text-[var(--esi-text-muted)]">Not generated in this commit</span>
                                  </div>
                                )}
                              </div>
                              <div className="rounded border border-[var(--esi-border)] border-l-4 border-l-[var(--esi-compare-present-border)] bg-[var(--esi-bg)] p-2">
                                <p className="mb-1 text-[10px] font-medium text-[var(--esi-compare-present-border)]">
                                  Present
                                </p>
                                {asrc ? (
                                  <img src={asrc} alt={`Present ${label}`} className="h-48 w-full object-contain" />
                                ) : (
                                  <div className="flex h-48 flex-col items-center justify-center gap-1 px-2 text-center">
                                    <span className="text-xs text-[var(--esi-text-muted)]">No tile for this angle</span>
                                    <span className="text-[11px] text-[var(--esi-text-muted)]">Not generated in this commit</span>
                                  </div>
                                )}
                              </div>
                              <div className="rounded border border-[var(--esi-border)] bg-[var(--esi-bg)] p-2">
                                <p className="mb-1 text-[10px] font-medium text-[var(--esi-text-muted)]">Difference</p>
                                {bsrc && asrc ? (
                                  <ComparePastPresentDiff pastUrl={bsrc} presentUrl={asrc} canvasClassName="h-48" />
                                ) : (
                                  <div className="flex h-48 flex-col items-center justify-center gap-1 px-2 text-center text-xs text-[var(--esi-text-muted)]">
                                    <span>Need both angle tiles</span>
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="rounded-xl border border-dashed border-[var(--esi-border)] bg-[var(--esi-surface)]/50 px-4 py-4">
                    <p className="text-sm font-medium text-[var(--esi-text)]">No multi-angle view set on these states</p>
                    <p className="mt-2 text-xs leading-relaxed text-[var(--esi-text-muted)]">
                      Four-up ISO / FRONT / SIDE / TOP renders appear when the server generates a mesh view set (e.g.
                      OBJ/FBX pipeline). Many formats (including Rhino{" "}
                      <span className="font-mono text-[var(--esi-text)]">.3dm</span>) only get a single flat preview or
                      none until you attach images. Use <strong className="text-[var(--esi-text)]">Flat preview</strong>{" "}
                      above for side-by-side stills.
                    </p>
                  </div>
                )}

                {(fileWebDisplayUrl(before, beforeTurn) || fileWebDisplayUrl(after, afterTurn)) && (
                  <div className="rounded-xl border border-[var(--esi-border)] bg-[var(--esi-surface-elevated)] p-4">
                    <p className="text-xs font-medium text-[var(--esi-text-muted)]">Turntable compare</p>
                    <div className="mt-2 grid gap-2 md:grid-cols-3">
                      <div className="rounded border border-[var(--esi-border)] border-l-4 border-l-[var(--esi-compare-past-border)] bg-[var(--esi-surface)] p-1">
                        <p className="mb-1 px-1 text-[10px] font-medium text-[var(--esi-compare-past-border)]">Past</p>
                        {fileWebDisplayUrl(before, beforeTurn) ? (
                          <img
                            src={fileWebDisplayUrl(before, beforeTurn)}
                            alt="Past turntable"
                            className="h-52 w-full object-contain"
                          />
                        ) : (
                          <div className="flex h-52 items-center justify-center text-xs text-[var(--esi-text-muted)]">No turntable</div>
                        )}
                      </div>
                      <div className="rounded border border-[var(--esi-border)] border-l-4 border-l-[var(--esi-compare-present-border)] bg-[var(--esi-surface)] p-1">
                        <p className="mb-1 px-1 text-[10px] font-medium text-[var(--esi-compare-present-border)]">Present</p>
                        {fileWebDisplayUrl(after, afterTurn) ? (
                          <img
                            src={fileWebDisplayUrl(after, afterTurn)}
                            alt="Present turntable"
                            className="h-52 w-full object-contain"
                          />
                        ) : (
                          <div className="flex h-52 items-center justify-center text-xs text-[var(--esi-text-muted)]">No turntable</div>
                        )}
                      </div>
                      <div className="rounded border border-[var(--esi-border)] bg-[var(--esi-surface)] p-1">
                        <p className="mb-1 px-1 text-[10px] font-medium text-[var(--esi-text-muted)]">Difference</p>
                        {fileWebDisplayUrl(before, beforeTurn) && fileWebDisplayUrl(after, afterTurn) ? (
                          <ComparePastPresentDiff
                            pastUrl={fileWebDisplayUrl(before, beforeTurn)}
                            presentUrl={fileWebDisplayUrl(after, afterTurn)}
                            canvasClassName="h-52"
                          />
                        ) : (
                          <div className="flex h-52 items-center justify-center text-xs text-[var(--esi-text-muted)]">
                            Need both turntable previews
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })()}
        </section>
      )}

      <section id="esi-chronicle" className="rounded-2xl border border-[var(--esi-border)] bg-[var(--esi-surface)] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-[var(--esi-text)]">Chronicle</h2>
            <p className="mt-1 text-sm text-[var(--esi-text-muted)]">
              Every commit becomes a state in this vault&apos;s memory.
            </p>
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
            <p className="text-sm font-medium text-[var(--esi-text)]">No memory yet</p>
            <p className="mt-1 text-sm text-[var(--esi-text-muted)]">
              This vault exists, but nothing has been recorded yet. Add the first commit
              above to make the Chronicle real.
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
                  id={`esi-state-${state.id}`}
                  className={`rounded-xl border bg-[var(--esi-surface-elevated)] p-4 ${
                    chronicleHighlightStateId === state.id
                      ? "border-[var(--esi-accent)] ring-2 ring-[var(--esi-accent)]/30"
                      : "border-[var(--esi-border)]"
                  }`}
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
                        {state.branch_name && (
                          <span className="rounded-full border border-[var(--esi-border)] px-2 py-0.5 text-xs text-[var(--esi-text-muted)]">
                            {state.branch_name}
                          </span>
                        )}
                        {state.preview_job?.status && (
                          <span
                            className={`rounded-full px-2 py-0.5 text-xs font-medium ${previewStatusMeta(state.preview_job.status).className}`}
                          >
                            {previewStatusMeta(state.preview_job.status).label}
                          </span>
                        )}
                        {previewNativeMeta(state).viewMode && (
                          <span className="rounded-full border border-[var(--esi-border)] px-2 py-0.5 text-xs text-[var(--esi-text-muted)]">
                            {previewNativeMeta(state).viewMode}
                          </span>
                        )}
                        {previewNativeMeta(state).engine && (
                          <span className="rounded-full border border-[var(--esi-border)] px-2 py-0.5 text-xs text-[var(--esi-text-muted)]">
                            {previewNativeMeta(state).engine}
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
                      <Button
                        variant="secondary"
                        className="text-xs"
                        onClick={() => void loadCasDebug(state.id)}
                        disabled={Boolean(casDebugLoadingByStateId[state.id])}
                      >
                        {casDebugLoadingByStateId[state.id] ? "CAS debug…" : "CAS debug"}
                      </Button>
                      <Button
                        variant="secondary"
                        className="text-xs"
                        onClick={() => void loadAudit(state.id)}
                        disabled={Boolean(auditLoadingByStateId[state.id])}
                      >
                        {auditLoadingByStateId[state.id] ? "Audit…" : "Audit trail"}
                      </Button>
                    </div>
                  </div>

                  {preview &&
                    fileWebDisplayUrl(state, preview) &&
                    (preview.mime_type.startsWith("image/") ? (
                      <img
                        src={fileWebDisplayUrl(state, preview)}
                        alt={`Preview for ${state.commit_message || state.original_filename}`}
                        className="mt-3 max-h-60 w-full rounded-lg border border-[var(--esi-border)] object-contain"
                      />
                    ) : preview.mime_type === "application/pdf" ? (
                      <iframe
                        src={fileWebDisplayUrl(state, preview)}
                        title={`Preview for ${state.commit_message || state.original_filename}`}
                        className="mt-3 h-72 w-full rounded-lg border border-[var(--esi-border)] bg-white"
                      />
                    ) : null)}

                  {getTurntablePreview(state) && fileWebDisplayUrl(state, getTurntablePreview(state)!) && (
                    <div className="mt-3">
                      <p className="mb-1 text-xs text-[var(--esi-text-muted)]">Turntable</p>
                      <img
                        src={fileWebDisplayUrl(state, getTurntablePreview(state)!)}
                        alt={`Turntable for ${state.commit_message || state.original_filename}`}
                        className="max-h-64 w-full rounded-lg border border-[var(--esi-border)] object-contain"
                      />
                    </div>
                  )}

                  {getViewSetFiles(state).length > 0 && (
                    <div className="mt-3">
                      <p className="mb-1 text-xs text-[var(--esi-text-muted)]">View set</p>
                      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
                        {getViewSetFiles(state).map((vf) => (
                          <div key={vf.id} className="rounded-lg border border-[var(--esi-border)] bg-[var(--esi-surface)] p-1">
                            <img
                              src={fileWebDisplayUrl(state, vf)}
                              alt={vf.original_filename}
                              className="h-28 w-full rounded object-contain"
                            />
                            <p className="mt-1 truncate text-center text-[10px] text-[var(--esi-text-muted)]">
                              {vf.original_filename}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {casDebugByStateId[state.id] && (
                    <div className="mt-3 rounded-lg border border-[var(--esi-border)] bg-[var(--esi-surface)] p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs font-medium text-[var(--esi-text)]">CAS Debug</p>
                        <p className="text-[11px] text-[var(--esi-text-muted)]">
                          {casDebugByStateId[state.id]?.cas_linked_files ?? 0}/
                          {casDebugByStateId[state.id]?.total_files ?? 0} linked
                        </p>
                      </div>
                      <div className="mt-2 space-y-2">
                        {(casDebugByStateId[state.id]?.files || []).map((f) => (
                          <div
                            key={f.id}
                            className="rounded border border-[var(--esi-border)] bg-[var(--esi-surface-elevated)] p-2"
                          >
                            <p className="truncate text-[11px] text-[var(--esi-text)]">
                              {f.original_filename} · {f.artifact_role}
                            </p>
                            <p className="mt-1 truncate text-[10px] text-[var(--esi-text-muted)]">
                              rel: {f.source_relative_path || "n/a"}
                            </p>
                            <p className="truncate text-[10px] text-[var(--esi-text-muted)]">
                              source: {f.resolution_source} · cas: {f.cas_object_id || "none"}
                            </p>
                            <p className="truncate text-[10px] text-[var(--esi-text-muted)]">
                              storage: {f.storage_path}
                            </p>
                            <p className="truncate text-[10px] text-[var(--esi-text-muted)]">
                              resolved: {f.resolved_storage_path}
                            </p>
                            <p className="truncate text-[10px] text-[var(--esi-text-muted)]">
                              sha256: {f.sha256}
                            </p>
                            {f.canonical_hash && (
                              <p className="truncate text-[10px] text-[var(--esi-text-muted)]">
                                canonical: {f.canonical_hash}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {auditByStateId[state.id] && (
                    <div className="mt-3 rounded-lg border border-[var(--esi-border)] bg-[var(--esi-surface)] p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs font-medium text-[var(--esi-text)]">Audit Trail</p>
                        <p className="text-[11px] text-[var(--esi-text-muted)]">
                          {auditByStateId[state.id]?.total ?? 0} events
                        </p>
                      </div>
                      <div className="mt-2 space-y-2">
                        {(auditByStateId[state.id]?.events || []).slice(0, 12).map((ev) => (
                          <div
                            key={ev.id}
                            className="rounded border border-[var(--esi-border)] bg-[var(--esi-surface-elevated)] p-2"
                          >
                            <p className="text-[11px] text-[var(--esi-text)]">
                              {ev.event_type} · {formatRelativeTime(ev.happened_at)}
                            </p>
                            <p className="mt-1 text-[10px] text-[var(--esi-text-muted)]">
                              actor: {ev.actor_user_id || "unknown"} · lane: {ev.lane_key || "n/a"} · surface:{" "}
                              {ev.client_surface || "n/a"}
                            </p>
                            <p className="truncate text-[10px] text-[var(--esi-text-muted)]">
                              parent: {ev.parent_state_id || "n/a"} · child: {ev.child_state_id || "n/a"}
                            </p>
                            {"commit_message" in (ev.metadata || {}) && (
                              <p className="truncate text-[10px] text-[var(--esi-text-muted)]">
                                why: {String((ev.metadata as Record<string, unknown>).commit_message || "")}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
