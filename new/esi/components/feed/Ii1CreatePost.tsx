"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ii1WelcomeHref } from "@/lib/ii1/welcome-href";
import { Ii1CameraCapture, type Ii1CameraMode } from "@/components/feed/Ii1CameraCapture";
import { Ii1PhoneCreateCamera } from "@/components/feed/Ii1PhoneCreateCamera";
import { Ii1CadSheetPanel, type CadSheetChoice } from "@/components/feed/Ii1CadSheetPanel";
import { Ii1FrameMedia } from "@/components/feed/Ii1FrameMedia";
import { Ii1PhotoTagOverlay, type PhotoTag } from "@/components/feed/Ii1PhotoTagOverlay";
import { Ii1ProcessMatrix } from "@/components/feed/Ii1ProcessMatrix";
import { Ii1TagPeopleField, type TagDraft } from "@/components/feed/Ii1TagPeopleField";
import { Ii1TriptychStage } from "@/components/feed/Ii1TriptychStage";
import {
  assignIi1LaneSlots,
  II1_PROCESS_MEDIA_ACCEPT,
  takeIi1LaneFiles,
  validateIi1ProcessFile,
} from "@/lib/media/ii1-process-media";
import { uploadIi1CadSheet } from "@/lib/media/ii1-cad-sheet-upload";
import { createIi1UploadSession } from "@/lib/media/ii1-s3-upload-client";
import { usableIi1S3MediaRef } from "@/lib/media/ii1-s3-media-ref";
import {
  II1_ASPECT_OPTIONS,
  II1_ASPECT_RATIO,
  II1_PROCESS_MAX_STEPS,
  II1_PROCESS_MAX_TYPES,
  ii1AspectIsWide,
  nextFilledStepOnType,
  type Ii1Aspect,
  type Ii1MediaStep,
  type Ii1ProcessStamp,
} from "@/lib/morpho/post-formats";
import {
  collageOptionsForCount,
  filledTriptychPanes,
  isCollageOptionActive,
  triptychCellsAtStep,
  type Ii1Collage,
} from "@/lib/morpho/triptych-layout";
import {
  II1_FOCAL_DEFAULT,
  serializeIi1StoredFocal,
  type Ii1LookKind,
  type Ii1MediaFocal,
} from "@/lib/morpho/media-focal";

type CellKey = `${number}-${number}`;

type CellMedia = {
  file: File;
  previewUrl: string;
  focal?: Ii1MediaFocal;
  focalMatrix?: Ii1MediaFocal;
};

function cellKey(typeIndex: number, stepIndex: number): CellKey {
  return `${typeIndex}-${stepIndex}`;
}

function composeStamps(
  cells: Partial<Record<CellKey, CellMedia>>,
  stepCount: number,
  typeCount: number,
): Ii1ProcessStamp[] {
  const steps = Math.max(1, stepCount);
  const types = Math.max(1, typeCount);
  return Array.from({ length: steps }, (_, s) => {
    const options: Ii1MediaStep[] = Array.from({ length: types }, (_, t) => {
      const media = cells[cellKey(t, s)];
      if (!media) {
        return { id: `${t}-${s}`, url: "", mediaKind: "image" };
      }
      return {
        id: cellKey(t, s),
        url: media.previewUrl,
        mediaKind: media.file.type.startsWith("video/") ? "video" : "image",
        focal: media.focal,
        focalMatrix: media.focalMatrix,
      };
    });
    const face = options.find((opt) => opt.url) ?? options[0]!;
    return { id: `s-${s}`, face, options };
  });
}

export function Ii1CreatePost({ viewerUserId = null }: { viewerUserId?: string | null }) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pickModeRef = useRef<"append" | "active-or-next">("active-or-next");
  const preferStartRef = useRef<number | undefined>(undefined);
  const [aspect, setAspect] = useState<Ii1Aspect>("portrait");
  const [caption, setCaption] = useState("");
  const [stepCount, setStepCount] = useState(1);
  const [typeCount, setTypeCount] = useState(1);
  const [activeType, setActiveType] = useState(0);
  const [activeStep, setActiveStep] = useState(0);
  const [cells, setCells] = useState<Partial<Record<CellKey, CellMedia>>>({});
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraMode, setCameraMode] = useState<Ii1CameraMode>("photo");
  const [phoneCreate, setPhoneCreate] = useState(false);
  const [posted, setPosted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [tags, setTags] = useState<PhotoTag[]>([]);
  const [inviteHandle, setInviteHandle] = useState("");
  const [inviteMode, setInviteMode] = useState<"lane" | "remake" | "collaborator">("lane");
  const [inviteLane, setInviteLane] = useState<1 | 2>(1);
  const [collaborators, setCollaborators] = useState<TagDraft[]>([]);
  const [composeStep, setComposeStep] = useState<"media" | "caption">("media");
  const [playing, setPlaying] = useState(false);
  const [feedLook, setFeedLook] = useState<"single" | "triptych">("single");
  const [collage, setCollage] = useState<Ii1Collage>("ribbon");
  const [cadAllowed, setCadAllowed] = useState<boolean | null>(null);
  const [cadCheckout, setCadCheckout] = useState("/gos/start");
  const [cadVaults, setCadVaults] = useState<Array<{ id: string; title: string }>>([]);
  const [cadMode, setCadMode] = useState<"off" | "pick" | "new">("off");
  const [cadProjectId, setCadProjectId] = useState("");
  const [cadSheet, setCadSheet] = useState<CadSheetChoice>({ mode: "upload", sheetKey: "", file: null });
  const swipeOrigin = useRef<{ x: number; y: number } | null>(null);
  const swipedRef = useRef(false);
  const uploadSessionRef = useRef(createIi1UploadSession());
  const [uploadPending, setUploadPending] = useState(0);

  const activeKey = cellKey(activeType, activeStep);
  const activeCell = cells[activeKey];
  const filledCount = useMemo(() => Object.keys(cells).length, [cells]);
  const canMatrixLook = typeCount >= 2;
  const showMatrixLook = canMatrixLook && feedLook === "triptych";
  const stamps = useMemo(
    () => composeStamps(cells, stepCount, typeCount),
    [cells, stepCount, typeCount],
  );
  const triptychCells = useMemo(
    () => triptychCellsAtStep(stamps, activeStep, typeCount),
    [stamps, activeStep, typeCount],
  );
  const filledAtStep = useMemo(() => filledTriptychPanes(triptychCells).length, [triptychCells]);
  const prevFilledAtStep = useRef(0);
  const filledCells = useMemo(() => {
    const list: Array<{ key: CellKey; typeIndex: number; stepIndex: number; media: CellMedia }> =
      [];
    for (let t = 0; t < typeCount; t++) {
      for (let s = 0; s < stepCount; s++) {
        const key = cellKey(t, s);
        const media = cells[key];
        if (media) list.push({ key, typeIndex: t, stepIndex: s, media });
      }
    }
    return list;
  }, [cells, stepCount, typeCount]);

  useEffect(() => {
    if (filledAtStep >= 2 && prevFilledAtStep.current < 2) {
      setFeedLook("triptych");
    }
    prevFilledAtStep.current = filledAtStep;
  }, [filledAtStep]);

  /** Phone home create: open camera immediately; Library stays available in the dock. */
  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(max-width: 820px)");
    const apply = () => {
      const phone = mq.matches;
      setPhoneCreate(phone);
      if (phone && composeStep === "media" && !posted) {
        setCameraMode("photo");
        setCameraOpen(true);
      }
    };
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
    // Only on mount / phone breakpoint — do not re-open after user closes camera.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const showPhoneCam =
    phoneCreate && composeStep === "media" && !posted && (cameraOpen || filledCount === 0);
  useEffect(() => {
    return () => {
      for (const cell of Object.values(cells)) {
        if (cell?.previewUrl) URL.revokeObjectURL(cell.previewUrl);
      }
    };
    // Only on unmount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (composeStep !== "caption") return;
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch("/api/ii1/cad-attach", { credentials: "include" });
        const data = (await res.json().catch(() => ({}))) as {
          allowed?: unknown;
          checkoutPath?: unknown;
          vaults?: unknown;
        };
        if (cancelled) return;
        setCadAllowed(Boolean(data.allowed));
        if (typeof data.checkoutPath === "string" && data.checkoutPath.startsWith("/")) {
          setCadCheckout(data.checkoutPath);
        }
        const vaults = Array.isArray(data.vaults)
          ? data.vaults
              .map((row) => {
                if (!row || typeof row !== "object") return null;
                const id = "id" in row ? String(row.id || "").trim() : "";
                const title = "title" in row ? String(row.title || "Vault") : "Vault";
                return id ? { id, title } : null;
              })
              .filter((row): row is { id: string; title: string } => Boolean(row))
          : [];
        setCadVaults(vaults);
        if (vaults.length > 0) {
          setCadProjectId((prev) => prev || vaults[0]!.id);
        }
      } catch {
        if (!cancelled) setCadAllowed(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [composeStep]);

  useEffect(() => {
    if (!playing) return;
    if (showMatrixLook) {
      if (stepCount < 2) {
        setPlaying(false);
        return;
      }
      const id = window.setInterval(() => {
        setActiveStep((s) => (s + 1) % stepCount);
      }, 900);
      return () => window.clearInterval(id);
    }
    const filled = filledStepsOnLane(activeType);
    if (filled.length < 2) {
      setPlaying(false);
      return;
    }
    const id = window.setInterval(() => {
      setActiveStep((s) => nextFilledStepOnType(stamps, activeType, s, 1, true) ?? s);
    }, 900);
    return () => window.clearInterval(id);
  }, [playing, showMatrixLook, stepCount, activeType, stamps]);

  function syncUploadPending() {
    setUploadPending(uploadSessionRef.current.pendingCount());
  }

  function queueCellUpload(key: CellKey, file: File) {
    const promise = uploadSessionRef.current.queue(key, file);
    syncUploadPending();
    void promise.finally(syncUploadPending).catch(() => undefined);
  }

  function filledStepsOnLane(typeIndex: number, map = cells): number[] {
    const filled: number[] = [];
    for (const [key, media] of Object.entries(map)) {
      if (!media) continue;
      const [tRaw, sRaw] = key.split("-");
      if (Number(tRaw) !== typeIndex) continue;
      const s = Number(sRaw);
      if (Number.isFinite(s)) filled.push(s);
    }
    return filled.sort((a, b) => a - b);
  }

  function setCellMedia(typeIndex: number, stepIndex: number, file: File, opts?: { replace?: boolean }) {
    const check = validateIi1ProcessFile({
      contentType: file.type,
      byteSize: file.size,
      filename: file.name,
    });
    if (!check.ok) {
      setError(check.message);
      return;
    }
    const key = cellKey(typeIndex, stepIndex);
    if (!opts?.replace && cells[key]) {
      appendFilesToLane(typeIndex, [file], { preferStart: undefined });
      return;
    }
    setError(null);
    const previewUrl = URL.createObjectURL(file);
    queueCellUpload(key, file);
    setCells((prev) => {
      const old = prev[key];
      if (old?.previewUrl) URL.revokeObjectURL(old.previewUrl);
      return { ...prev, [key]: { file, previewUrl } };
    });
    setActiveType(typeIndex);
    setActiveStep(stepIndex);
    if (stepIndex >= stepCount) setStepCount(stepIndex + 1);
  }

  function appendFilesToLane(
    typeIndex: number,
    files: File[],
    opts?: { preferStart?: number },
  ) {
    if (files.length === 0) return;
    const valid: File[] = [];
    let skippedInvalid = 0;
    let firstInvalid: string | null = null;
    for (const file of files) {
      const check = validateIi1ProcessFile({
        contentType: file.type,
        byteSize: file.size,
        filename: file.name,
      });
      if (check.ok) valid.push(file);
      else {
        skippedInvalid += 1;
        if (!firstInvalid) firstInvalid = check.message;
      }
    }
    const already = filledStepsOnLane(typeIndex).length;
    const taken = takeIi1LaneFiles(valid, already);
    if (taken.kept.length === 0) {
      setError(
        already >= II1_PROCESS_MAX_STEPS
          ? `This lane already has ${II1_PROCESS_MAX_STEPS} moments`
          : firstInvalid || "Pick a photo or video from your library",
      );
      return;
    }
    const assignment = assignIi1LaneSlots({
      stepCount,
      filledSteps: filledStepsOnLane(typeIndex),
      fileCount: taken.kept.length,
      preferStart: opts?.preferStart,
    });
    if (!assignment.ok) {
      setError(assignment.message);
      return;
    }
    const notes: string[] = [];
    if (taken.skipped > 0) {
      notes.push(
        `Added ${taken.kept.length}. ${taken.skipped} extra ${
          taken.skipped === 1 ? "file was" : "files were"
        } past the 20-moment cap.`,
      );
    }
    if (skippedInvalid > 0 && firstInvalid) {
      notes.push(
        `${skippedInvalid} ${skippedInvalid === 1 ? "file was" : "files were"} skipped (${firstInvalid}).`,
      );
    }
    setError(notes.length > 0 ? notes.join(" ") : null);
    assignment.slots.forEach((slot, i) => {
      const file = taken.kept[i];
      if (!file) return;
      queueCellUpload(cellKey(typeIndex, slot), file);
    });
    setCells((prev) => {
      const next = { ...prev };
      assignment.slots.forEach((slot, i) => {
        const file = taken.kept[i];
        if (!file) return;
        const key = cellKey(typeIndex, slot);
        const old = next[key];
        if (old?.previewUrl) URL.revokeObjectURL(old.previewUrl);
        next[key] = { file, previewUrl: URL.createObjectURL(file) };
      });
      return next;
    });
    setStepCount((c) => Math.max(c, assignment.nextStepCount));
    setActiveType(typeIndex);
    const first = assignment.slots[0];
    if (first != null) setActiveStep(first);
  }

  function setCellFocal(typeIndex: number, focal: Ii1MediaFocal, look: Ii1LookKind = "single") {
    const key = cellKey(typeIndex, activeStep);
    setCells((prev) => {
      const media = prev[key];
      if (!media) return prev;
      if (look === "matrix") return { ...prev, [key]: { ...media, focalMatrix: focal } };
      return { ...prev, [key]: { ...media, focal } };
    });
  }

  function clearCell(typeIndex: number, stepIndex: number) {
    const key = cellKey(typeIndex, stepIndex);
    uploadSessionRef.current.drop(key);
    syncUploadPending();
    setCells((prev) => {
      const old = prev[key];
      if (old?.previewUrl) URL.revokeObjectURL(old.previewUrl);
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  function pickForActive() {
    pickModeRef.current = cells[activeKey] ? "append" : "active-or-next";
    preferStartRef.current = cells[activeKey] ? undefined : activeStep;
    fileInputRef.current?.click();
  }

  function pickEmptyCell(typeIndex: number, stepIndex: number) {
    setActiveType(typeIndex);
    setActiveStep(stepIndex);
    pickModeRef.current = "active-or-next";
    preferStartRef.current = stepIndex;
    fileInputRef.current?.click();
  }

  function onFilePicked(list: FileList | null) {
    const files = Array.from(list ?? []);
    if (fileInputRef.current) fileInputRef.current.value = "";
    if (files.length === 0) return;
    const mode = pickModeRef.current;
    const preferFromRef = preferStartRef.current;
    pickModeRef.current = "active-or-next";
    preferStartRef.current = undefined;
    const preferStart =
      mode === "append" ? undefined : preferFromRef ?? (cells[activeKey] ? undefined : activeStep);
    appendFilesToLane(activeType, files, { preferStart });
  }

  function openCamera(mode: Ii1CameraMode) {
    setCameraMode(mode);
    setCameraOpen(true);
    setError(null);
  }

  function addStep() {
    const filled = filledStepsOnLane(activeType);
    if (filled.length >= II1_PROCESS_MAX_STEPS) return;
    pickModeRef.current = "append";
    preferStartRef.current = undefined;
    fileInputRef.current?.click();
  }

  function addType() {
    if (typeCount >= II1_PROCESS_MAX_TYPES) return;
    const next = typeCount;
    setTypeCount(next + 1);
    setActiveType(next);
    setActiveStep(0);
    setFeedLook("triptych");
  }

  function nudgeType(direction: 1 | -1) {
    setActiveType((t) => Math.max(0, Math.min(typeCount - 1, t + direction)));
  }

  function toggleLook() {
    setPlaying(false);
    setFeedLook((prev) => (prev === "triptych" ? "single" : "triptych"));
  }

  function goToStep(index: number) {
    setPlaying(false);
    setActiveStep(Math.max(0, Math.min(stepCount - 1, index)));
  }

  function nudgeStep(direction: 1 | -1) {
    setPlaying(false);
    setActiveStep((s) => Math.max(0, Math.min(stepCount - 1, s + direction)));
  }

  function onStagePointerDown(x: number, y: number) {
    swipeOrigin.current = { x, y };
  }

  function onStagePointerUp(x: number, y: number) {
    const origin = swipeOrigin.current;
    swipeOrigin.current = null;
    if (!origin) return;
    const dx = x - origin.x;
    const dy = y - origin.y;
    if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy)) return;
    swipedRef.current = true;
    nudgeStep(dx < 0 ? 1 : -1);
  }

  function consumeSwipe(): boolean {
    if (!swipedRef.current) return false;
    swipedRef.current = false;
    return true;
  }

  function goNext() {
    if (filledCount === 0) {
      setError("Add at least one photo or video from Library.");
      return;
    }
    setPlaying(false);
    setError(null);
    if (typeCount >= 2) setFeedLook("triptych");
    setComposeStep("caption");
  }

  function goBackToMedia() {
    setError(null);
    setComposeStep("media");
  }

  async function publish() {
    const text = caption.trim();
    if (filledCount === 0) {
      setError("Add at least one cell to the matrix.");
      return;
    }
    if (cadMode === "pick" && !cadProjectId) {
      setError("Pick a vault to attach, or choose None.");
      return;
    }

    const cover =
      cells[cellKey(0, 0)]?.file ||
      cells[cellKey(activeType, activeStep)]?.file ||
      filledCells[0]?.media.file;
    if (!cover) {
      setError("Add media before publishing.");
      return;
    }

    setPublishing(true);
    setError(null);
    try {
      const storedCells = await Promise.all(
        filledCells.map(async (cell) => {
          const kind = cell.media.file.type.startsWith("video/") ? "video" : "photo";
          try {
            const stored = await uploadSessionRef.current.awaitCell(cell.key, cell.media.file);
            const mediaRef =
              stored.mode === "ref" && stored.mediaRef
                ? usableIi1S3MediaRef(stored.mediaRef, viewerUserId ?? undefined)
                : "";
            if (mediaRef) {
              return [cell.key, { mode: "ref" as const, mediaRef, mediaKind: stored.mediaKind }] as const;
            }
            return [
              cell.key,
              {
                mode: "file" as const,
                file: stored.mode === "file" ? stored.file : cell.media.file,
                mediaKind: stored.mediaKind,
              },
            ] as const;
          } catch {
            return [cell.key, { mode: "file" as const, file: cell.media.file, mediaKind: kind }] as const;
          }
        }),
      );
      const uploaded = new Map<
        CellKey,
        { mode: "ref" | "file"; mediaRef?: string; file?: File; mediaKind: "photo" | "video" }
      >();
      for (const [key, stored] of storedCells) {
        uploaded.set(key, stored);
      }

      const form = new FormData();
      form.set("caption", text);
      form.set("visibility", "public");
      form.set("kind", "media");
      form.set("aspect", aspect);
      if (typeCount >= 2) form.set("feedLayout", feedLook);
      if (typeCount >= 2) form.set("collage", collage);
      if (cadMode === "pick" && cadProjectId) form.set("projectId", cadProjectId);
      if (cadMode === "new") form.set("create_cad_vault", "1");
      if (cadSheet.mode === "existing" && cadSheet.sheetKey) {
        form.set("cad_sheet_key", cadSheet.sheetKey);
      }

      const maxStep = Math.max(
        0,
        ...Object.keys(cells).map((k) => Number(k.split("-")[1] ?? 0)),
      );
      const columns = Math.max(stepCount, maxStep + 1);
      const process = Array.from({ length: columns }, (_, s) => ({
        label: "STEP",
      }));
      form.set("process", JSON.stringify(process));

      const coverKey =
        (cells[cellKey(0, 0)] ? cellKey(0, 0) : null) ||
        (cells[cellKey(activeType, activeStep)] ? cellKey(activeType, activeStep) : null) ||
        filledCells[0]?.key;
      const coverStored = coverKey ? uploaded.get(coverKey) : undefined;
      if (coverStored?.mode === "ref" && coverStored.mediaRef) {
        form.set("file_ref", coverStored.mediaRef);
        form.set("file_kind", coverStored.mediaKind);
      } else if (coverStored?.file) {
        form.set("file", coverStored.file);
      } else if (cover) {
        form.set("file", cover);
      }

      for (let s = 0; s < columns; s++) {
        for (let t = 0; t < typeCount; t++) {
          const stored = uploaded.get(cellKey(t, s));
          if (!stored) continue;
          if (stored.mode === "ref" && stored.mediaRef) {
            form.set(`process_cell_ref_${s}_${t}`, stored.mediaRef);
            form.set(`process_cell_kind_${s}_${t}`, stored.mediaKind);
            if (t === 0) {
              form.set(`process_file_ref_${s}`, stored.mediaRef);
              form.set(`process_file_kind_${s}`, stored.mediaKind);
            }
          } else if (stored.file) {
            form.set(`process_cell_${s}_${t}`, stored.file);
            if (t === 0) form.set(`process_file_${s}`, stored.file);
          }
          const packed = serializeIi1StoredFocal(
            cells[cellKey(t, s)]?.focal,
            typeCount >= 2
              ? (cells[cellKey(t, s)]?.focalMatrix ?? II1_FOCAL_DEFAULT)
              : cells[cellKey(t, s)]?.focalMatrix,
          );
          if (packed) form.set(`process_cell_focal_${s}_${t}`, packed);
        }
      }

      const res = await fetch("/api/moments", {
        method: "POST",
        credentials: "include",
        body: form,
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        router.push(ii1WelcomeHref({ tab: "signup", next: "/explore/create" }));
        return;
      }
      if (res.status === 413) {
        throw new Error(
          "This host could not take the upload. Images can be up to 30 MB and videos up to 300 MB when library upload is available.",
        );
      }
      if (!res.ok) {
        const msg =
          (typeof data?.error === "string" && data.error) ||
          (typeof data?.message === "string" && data.message) ||
          "Could not publish";
        throw new Error(msg);
      }
      const momentId =
        data?.moment?.id != null
          ? String(data.moment.id)
          : data?.data?.moment?.id != null
            ? String(data.data.moment.id)
            : data?.id != null
              ? String(data.id)
              : "";
      const postedProjectId =
        data?.moment?.projectId != null
          ? String(data.moment.projectId)
          : data?.moment?.project_id != null
            ? String(data.moment.project_id)
          : data?.data?.moment?.projectId != null
            ? String(data.data.moment.projectId)
            : cadMode === "pick"
              ? cadProjectId
              : "";
      const warnings: string[] = [];
      if ((cadMode === "pick" || cadMode === "new") && cadSheet.file && postedProjectId) {
        try {
          await uploadIi1CadSheet({ projectId: postedProjectId, file: cadSheet.file });
        } catch (err) {
          warnings.push(err instanceof Error ? err.message : "CAD sheet did not upload.");
        }
      } else if ((cadMode === "pick" || cadMode === "new") && cadSheet.file && !postedProjectId) {
        warnings.push("Vault was not ready, so the CAD sheet did not bind.");
      }
      if (momentId && tags.length > 0) {
        try {
          const tagRes = await fetch(`/api/moments/${encodeURIComponent(momentId)}/tags`, {
            method: "PUT",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              tags: tags.map((t) => ({
                userId: t.userId,
                x: t.x,
                y: t.y,
                cellKey: t.cellKey,
              })),
            }),
          });
          if (!tagRes.ok) warnings.push("Tags did not save.");
        } catch {
          warnings.push("Tags did not save.");
        }
      }
      const invitee = inviteHandle.trim().replace(/^@/, "");
      if (momentId && collaborators.length > 0) {
        for (const person of collaborators) {
          try {
            const invRes = await fetch("/api/moments/collab-invites", {
              method: "POST",
              credentials: "include",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                action: "create",
                momentId,
                inviteeHandle: person.handle,
                inviteMode: "collaborator",
              }),
            });
            if (!invRes.ok) warnings.push(`Collaborator @${person.handle} did not send.`);
          } catch {
            warnings.push(`Collaborator @${person.handle} did not send.`);
          }
        }
      }
      if (momentId && invitee) {
        const laneCollab = inviteMode === "lane";
        try {
          const invRes = await fetch("/api/moments/collab-invites", {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "create",
              momentId,
              inviteeHandle: invitee,
              inviteMode: laneCollab ? "lane" : "remake",
              assignedTypeIndex: laneCollab ? inviteLane : undefined,
            }),
          });
          if (!invRes.ok) warnings.push("Invite did not send.");
        } catch {
          warnings.push("Invite did not send.");
        }
      }
      setPosted(true);
      if (warnings.length > 0) {
        setError(`Posted. ${warnings.join(" ")}`);
        setPublishing(false);
      }
      const next =
        typeof window !== "undefined" && window.location.pathname.startsWith("/portfolio")
          ? "/dashboard"
          : momentId
            ? `/explore?posted=${encodeURIComponent(momentId)}`
            : "/explore";
      window.setTimeout(() => {
        router.push(next);
        router.refresh();
      }, warnings.length > 0 ? 1600 : 500);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Publish failed");
      setPublishing(false);
    }
  }

  const stageRatio = II1_ASPECT_RATIO[aspect];
  const onCaption = composeStep === "caption";

  /** Leave create: prefer prior route; fall back to explore when no history. */
  function leaveCreate() {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
      return;
    }
    router.push("/explore");
  }

  function applyCaptureFile(file: File) {
    if (cells[activeKey]) appendFilesToLane(activeType, [file]);
    else setCellMedia(activeType, activeStep, file, { replace: true });
    setCameraOpen(false);
  }

  if (showPhoneCam) {
    return (
      <Ii1PhoneCreateCamera
        open
        aspect={aspect}
        onAspectChange={setAspect}
        onClose={() => {
          if (filledCount > 0) setCameraOpen(false);
          else leaveCreate();
        }}
        onCapture={applyCaptureFile}
        onPickLibrary={(files) => {
          onFilePicked(files);
          setCameraOpen(false);
        }}
      />
    );
  }

  return (
    <section
      className={`ii1-create${onCaption ? " ii1-create--caption" : ""}${
        typeCount >= 2 ? " ii1-create--lanes" : ""
      }`}
      aria-label="Create post"
    >
      <header className="ii1-create__head">
        <div className="ii1-create__bar" role="toolbar" aria-label="Create">
          <button
            type="button"
            className="ii1-create__bar-side"
            onClick={onCaption ? goBackToMedia : leaveCreate}
          >
            {onCaption ? "Back" : "Cancel"}
          </button>
          <h1 className="ii1-create__title">{onCaption ? "Caption" : "New post"}</h1>
          {onCaption ? (
            <button
              type="button"
              className="ii1-create__bar-next"
              onClick={() => void publish()}
              disabled={posted || publishing}
            >
              {posted ? "Done" : publishing ? "…" : "Post"}
            </button>
          ) : (
            <button
              type="button"
              className="ii1-create__bar-next"
              onClick={goNext}
              disabled={posted || publishing}
            >
              Next
            </button>
          )}
        </div>
        <h1 className="ii1-create__title ii1-create__title--desk">
          {onCaption ? "Caption" : "New post"}
        </h1>
        <p className="ii1-create__lede">
          {onCaption
            ? "Tag faces, then Post."
            : phoneCreate
              ? "Camera first. Library when you need it."
              : "Library, frame, then Next."}
        </p>
      </header>

      <div className="ii1-create__composer">
        <div className="ii1-create__board" aria-label="Process preview">
          {canMatrixLook ? (
            <button
              type="button"
              className="ii1-post__look ii1-create__look"
              aria-pressed={showMatrixLook}
              aria-label={showMatrixLook ? "Show 1" : "Show 3"}
              title={showMatrixLook ? "Show 1" : "Show 3"}
              onClick={toggleLook}
            >
              {showMatrixLook ? "3" : "1"}
            </button>
          ) : null}
          <Ii1ProcessMatrix
            stamps={stamps}
            stepIndex={activeStep}
            typeIndex={activeType}
            playing={playing}
            canAddProcess={!onCaption}
            look={showMatrixLook ? "matrix" : "single"}
            laneCount={typeCount}
            onSelectStep={goToStep}
            onSelectType={setActiveType}
            onSelectCell={(step, type) => {
              setPlaying(false);
              setActiveStep(step);
              setActiveType(type);
            }}
            onNudgeStep={nudgeStep}
            onNudgeType={nudgeType}
            onTogglePlay={() => setPlaying((p) => !p)}
            onAddStep={!onCaption ? addStep : undefined}
            onAddType={!onCaption ? addType : undefined}
            onFillEmptyCell={
              !onCaption
                ? (step, type) => pickEmptyCell(type, step)
                : undefined
            }
          >
            <div
              className={`ii1-create__stage-card${ii1AspectIsWide(aspect) ? " ii1-create__stage-card--wide" : ""}${
                showMatrixLook ? " is-triptych" : ""
              }`}
              style={{ aspectRatio: stageRatio }}
              onPointerDown={(e) => {
                if (e.pointerType === "mouse" && e.button !== 0) return;
                onStagePointerDown(e.clientX, e.clientY);
              }}
              onPointerUp={(e) => onStagePointerUp(e.clientX, e.clientY)}
              onPointerCancel={() => {
                swipeOrigin.current = null;
              }}
            >
              {showMatrixLook ? (
                <div className="ii1-create__triptych">
                  <Ii1TriptychStage
                    cells={triptychCells}
                    aspect={aspect}
                    activeLane={activeType}
                    keepEmpty={false}
                    collage={collage}
                    mediaFit="cover"
                    inheritLookFocal={false}
                    frameEditable={!onCaption}
                    onFocalChange={!onCaption ? (t, next) => setCellFocal(t, next, "matrix") : undefined}
                    stepIndex={activeStep}
                    tags={tags}
                    onTagsChange={onCaption ? setTags : undefined}
                    excludeUserId={viewerUserId}
                    taggable={onCaption}
                    onSelectLane={(t) => {
                      if (consumeSwipe()) return;
                      setActiveType(t);
                    }}
                  />
                </div>
              ) : activeCell ? (
                <div className="ii1-create__focal" aria-label="Current moment">
                  {onCaption ? (
                    <Ii1PhotoTagOverlay
                      tags={tags}
                      cellKey={activeKey}
                      onChange={setTags}
                      excludeUserId={viewerUserId}
                    >
                      <Ii1FrameMedia
                        url={activeCell.previewUrl}
                        mediaKind={activeCell.file.type.startsWith("video/") ? "video" : "image"}
                        className="ii1-create__focal-media"
                        focal={activeCell.focal}
                      />
                    </Ii1PhotoTagOverlay>
                  ) : (
                    <Ii1FrameMedia
                      url={activeCell.previewUrl}
                      mediaKind={activeCell.file.type.startsWith("video/") ? "video" : "image"}
                      className="ii1-create__focal-media"
                      focal={activeCell.focal}
                      editable
                      onFocalChange={(next) => setCellFocal(activeType, next, "single")}
                    />
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  className="ii1-create__focal ii1-create__focal--empty"
                  onClick={() => {
                    if (consumeSwipe()) return;
                    pickForActive();
                  }}
                >
                  <span className="ii1-create__focal-copy">
                    Camera or Library
                    <small>Tap to add</small>
                  </span>
                </button>
              )}
            </div>
          </Ii1ProcessMatrix>
        </div>

        <div className="ii1-create__side">
          <p className="ii1-create__status">
            {canMatrixLook
              ? `Moment ${activeStep + 1} of ${stepCount} · ${typeCount} lanes · ${
                  showMatrixLook ? "3" : "1"
                }${filledCount > 0 ? ` · ${filledCount} filled` : ""}`
              : `Moment ${activeStep + 1} of ${stepCount}${filledCount > 0 ? ` · ${filledCount} filled` : ""}`}
          </p>
          {!onCaption && showMatrixLook && filledAtStep >= 2 ? (
            <div className="ii1-create__frames" role="group" aria-label="Frame layout">
              {collageOptionsForCount(filledAtStep).map((opt) => {
                const active = isCollageOptionActive(collage, opt.id, filledAtStep);
                const ticks = filledAtStep === 2 ? 2 : 3;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    className={`ii1-create__frame${active ? " is-active" : ""}`}
                    aria-pressed={active}
                    title={opt.hint}
                    onClick={() => setCollage(opt.id)}
                  >
                    <span
                      className={`ii1-create__frame-preview ii1-create__frame-preview--${
                        filledAtStep === 2 && (opt.preview === "row" || opt.preview === "col")
                          ? `${opt.preview}-2`
                          : opt.preview
                      }`}
                      aria-hidden
                    >
                      {Array.from({ length: ticks }, (_, i) => (
                        <i key={i} />
                      ))}
                    </span>
                    <span className="ii1-create__frame-label">{opt.label}</span>
                  </button>
                );
              })}
            </div>
          ) : null}

          {!onCaption && activeCell ? (
            <p className="ii1-create__frame-hint">Drag or pinch to frame.</p>
          ) : null}

          {!onCaption ? (
            <>
          <div className="ii1-create__capture-row ii1-create__capture-row--desk">
            <button
              type="button"
              className="ii1-create__capture-btn ii1-create__capture-btn--library"
              onClick={pickForActive}
            >
              Library
            </button>
            <button
              type="button"
              className="ii1-create__capture-btn"
              onClick={() => openCamera("photo")}
            >
              Camera
            </button>
            <button
              type="button"
              className="ii1-create__capture-btn"
              onClick={() => openCamera("video")}
            >
              Video
            </button>
            {activeCell ? (
              <button
                type="button"
                className="ii1-create__capture-btn ii1-create__capture-btn--ghost"
                onClick={() => clearCell(activeType, activeStep)}
              >
                Clear cell
              </button>
            ) : null}
          </div>

          <fieldset className="ii1-create__fieldset">
            <legend>Frame</legend>
            <div className="ii1-create__ratios" role="radiogroup" aria-label="Frame ratio">
              {II1_ASPECT_OPTIONS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  role="radio"
                  aria-checked={aspect === option.id}
                  className={`ii1-create__ratio${aspect === option.id ? " is-active" : ""}`}
                  onClick={() => setAspect(option.id)}
                >
                  <span className="ii1-create__ratio-frame" style={{ aspectRatio: option.css }} />
                  <span>{option.ratio}</span>
                </button>
              ))}
            </div>
          </fieldset>

          <p className="ii1-create__hint">Frame locks at publish.</p>

          {error ? <p className="ii1-profile__error">{error}</p> : null}
            </>
          ) : (
            <>
          <label className="ii1-create__field">
            <span>Caption (optional)</span>
            <textarea
              rows={3}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Write a caption."
            />
          </label>

          <p className="ii1-create__hint">
            Tap a person on the photo to pin them. Search who it is. Separate from collaborators and
            from a lane (T2 / T3).
          </p>

          <fieldset className="ii1-create__fieldset">
            <legend>Collaborators</legend>
            <p className="ii1-create__hint">
              They share this post on their profile and can add to the process. Separate from tags
              (credits) and from a lane (T2 / T3).
            </p>
            <Ii1TagPeopleField
              value={collaborators}
              onChange={setCollaborators}
              excludeUserId={viewerUserId}
              disabled={publishing || posted}
              label="Add collaborators"
              placeholder="Search @handle to collab"
            />
          </fieldset>

          <fieldset className="ii1-create__fieldset">
            <legend>CAD</legend>
            {cadAllowed === true ? (
              <>
                <p className="ii1-create__hint">
                  Attach a vault. Versions are seals on that vault, not files in this post. Restore
                  any seal from History. Photos and video stay on the filmstrip.
                </p>
                <div className="ii1-collab-invite__modes">
                  <button
                    type="button"
                    className={`ii1-create__chip${cadMode === "off" ? " is-active" : ""}`}
                    onClick={() => setCadMode("off")}
                    disabled={publishing || posted}
                  >
                    None
                  </button>
                  <button
                    type="button"
                    className={`ii1-create__chip${cadMode === "pick" ? " is-active" : ""}`}
                    onClick={() => {
                      setCadMode("pick");
                      setCadSheet({
                        mode: cadVaults.length > 0 ? "existing" : "upload",
                        sheetKey: "",
                        file: null,
                      });
                    }}
                    disabled={publishing || posted || cadVaults.length === 0}
                  >
                    Existing vault
                  </button>
                  <button
                    type="button"
                    className={`ii1-create__chip${cadMode === "new" ? " is-active" : ""}`}
                    onClick={() => {
                      setCadMode("new");
                      setCadSheet({ mode: "upload", sheetKey: "", file: null });
                    }}
                    disabled={publishing || posted}
                  >
                    New vault
                  </button>
                </div>
                {cadMode === "pick" ? (
                  <label className="ii1-create__field">
                    <span>Vault</span>
                    <select
                      className="ii1-collab-invite__input"
                      value={cadProjectId}
                      onChange={(e) => setCadProjectId(e.target.value)}
                      disabled={publishing || posted}
                    >
                      {cadVaults.map((vault) => (
                        <option key={vault.id} value={vault.id}>
                          {vault.title}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : null}
                {cadMode === "new" ? (
                  <p className="ii1-create__hint">
                    Creates a vault for this post, then binds the sheet you upload. This does not
                    Land geometry.
                  </p>
                ) : null}
                {cadMode === "pick" || cadMode === "new" ? (
                  <Ii1CadSheetPanel
                    vaultId={cadMode === "pick" ? cadProjectId || null : null}
                    isNewVault={cadMode === "new"}
                    disabled={publishing || posted}
                    value={cadSheet}
                    onChange={setCadSheet}
                  />
                ) : null}
              </>
            ) : (
              <a className="ii1-create__chip ii1-create__cad-subscribe" href={cadCheckout}>
                CAD Subscribe
              </a>
            )}
          </fieldset>

          <fieldset className="ii1-create__fieldset">
            <legend>Lane invite (optional)</legend>
            <p className="ii1-create__hint">
              A friend owns T2 or T3 on this post. They accept from Explore, then only they add
              moments on that lane. Remake gives them their own copy.
            </p>
            <div className="ii1-collab-invite__modes">
              <button
                type="button"
                className={`ii1-create__chip${inviteMode === "lane" ? " is-active" : ""}`}
                onClick={() => setInviteMode("lane")}
              >
                Lane
              </button>
              <button
                type="button"
                className={`ii1-create__chip${inviteMode === "remake" ? " is-active" : ""}`}
                onClick={() => setInviteMode("remake")}
              >
                Remake
              </button>
            </div>
            {inviteMode === "lane" ? (
              <div className="ii1-collab-invite__lanes">
                <label className="ii1-collab-invite__lane-opt">
                  <input
                    type="radio"
                    name="create-invite-lane"
                    checked={inviteLane === 1}
                    onChange={() => setInviteLane(1)}
                  />
                  Lane T2
                </label>
                <label className="ii1-collab-invite__lane-opt">
                  <input
                    type="radio"
                    name="create-invite-lane"
                    checked={inviteLane === 2}
                    onChange={() => setInviteLane(2)}
                  />
                  Lane T3
                </label>
              </div>
            ) : null}
            <input
              className="ii1-collab-invite__input"
              value={inviteHandle}
              onChange={(e) => setInviteHandle(e.target.value)}
              placeholder="@handle"
              aria-label="Invite handle"
              autoCapitalize="none"
              autoCorrect="off"
              disabled={publishing || posted}
            />
          </fieldset>

          <p className="ii1-create__hint">
            {uploadPending > 0 ? `Uploading ${uploadPending}…` : "Ready to Post."}
          </p>

          {error ? <p className="ii1-profile__error">{error}</p> : null}
            </>
          )}
        </div>
      </div>

      {!onCaption && !phoneCreate ? (
        <div className="ii1-create__library-dock">
          <div className="ii1-create__capture-row ii1-create__capture-row--phone">
            <button
              type="button"
              className="ii1-create__capture-btn ii1-create__capture-btn--primary"
              onClick={() => openCamera("photo")}
            >
              Camera
            </button>
            <button
              type="button"
              className="ii1-create__capture-btn"
              onClick={() => openCamera("video")}
            >
              Video
            </button>
            <button
              type="button"
              className="ii1-create__capture-btn ii1-create__capture-btn--library"
              onClick={pickForActive}
            >
              Library
            </button>
            {activeCell ? (
              <button
                type="button"
                className="ii1-create__capture-btn ii1-create__capture-btn--ghost"
                onClick={() => clearCell(activeType, activeStep)}
              >
                Clear
              </button>
            ) : null}
          </div>
          <p className="ii1-create__library-dock-hint">
            Camera clips max 60s. Library up to 20 files.
          </p>
        </div>
      ) : null}

      {!onCaption && phoneCreate ? (
        <div className="ii1-create__library-dock ii1-create__library-dock--phone-return">
          <button
            type="button"
            className="ii1-create__capture-btn ii1-create__capture-btn--primary"
            onClick={() => {
              setCameraMode("photo");
              setCameraOpen(true);
            }}
          >
            Camera
          </button>
          <button type="button" className="ii1-create__capture-btn" onClick={pickForActive}>
            Library
          </button>
        </div>
      ) : null}

      <div className="ii1-create__actions">
        {onCaption ? (
          <>
            <button
              type="button"
              className="ii1-create__publish"
              onClick={() => void publish()}
              disabled={posted || publishing}
            >
              {posted
                ? "Posted · opening feed…"
                : publishing && uploadPending > 0
                  ? "Uploading…"
                  : publishing
                    ? "Posting…"
                    : "Post"}
            </button>
            <button type="button" className="ii1-create__cancel" onClick={goBackToMedia}>
              Back
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              className="ii1-create__publish"
              onClick={goNext}
              disabled={posted || publishing}
            >
              Next
            </button>
            <button
              type="button"
              className="ii1-create__cancel"
              onClick={leaveCreate}
            >
              Cancel
            </button>
          </>
        )}
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept={II1_PROCESS_MEDIA_ACCEPT}
        multiple
        className="ii1-create__file"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => onFilePicked(e.target.files)}
      />

      <Ii1CameraCapture
        open={!phoneCreate && cameraOpen}
        mode={cameraMode}
        aspect={aspect}
        onClose={() => setCameraOpen(false)}
        onCapture={(file) => {
          if (!file) return;
          applyCaptureFile(file);
        }}
      />
    </section>
  );
}
