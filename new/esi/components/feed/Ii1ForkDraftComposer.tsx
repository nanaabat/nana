"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Ii1FrameMedia } from "@/components/feed/Ii1FrameMedia";
import { Ii1ProcessMatrix } from "@/components/feed/Ii1ProcessMatrix";
import { Ii1TriptychStage } from "@/components/feed/Ii1TriptychStage";
import { apiErrorMessage, readJsonResponse } from "@/lib/api/read-json-response";
import { ii1ForkDraftCaption, parseIi1ForkParentHandle } from "@/lib/ii1/fork-copy";
import { mainProfileHref } from "@/lib/ii1/line-profile";
import {
  II1_PROCESS_MEDIA_ACCEPT,
  takeIi1LaneFiles,
  validateIi1ProcessFile,
} from "@/lib/media/ii1-process-media";
import { uploadIi1ProcessMedia } from "@/lib/media/ii1-s3-upload-client";
import { resolveMomentMediaRef } from "@/lib/media/moment-media-ref";
import { processStampsToIi1 } from "@/lib/morpho/moment-to-ii1";
import {
  II1_ASPECT_RATIO,
  II1_PROCESS_MAX_STEPS,
  II1_PROCESS_MAX_TYPES,
  cellAt,
  filledStepIndicesOnType,
  highestFilledTypeIndex,
  normalizeIi1Aspect,
  processTypeCount,
  type Ii1Aspect,
  type Ii1ProcessStamp,
} from "@/lib/morpho/post-formats";
import { triptychCellsAtStep } from "@/lib/morpho/triptych-layout";
import type { ProcessStampRecord, ProfileMoment } from "@/types/profile";

type ForkParentPreview = {
  id: string;
  handle?: string;
  displayName?: string;
  caption?: string;
  avatarUrl?: string;
};

type DraftLoad = {
  moment: ProfileMoment;
  forkParent: ForkParentPreview | null;
};

type ProcessAppendAxis = "x" | "y" | "cell";

function mapStamps(moment: ProfileMoment): Ii1ProcessStamp[] {
  const mediaUrl = resolveMomentMediaRef(moment.mediaUrl) ?? "";
  const mediaKind = moment.mediaKind === "video" ? "video" : "image";
  const fromDb = processStampsToIi1(moment.id, moment.processStamps, {
    url: mediaUrl,
    mediaKind,
    label: "COMPLETE",
    kind: moment.kind,
  });
  if (fromDb.length > 0) return fromDb;
  if (!mediaUrl) return [];
  // Plain photo/video fork: seed one board cell so + can grow the process.
  return processStampsToIi1(
    moment.id,
    [
      {
        id: `${moment.id}-seed`,
        label: "COMPLETE",
        sortOrder: 0,
        faceMediaUrl: mediaUrl,
        faceMediaKind: mediaKind === "video" ? "video" : "photo",
        options: [
          {
            id: `${moment.id}-seed-o0`,
            label: "COMPLETE",
            mediaUrl,
            mediaKind: mediaKind === "video" ? "video" : "photo",
            sortOrder: 0,
          },
        ],
      } satisfies ProcessStampRecord,
    ],
    { url: mediaUrl, mediaKind, label: "COMPLETE" },
  );
}

export function Ii1ForkDraftComposer({
  draftId,
  viewerUserId,
}: {
  draftId: string;
  viewerUserId: string;
}) {
  const router = useRouter();
  const processFileRef = useRef<HTMLInputElement | null>(null);
  const processAppendAxisRef = useRef<ProcessAppendAxis>("x");
  const fillTargetRef = useRef<{ step: number; type: number } | null>(null);
  const swipeOrigin = useRef<{ x: number; y: number } | null>(null);

  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState<DraftLoad | null>(null);
  const [stamps, setStamps] = useState<Ii1ProcessStamp[]>([]);
  const [caption, setCaption] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [processError, setProcessError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"save" | "post" | null>(null);
  const [continuingProcess, setContinuingProcess] = useState(false);
  const [posted, setPosted] = useState(false);
  const [activeStep, setActiveStep] = useState(0);
  const [activeType, setActiveType] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [feedLook, setFeedLook] = useState<"single" | "triptych">("single");

  const loadDraft = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/moments/${encodeURIComponent(draftId)}`, {
        credentials: "include",
      });
      const data = await readJsonResponse(res);
      if (!res.ok) {
        throw new Error(apiErrorMessage(data, "Could not load fork draft"));
      }
      const moment = data.moment as ProfileMoment | undefined;
      if (!moment?.id || moment.userId !== viewerUserId) {
        throw new Error("Fork draft not found");
      }
      if (!moment.forkParentMomentId) {
        throw new Error("This post is not a fork draft");
      }
      const forkParent = (data.forkParent as ForkParentPreview | null | undefined) ?? null;
      const mapped = mapStamps(moment);
      setDraft({ moment, forkParent });
      setStamps(mapped);
      setCaption(
        ii1ForkDraftCaption({
          momentCaption: moment.caption,
          parentCaption: forkParent?.caption,
        }),
      );
      setActiveStep(Math.max(0, mapped.length - 1));
      setActiveType(Math.max(0, highestFilledTypeIndex(mapped)));
      const types = processTypeCount(mapped);
      setFeedLook(types >= 2 || moment.feedLayout === "triptych" ? "triptych" : "single");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load fork draft");
      setDraft(null);
    } finally {
      setLoading(false);
    }
  }, [draftId, viewerUserId]);

  useEffect(() => {
    void loadDraft();
  }, [loadDraft]);

  const typeCount = Math.max(1, processTypeCount(stamps));
  const stepCount = Math.max(1, stamps.length);
  const safeStep = Math.min(activeStep, stepCount - 1);
  const safeType = Math.min(activeType, typeCount - 1);
  const canMatrixLook = typeCount >= 2;
  const showMatrixLook = canMatrixLook && feedLook === "triptych";
  const activeCell = cellAt(stamps, safeStep, safeType);
  const triptychCells = useMemo(
    () => triptychCellsAtStep(stamps, safeStep, typeCount),
    [stamps, safeStep, typeCount],
  );

  function openAddChooser(axis: ProcessAppendAxis, cell?: { step: number; type: number }) {
    if (posted || continuingProcess) return;
    processAppendAxisRef.current = axis;
    fillTargetRef.current = cell ?? null;
    setProcessError(null);
    if (processFileRef.current) processFileRef.current.value = "";
    processFileRef.current?.click();
  }

  async function onProcessFilePicked(picked: FileList | File | null) {
    const files = picked instanceof File ? [picked] : Array.from(picked ?? []);
    if (files.length === 0) {
      fillTargetRef.current = null;
      if (processFileRef.current) processFileRef.current.value = "";
      return;
    }
    const axis = processAppendAxisRef.current;
    const fillTarget = fillTargetRef.current;
    setProcessError(null);

    const alreadyOnLane =
      axis === "y" ? 0 : filledStepIndicesOnType(stamps, fillTarget?.type ?? safeType).length;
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
    const taken = takeIi1LaneFiles(valid, alreadyOnLane);
    if (taken.kept.length === 0) {
      setProcessError(
        alreadyOnLane >= II1_PROCESS_MAX_STEPS
          ? `This lane already has ${II1_PROCESS_MAX_STEPS} moments`
          : firstInvalid || "Pick a photo or video from your library",
      );
      if (processFileRef.current) processFileRef.current.value = "";
      return;
    }
    if (taken.skipped > 0 || skippedInvalid > 0) {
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
      setProcessError(notes.join(" "));
    }

    setContinuingProcess(true);
    const inheritUrl = resolveMomentMediaRef(draft?.moment.mediaUrl) ?? "";
    const inheritKind = draft?.moment.mediaKind === "video" ? "video" : "image";
    try {
      const form = new FormData();
      form.set("axis", axis);
      const uploaded = await Promise.all(
        taken.kept.map((file) => uploadIi1ProcessMedia(file, draftId)),
      );
      uploaded.forEach((item, i) => {
        if (item.mode === "ref") {
          form.set(`process_file_ref_${i}`, item.mediaRef);
          form.set(`process_file_kind_${i}`, item.mediaKind);
        } else {
          form.set(`process_file_${i}`, item.file);
        }
      });

      if (axis === "cell" && fillTarget) {
        form.set("stepIndex", String(fillTarget.step));
        form.set("typeIndex", String(fillTarget.type));
      } else if (axis === "y") {
        form.set(
          "typeLabel",
          `T${Math.min(II1_PROCESS_MAX_TYPES, Math.max(2, typeCount + 1))}`,
        );
        form.set("stepIndex", String(safeStep));
        const stampId = stamps[safeStep]?.id;
        if (stampId && !stampId.startsWith("ii1-") && !stampId.endsWith("-seed")) {
          form.set("stampId", stampId);
        }
      } else {
        const process = uploaded.map((_, i) => ({
          label: stamps.length === 0 && i === 0 ? "COMPLETE" : "STEP",
        }));
        form.set("process", JSON.stringify(process));
        form.set("typeIndex", String(safeType));
      }

      const res = await fetch(`/api/moments/${encodeURIComponent(draftId)}/process`, {
        method: "POST",
        credentials: "include",
        body: form,
      });
      const data = (await res.json().catch(() => ({}))) as {
        processStamps?: ProcessStampRecord[];
        error?: string | { message?: string };
        message?: string;
      };
      if (!res.ok) {
        const errMsg =
          typeof data.error === "string"
            ? data.error
            : data.error?.message || data.message || "Could not add to process. Try again.";
        setProcessError(errMsg);
        return;
      }

      const nextRecords = Array.isArray(data.processStamps) ? data.processStamps : [];
      setDraft((prev) =>
        prev
          ? {
              ...prev,
              moment: { ...prev.moment, processStamps: nextRecords },
            }
          : prev,
      );
      const mapped = processStampsToIi1(draftId, nextRecords, {
        url: inheritUrl,
        mediaKind: inheritKind,
        label: "COMPLETE",
      });
      setStamps(mapped);
      if (axis === "cell" && fillTarget) {
        setActiveStep(fillTarget.step);
        setActiveType(fillTarget.type);
      } else if (axis === "y") {
        setActiveType(Math.max(0, highestFilledTypeIndex(mapped)));
        setFeedLook("triptych");
      } else {
        setActiveStep(Math.max(0, mapped.length - 1));
      }
    } catch (e) {
      setProcessError(e instanceof Error ? e.message : "Could not add to process");
    } finally {
      setContinuingProcess(false);
      fillTargetRef.current = null;
      if (processFileRef.current) processFileRef.current.value = "";
    }
  }

  async function saveDraft() {
    if (!draft || busy) return;
    setBusy("save");
    setError(null);
    try {
      const res = await fetch(`/api/moments/${encodeURIComponent(draftId)}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          caption: caption.trim(),
          feedLayout: showMatrixLook ? "triptych" : "single",
        }),
      });
      const data = await readJsonResponse(res);
      if (!res.ok) {
        throw new Error(apiErrorMessage(data, "Could not save draft"));
      }
      const moment = data.moment as ProfileMoment;
      setDraft((prev) =>
        prev
          ? {
              ...prev,
              moment: {
                ...moment,
                processStamps: prev.moment.processStamps ?? moment.processStamps,
              },
            }
          : prev,
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save draft");
    } finally {
      setBusy(null);
    }
  }

  async function publishDraft() {
    if (!draft || busy) return;
    setBusy("post");
    setError(null);
    try {
      const res = await fetch(`/api/moments/${encodeURIComponent(draftId)}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          caption: caption.trim(),
          visibility: "public",
          feedLayout: showMatrixLook ? "triptych" : "single",
        }),
      });
      const data = await readJsonResponse(res);
      if (!res.ok) {
        throw new Error(apiErrorMessage(data, "Could not post"));
      }
      setPosted(true);
      window.setTimeout(() => {
        router.push(`/explore/profile?tab=forks`);
        router.refresh();
      }, 500);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not post");
      setBusy(null);
    }
  }

  function leaveComposer() {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
      return;
    }
    router.push("/explore/profile?tab=drafts");
  }

  function nudgeStep(direction: 1 | -1) {
    setPlaying(false);
    setActiveStep((s) => Math.max(0, Math.min(stepCount - 1, s + direction)));
  }

  function nudgeType(direction: 1 | -1) {
    setActiveType((t) => Math.max(0, Math.min(typeCount - 1, t + direction)));
  }

  if (loading) {
    return (
      <div className="ii1-create ii1-create--fork-draft">
        <p className="ii1-create__status">Loading fork draft…</p>
      </div>
    );
  }

  if (!draft) {
    return (
      <div className="ii1-create ii1-create--fork-draft">
        <p className="ii1-create__error">{error ?? "Fork draft not found."}</p>
        <Link href="/explore/profile?tab=drafts" className="ii1-create__fork-link">
          Back to drafts
        </Link>
      </div>
    );
  }

  const { moment, forkParent } = draft;
  const aspect = normalizeIi1Aspect(moment.aspect) as Ii1Aspect;
  const parentHandle =
    forkParent?.handle ?? parseIi1ForkParentHandle(moment.caption) ?? undefined;
  const mediaKind =
    activeCell?.mediaKind === "video" || moment.mediaKind === "video" ? "video" : "photo";

  return (
    <section className="ii1-create ii1-create--caption ii1-create--fork-draft" aria-label="Fork draft">
      <input
        ref={processFileRef}
        type="file"
        accept={II1_PROCESS_MEDIA_ACCEPT}
        multiple
        className="ii1-create__file"
        aria-hidden
        tabIndex={-1}
        onChange={(e) => void onProcessFilePicked(e.target.files)}
      />

      <header className="ii1-create__head">
        <div className="ii1-create__bar" role="toolbar" aria-label="Fork draft">
          <button type="button" className="ii1-create__bar-side" onClick={leaveComposer}>
            Cancel
          </button>
          <h1 className="ii1-create__title">Fork draft</h1>
          <button
            type="button"
            className="ii1-create__bar-next"
            onClick={() => void publishDraft()}
            disabled={posted || busy !== null || continuingProcess}
          >
            {posted ? "Done" : busy === "post" ? "…" : "Post"}
          </button>
        </div>
        <h1 className="ii1-create__title ii1-create__title--desk">Fork draft</h1>
        <p className="ii1-create__lede">
          Scrub the forked process, tap + to add your moments, then Save draft or Post.
        </p>
      </header>

      <div className="ii1-create__composer">
        <div className="ii1-create__board" aria-label="Fork process">
          {canMatrixLook ? (
            <button
              type="button"
              className="ii1-post__look ii1-create__look"
              aria-pressed={showMatrixLook}
              aria-label={showMatrixLook ? "Show 1" : "Show 3"}
              title={showMatrixLook ? "Show 1" : "Show 3"}
              onClick={() => setFeedLook((prev) => (prev === "triptych" ? "single" : "triptych"))}
            >
              {showMatrixLook ? "3" : "1"}
            </button>
          ) : null}

          <Ii1ProcessMatrix
            stamps={stamps}
            stepIndex={safeStep}
            typeIndex={safeType}
            playing={playing}
            canAddProcess={!posted}
            continuingProcess={continuingProcess}
            look={showMatrixLook ? "matrix" : "single"}
            laneCount={typeCount}
            onSelectStep={(step) => {
              setPlaying(false);
              setActiveStep(step);
            }}
            onSelectType={setActiveType}
            onSelectCell={(step, type) => {
              setPlaying(false);
              setActiveStep(step);
              setActiveType(type);
            }}
            onNudgeStep={nudgeStep}
            onNudgeType={nudgeType}
            onTogglePlay={() => setPlaying((p) => !p)}
            onAddStep={!posted ? () => openAddChooser("x") : undefined}
            onAddType={!posted ? () => openAddChooser("y") : undefined}
            onFillEmptyCell={
              !posted
                ? (step, type) => openAddChooser("cell", { step, type })
                : undefined
            }
          >
            <div
              className={`ii1-create__stage-card${showMatrixLook ? " is-triptych" : ""}`}
              style={{ aspectRatio: II1_ASPECT_RATIO[aspect] }}
              onPointerDown={(e) => {
                if (e.pointerType === "mouse" && e.button !== 0) return;
                swipeOrigin.current = { x: e.clientX, y: e.clientY };
              }}
              onPointerUp={(e) => {
                const origin = swipeOrigin.current;
                swipeOrigin.current = null;
                if (!origin) return;
                const dx = e.clientX - origin.x;
                const dy = e.clientY - origin.y;
                if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy)) return;
                nudgeStep(dx < 0 ? 1 : -1);
              }}
              onPointerCancel={() => {
                swipeOrigin.current = null;
              }}
            >
              {showMatrixLook ? (
                <div className="ii1-create__triptych">
                  <Ii1TriptychStage
                    cells={triptychCells}
                    aspect={aspect}
                    activeLane={safeType}
                    keepEmpty
                    mediaFit="cover"
                    stepIndex={safeStep}
                    onSelectLane={setActiveType}
                  />
                </div>
              ) : activeCell?.url ? (
                <Ii1FrameMedia
                  url={activeCell.url}
                  mediaKind={mediaKind === "video" ? "video" : "photo"}
                  alt={activeCell.label || "Fork preview"}
                  className="ii1-create__focal-media"
                  focal={activeCell.focal}
                />
              ) : (
                <div className="ii1-create__focal ii1-create__focal--empty">
                  <span className="ii1-create__focal-copy">Empty cell. Tap + to stamp it.</span>
                </div>
              )}
            </div>
          </Ii1ProcessMatrix>

          <p className="ii1-create__meta">
            Moment {safeStep + 1} of {stepCount}
            {typeCount > 1 ? ` · ${typeCount} lanes` : ""}
            {continuingProcess ? " · Adding…" : ""}
          </p>
          {processError ? <p className="ii1-create__error">{processError}</p> : null}
        </div>

        <div className="ii1-create__side">
          <div className="ii1-create__fork-attribution" aria-label="Forked post">
            <span className="ii1-create__fork-label">Forked post</span>
            {parentHandle ? (
              <p className="ii1-create__fork-from">
                from{" "}
                <Link href={mainProfileHref(parentHandle)}>@{parentHandle}</Link>
                {forkParent?.id ? (
                  <>
                    {" · "}
                    <Link href={`/m/${encodeURIComponent(forkParent.id)}`}>View original</Link>
                  </>
                ) : null}
              </p>
            ) : forkParent?.id ? (
              <p className="ii1-create__fork-from">
                <Link href={`/m/${encodeURIComponent(forkParent.id)}`}>View original</Link>
              </p>
            ) : (
              <p className="ii1-create__fork-from">Based on another post</p>
            )}
          </div>

          <label className="ii1-create__caption-label" htmlFor="ii1-fork-caption">
            Caption
          </label>
          <textarea
            id="ii1-fork-caption"
            className="ii1-create__caption-input"
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            rows={4}
            maxLength={500}
            placeholder="Add a note to your fork"
            disabled={posted || busy !== null}
          />

          {error ? <p className="ii1-create__error">{error}</p> : null}

          <div className="ii1-create__fork-actions">
            <button
              type="button"
              className="ii1-create__fork-save"
              onClick={() => void saveDraft()}
              disabled={posted || busy !== null || continuingProcess}
            >
              {busy === "save" ? "Saving…" : "Save draft"}
            </button>
            <button
              type="button"
              className="ii1-create__publish"
              onClick={() => void publishDraft()}
              disabled={posted || busy !== null || continuingProcess}
            >
              {busy === "post" ? "Posting…" : "Post to feed"}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
