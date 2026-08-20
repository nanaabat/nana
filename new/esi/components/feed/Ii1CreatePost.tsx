"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Ii1CameraCapture, type Ii1CameraMode } from "@/components/feed/Ii1CameraCapture";
import { Ii1TagPeopleField, type TagDraft } from "@/components/feed/Ii1TagPeopleField";
import {
  assignIi1LaneSlots,
  formatIi1ProcessMediaHint,
  II1_PROCESS_MEDIA_ACCEPT,
  takeIi1LaneFiles,
  validateIi1ProcessFile,
} from "@/lib/media/ii1-process-media";
import { uploadIi1ProcessMedia } from "@/lib/media/ii1-s3-upload-client";
import {
  II1_PROCESS_MAX_STEPS,
  II1_PROCESS_MAX_TYPES,
  type Ii1Aspect,
} from "@/lib/morpho/post-formats";
import { pickTriptychLayout } from "@/lib/morpho/triptych-layout";

type CellKey = `${number}-${number}`;

type CellMedia = {
  file: File;
  previewUrl: string;
};

function cellKey(typeIndex: number, stepIndex: number): CellKey {
  return `${typeIndex}-${stepIndex}`;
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
  const [posted, setPosted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [tags, setTags] = useState<TagDraft[]>([]);
  const [inviteHandle, setInviteHandle] = useState("");
  const [inviteMode, setInviteMode] = useState<"lane" | "remake">("lane");
  const [inviteLane, setInviteLane] = useState<1 | 2>(1);
  const [composeStep, setComposeStep] = useState<"media" | "caption">("media");
  const [playing, setPlaying] = useState(false);
  const swipeOrigin = useRef<{ x: number; y: number } | null>(null);
  const swipedRef = useRef(false);

  const activeKey = cellKey(activeType, activeStep);
  const activeCell = cells[activeKey];
  const filledCount = useMemo(() => Object.keys(cells).length, [cells]);
  const showTriptych = typeCount >= 2;
  const feedLayout = showTriptych ? "triptych" : "single";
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
    return () => {
      for (const cell of Object.values(cells)) {
        if (cell?.previewUrl) URL.revokeObjectURL(cell.previewUrl);
      }
    };
    // Only on unmount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!playing) return;
    if (stepCount < 2) {
      setPlaying(false);
      return;
    }
    const id = window.setInterval(() => {
      setActiveStep((s) => (s + 1) % stepCount);
    }, 900);
    return () => window.clearInterval(id);
  }, [playing, stepCount]);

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

  function clearCell(typeIndex: number, stepIndex: number) {
    const key = cellKey(typeIndex, stepIndex);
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
    if (next + 1 >= II1_PROCESS_MAX_TYPES) setInviteMode("remake");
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
    setComposeStep("caption");
  }

  function goBackToMedia() {
    setError(null);
    setComposeStep("media");
  }

  function renderCellMedia(media: CellMedia, className: string) {
    if (media.file.type.startsWith("video/")) {
      return <video src={media.previewUrl} className={className} muted playsInline />;
    }
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={media.previewUrl} alt="" className={className} />;
  }

  async function publish() {
    const text = caption.trim();
    if (!text) {
      setError("Caption is required");
      return;
    }
    if (filledCount === 0) {
      setError("Add at least one cell to the matrix.");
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
      const batchId = crypto.randomUUID();
      const uploaded = new Map<
        CellKey,
        { mode: "ref" | "file"; mediaRef?: string; file?: File; mediaKind: "photo" | "video" }
      >();
      for (const cell of filledCells) {
        const stored = await uploadIi1ProcessMedia(cell.media.file, batchId);
        uploaded.set(cell.key, stored.mode === "ref"
          ? { mode: "ref", mediaRef: stored.mediaRef, mediaKind: stored.mediaKind }
          : { mode: "file", file: stored.file, mediaKind: stored.mediaKind });
      }

      const form = new FormData();
      form.set("caption", text);
      form.set("visibility", "public");
      form.set("kind", "media");
      if (typeCount >= 2) form.set("feedLayout", feedLayout);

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
        }
      }

      const res = await fetch("/api/moments", {
        method: "POST",
        credentials: "include",
        body: form,
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        router.push("/login?next=/explore/create");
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
      const warnings: string[] = [];
      if (momentId && tags.length > 0) {
        try {
          const tagRes = await fetch(`/api/moments/${encodeURIComponent(momentId)}/tags`, {
            method: "PUT",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ taggedUserIds: tags.map((t) => t.userId) }),
          });
          if (!tagRes.ok) warnings.push("Tags did not save.");
        } catch {
          warnings.push("Tags did not save.");
        }
      }
      const invitee = inviteHandle.trim().replace(/^@/, "");
      if (momentId && invitee) {
        const laneCollab = inviteMode === "lane" && typeCount < 3;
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

  const stageRatio =
    aspect === "portrait" ? "4 / 5" : aspect === "story" ? "9 / 16" : "16 / 9";
  const triptychLayout = pickTriptychLayout(typeCount);
  const canPlay = stepCount > 1;
  const onCaption = composeStep === "caption";

  return (
    <section
      className={`ii1-create${onCaption ? " ii1-create--caption" : ""}`}
      aria-label="Create post"
    >
      <header className="ii1-create__head">
        <h1 className="ii1-create__title">{onCaption ? "Caption" : "New post"}</h1>
        <p className="ii1-create__lede">
          {onCaption
            ? "This is how the post plays on the feed. Scrub the lane, then write a caption and share."
            : "Pick from Library like Instagram. Review one moment at a time. Swipe or play to scrub the lane. Extra lanes become the triptych."}
        </p>
      </header>

      <div className="ii1-create__composer">
        {!onCaption ? (
        <div className="ii1-create__library-dock">
          <button
            type="button"
            className="ii1-create__library-primary"
            onClick={pickForActive}
          >
            Library
          </button>
          <p className="ii1-create__library-dock-hint">
            Select all 20 at once, or one at a time. {formatIi1ProcessMediaHint()}.
          </p>
          <div className="ii1-create__capture-row ii1-create__capture-row--phone">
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
        </div>
        ) : null}

        <div className="ii1-create__board" aria-label="Process preview">
          <aside className="ii1-create__t-rail" aria-label="Lanes">
            {Array.from({ length: typeCount }, (_, t) => (
              <button
                key={`lane-${t}`}
                type="button"
                className={`ii1-create__t-dot${t === activeType ? " is-active" : ""}`}
                aria-label={`Lane ${t + 1}`}
                aria-current={t === activeType ? "true" : undefined}
                onClick={() => setActiveType(t)}
              />
            ))}
            {!onCaption ? (
            <button
              type="button"
              className="ii1-create__axis-add"
              onClick={addType}
              disabled={typeCount >= II1_PROCESS_MAX_TYPES}
              aria-label="Add lane"
              title={
                typeCount >= II1_PROCESS_MAX_TYPES
                  ? `Max ${II1_PROCESS_MAX_TYPES} lanes`
                  : "Add a lane. That is when the feed becomes a triptych."
              }
            >
              +
            </button>
            ) : null}
          </aside>

          <div className="ii1-create__stage-wrap">
            <div
              className={`ii1-create__stage-card ii1-create__stage-card--${aspect}${
                showTriptych ? " is-triptych" : ""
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
              {showTriptych ? (
                <div
                  className={`ii1-triptych ii1-triptych--${triptychLayout} ii1-create__triptych`}
                  role="group"
                  aria-label="Lanes at this moment"
                >
                  {Array.from({ length: typeCount }, (_, t) => {
                    const media = cells[cellKey(t, activeStep)];
                    const on = t === activeType;
                    return (
                      <button
                        key={`t-${t}`}
                        type="button"
                        className={`ii1-triptych__pane${on ? " is-active" : ""}${
                          media ? "" : " is-empty"
                        }`}
                        onClick={() => {
                          if (consumeSwipe()) return;
                          setActiveType(t);
                          if (!media && !onCaption) pickEmptyCell(t, activeStep);
                        }}
                        aria-label={
                          media
                            ? `Lane ${t + 1}, moment ${activeStep + 1}`
                            : `Add media · lane ${t + 1}, moment ${activeStep + 1}`
                        }
                      >
                        {media ? (
                          renderCellMedia(media, "ii1-triptych__media")
                        ) : (
                          <span className="ii1-create__collage-empty">+</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              ) : activeCell ? (
                <div className="ii1-create__focal" aria-label="Current moment">
                  {renderCellMedia(activeCell, "ii1-create__focal-media")}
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
                    Open Library
                    <small>Pick 1 to 20. Then swipe or play to scrub, one at a time.</small>
                  </span>
                </button>
              )}
            </div>

            <div className="ii1-create__s-bar">
              <p className="ii1-create__meta" aria-live="polite">
                {activeStep + 1}
                <span>/</span>
                {stepCount}
              </p>
              <div className="ii1-create__s-row">
                {canPlay ? (
                  <button
                    type="button"
                    className="ii1-process__play ii1-create__play"
                    aria-pressed={playing}
                    aria-label={playing ? "Pause" : "Play"}
                    title={playing ? "Pause" : "Play"}
                    onClick={() => setPlaying((p) => !p)}
                  >
                    <span aria-hidden>{playing ? "❚❚" : "▶"}</span>
                  </button>
                ) : null}
                <div className="ii1-create__s-stack" role="list" aria-label="Moments">
                  {Array.from({ length: stepCount }, (_, s) => {
                    const media = cells[cellKey(activeType, s)];
                    const on = s === activeStep;
                    return (
                      <button
                        key={`s-${s}`}
                        type="button"
                        role="listitem"
                        className={`ii1-create__s-cell${on ? " is-active" : ""}${
                          media ? "" : " is-empty"
                        }`}
                        onClick={() => {
                          goToStep(s);
                          if (!media) pickEmptyCell(activeType, s);
                        }}
                        aria-label={media ? `Moment ${s + 1}` : `Fill moment ${s + 1}`}
                        aria-current={on ? "true" : undefined}
                      >
                        {media ? renderCellMedia(media, "ii1-create__s-thumb") : null}
                      </button>
                    );
                  })}
                </div>
            {!onCaption ? (
            <button
              type="button"
              className="ii1-create__axis-add ii1-create__axis-add--s"
              onClick={addStep}
              disabled={filledStepsOnLane(activeType).length >= II1_PROCESS_MAX_STEPS}
              aria-label="Add next moment"
              title={
                filledStepsOnLane(activeType).length >= II1_PROCESS_MAX_STEPS
                  ? `Max ${II1_PROCESS_MAX_STEPS} moments`
                  : "Add after the last moment on this lane"
              }
            >
                  +
                </button>
            ) : null}
              </div>
            </div>
          </div>
        </div>

        <div className="ii1-create__side">
          <p className="ii1-create__status">
            {showTriptych
              ? `Moment ${activeStep + 1} of ${stepCount} · ${typeCount} lanes`
              : `Moment ${activeStep + 1} of ${stepCount}`}
            {filledCount > 0 ? ` · ${filledCount} in lane` : ""}
          </p>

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
            <legend>Aspect</legend>
            <div className="ii1-create__chips">
              {(
                [
                  { id: "portrait", label: "Portrait", ratio: "4:5" },
                  { id: "landscape", label: "Landscape", ratio: "16:9" },
                  { id: "story", label: "Story", ratio: "9:16" },
                ] as const
              ).map((a) => (
                <button
                  key={a.id}
                  type="button"
                  className={`ii1-create__chip${aspect === a.id ? " is-active" : ""}`}
                  onClick={() => setAspect(a.id)}
                >
                  {a.label}
                  <span>{a.ratio}</span>
                </button>
              ))}
            </div>
          </fieldset>

          <p className="ii1-create__hint">
            Tap an empty cell to fill that hole. Bottom + adds after the last moment on this lane.
            Left + adds a lane, and that is when the stage becomes a triptych. {formatIi1ProcessMediaHint()}.
          </p>

          {error ? <p className="ii1-profile__error">{error}</p> : null}

          <div className="ii1-create__actions">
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
              onClick={() => router.push("/explore")}
            >
              Cancel
            </button>
          </div>
            </>
          ) : (
            <>
          <label className="ii1-create__field">
            <span>Caption</span>
            <textarea
              rows={3}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="What should people scrub through?"
            />
          </label>

          <Ii1TagPeopleField
            value={tags}
            onChange={setTags}
            excludeUserId={viewerUserId}
            disabled={publishing || posted}
          />

          <fieldset className="ii1-create__fieldset">
            <legend>Invite (optional)</legend>
            <p className="ii1-create__hint">
              Lane collab lets a friend fill T2 or T3. Remake gives them their own copy. Tags above
              are credits only.
            </p>
            <div className="ii1-collab-invite__modes">
              <button
                type="button"
                className={`ii1-create__chip${inviteMode === "lane" ? " is-active" : ""}`}
                disabled={typeCount >= II1_PROCESS_MAX_TYPES}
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
            {typeCount >= II1_PROCESS_MAX_TYPES ? (
              <p className="ii1-create__hint">This matrix already has three lanes. Invite as remake.</p>
            ) : null}
            {inviteMode === "lane" && typeCount < II1_PROCESS_MAX_TYPES ? (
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
            Tap an empty cell to fill it. Bottom + adds after the last moment on this lane.
          </p>

          {error ? <p className="ii1-profile__error">{error}</p> : null}

          <div className="ii1-create__actions">
            <button
              type="button"
              className="ii1-create__publish"
              onClick={() => void publish()}
              disabled={posted || publishing}
            >
              {posted ? "Posted · opening feed…" : publishing ? "Publishing…" : "Share to II.I"}
            </button>
            <button type="button" className="ii1-create__cancel" onClick={goBackToMedia}>
              Back
            </button>
          </div>
            </>
          )}
        </div>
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
        open={cameraOpen}
        mode={cameraMode}
        onClose={() => setCameraOpen(false)}
        onCapture={(file) => {
          if (!file) return;
          if (cells[activeKey]) appendFilesToLane(activeType, [file]);
          else setCellMedia(activeType, activeStep, file, { replace: true });
        }}
      />
    </section>
  );
}
