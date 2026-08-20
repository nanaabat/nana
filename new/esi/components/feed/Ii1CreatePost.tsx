"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Ii1CameraCapture, type Ii1CameraMode } from "@/components/feed/Ii1CameraCapture";
import { Ii1TagPeopleField, type TagDraft } from "@/components/feed/Ii1TagPeopleField";
import { MAX_MOMENT_MEDIA_BYTES } from "@/lib/media/form-file-data-url";
import {
  II1_PROCESS_MAX_STEPS,
  II1_PROCESS_MAX_TYPES,
  type Ii1Aspect,
} from "@/lib/morpho/post-formats";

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
  const [feedLayout, setFeedLayout] = useState<"single" | "triptych">("single");
  const [tags, setTags] = useState<TagDraft[]>([]);
  const [inviteHandle, setInviteHandle] = useState("");
  const [inviteMode, setInviteMode] = useState<"lane" | "remake">("lane");
  const [inviteLane, setInviteLane] = useState<1 | 2>(1);

  const activeKey = cellKey(activeType, activeStep);
  const activeCell = cells[activeKey];
  const filledCount = useMemo(() => Object.keys(cells).length, [cells]);
  const collageCells = useMemo(() => {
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

  function setCellMedia(typeIndex: number, stepIndex: number, file: File) {
    if (file.size > MAX_MOMENT_MEDIA_BYTES) {
      setError(`Media must be under ${Math.round(MAX_MOMENT_MEDIA_BYTES / (1024 * 1024))} MB.`);
      return;
    }
    setError(null);
    const key = cellKey(typeIndex, stepIndex);
    const previewUrl = URL.createObjectURL(file);
    setCells((prev) => {
      const old = prev[key];
      if (old?.previewUrl) URL.revokeObjectURL(old.previewUrl);
      return { ...prev, [key]: { file, previewUrl } };
    });
    setActiveType(typeIndex);
    setActiveStep(stepIndex);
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
    fileInputRef.current?.click();
  }

  function onFilePicked(list: FileList | null) {
    const file = list?.[0];
    if (!file) return;
    setCellMedia(activeType, activeStep, file);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function openCamera(mode: Ii1CameraMode) {
    setCameraMode(mode);
    setCameraOpen(true);
    setError(null);
  }

  function addStep() {
    if (stepCount >= II1_PROCESS_MAX_STEPS) return;
    const next = stepCount;
    setStepCount(next + 1);
    setActiveStep(next);
  }

  function addType() {
    if (typeCount >= II1_PROCESS_MAX_TYPES) return;
    const next = typeCount;
    setTypeCount(next + 1);
    setActiveType(next);
    setActiveStep(0);
    if (next + 1 >= II1_PROCESS_MAX_TYPES) setInviteMode("remake");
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
      collageCells[0]?.media.file;
    if (!cover) {
      setError("Add media before publishing.");
      return;
    }

    setPublishing(true);
    setError(null);
    try {
      const form = new FormData();
      form.set("caption", text);
      form.set("visibility", "public");
      form.set("kind", "media");
      form.set("file", cover);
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

      let totalBytes = cover.size;
      for (let s = 0; s < columns; s++) {
        for (let t = 0; t < typeCount; t++) {
          const media = cells[cellKey(t, s)];
          if (!media) continue;
          totalBytes += media.file.size;
          form.set(`process_cell_${s}_${t}`, media.file);
          if (t === 0) form.set(`process_file_${s}`, media.file);
        }
      }
      if (totalBytes > MAX_MOMENT_MEDIA_BYTES * 4) {
        throw new Error(
          `Media is too large (over ${Math.round((MAX_MOMENT_MEDIA_BYTES * 4) / (1024 * 1024))} MB). Use fewer or smaller clips.`,
        );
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
          `Media is too large for upload (max ${Math.round(MAX_MOMENT_MEDIA_BYTES / (1024 * 1024))} MB). Try a smaller photo or shorter clip.`,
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
  const showCollage = collageCells.length >= 2;

  return (
    <section className="ii1-create" aria-label="Create post">
      <header className="ii1-create__head">
        <h1 className="ii1-create__title">New process post</h1>
        <p className="ii1-create__lede">
          Build the same matrix people scrub on the feed. Columns are moments in time. Rows are
          lanes. Tap a cell, add media, then share.
        </p>
      </header>

      <div className="ii1-create__composer">
        <div className="ii1-create__board" aria-label="Process matrix">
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
            <button
              type="button"
              className="ii1-create__axis-add"
              onClick={addType}
              disabled={typeCount >= II1_PROCESS_MAX_TYPES}
              aria-label="Add lane"
              title={
                typeCount >= II1_PROCESS_MAX_TYPES
                  ? `Max ${II1_PROCESS_MAX_TYPES} lanes`
                  : "Add lane (starts at first moment)"
              }
            >
              +
            </button>
          </aside>

          <div className="ii1-create__stage-wrap">
            <div
              className={`ii1-create__stage-card ii1-create__stage-card--${aspect}`}
              style={{ aspectRatio: stageRatio }}
            >
              {showCollage ? (
                <div
                  className="ii1-create__collage"
                  style={{
                    gridTemplateColumns: `repeat(${Math.min(3, stepCount)}, minmax(0, 1fr))`,
                    gridTemplateRows: `repeat(${Math.min(3, typeCount)}, minmax(0, 1fr))`,
                  }}
                >
                  {Array.from({ length: Math.min(3, typeCount) }, (_, t) =>
                    Array.from({ length: Math.min(3, stepCount) }, (_, s) => {
                      const media = cells[cellKey(t, s)];
                      const on = t === activeType && s === activeStep;
                      return (
                        <button
                          key={`c-${t}-${s}`}
                          type="button"
                          className={`ii1-create__collage-cell${on ? " is-active" : ""}${
                            media ? "" : " is-empty"
                          }`}
                          onClick={() => {
                            setActiveType(t);
                            setActiveStep(s);
                            if (!media) {
                              setTimeout(() => pickForActive(), 0);
                            }
                          }}
                          aria-label={
                            media
                              ? `Lane ${t + 1}, moment ${s + 1}`
                              : `Add media · lane ${t + 1}, moment ${s + 1}`
                          }
                        >
                          {media ? (
                            media.file.type.startsWith("video/") ? (
                              <video
                                src={media.previewUrl}
                                className="ii1-create__collage-media"
                                muted
                                playsInline
                              />
                            ) : (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={media.previewUrl}
                                alt=""
                                className="ii1-create__collage-media"
                              />
                            )
                          ) : (
                            <span className="ii1-create__collage-empty">+</span>
                          )}
                        </button>
                      );
                    }),
                  ).flat()}
                  <p className="ii1-create__collage-cue" aria-hidden>
                    Tap any cell
                  </p>
                </div>
              ) : activeCell ? (
                <button
                  type="button"
                  className="ii1-create__focal"
                  onClick={pickForActive}
                  aria-label="Replace media in this cell"
                >
                  {activeCell.file.type.startsWith("video/") ? (
                    <video
                      src={activeCell.previewUrl}
                      className="ii1-create__focal-media"
                      controls
                      playsInline
                      muted
                    />
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={activeCell.previewUrl} alt="" className="ii1-create__focal-media" />
                  )}
                </button>
              ) : (
                <button
                  type="button"
                  className="ii1-create__focal ii1-create__focal--empty"
                  onClick={pickForActive}
                >
                  <span className="ii1-create__focal-copy">
                    Tap to add this cell
                    <small>
                      Lane {activeType + 1} · Moment {activeStep + 1}
                    </small>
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
                        onClick={() => setActiveStep(s)}
                        aria-label={`Moment ${s + 1}`}
                        aria-current={on ? "true" : undefined}
                      >
                        {media ? (
                          media.file.type.startsWith("video/") ? (
                            <video
                              src={media.previewUrl}
                              className="ii1-create__s-thumb"
                              muted
                              playsInline
                            />
                          ) : (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={media.previewUrl} alt="" className="ii1-create__s-thumb" />
                          )
                        ) : null}
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  className="ii1-create__axis-add ii1-create__axis-add--s"
                  onClick={addStep}
                  disabled={stepCount >= II1_PROCESS_MAX_STEPS}
                  aria-label="Add moment"
                  title={
                    stepCount >= II1_PROCESS_MAX_STEPS
                      ? `Max ${II1_PROCESS_MAX_STEPS} moments`
                      : "Add moment on this lane"
                  }
                >
                  +
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="ii1-create__side">
          <p className="ii1-create__status">
            Active cell: lane {activeType + 1}, moment {activeStep + 1}
            {filledCount > 0 ? ` · ${filledCount} filled` : ""}
          </p>

          <div className="ii1-create__capture-row">
            <button type="button" className="ii1-create__capture-btn" onClick={pickForActive}>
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

          {typeCount >= 2 ? (
            <fieldset className="ii1-create__fieldset">
              <legend>Feed look</legend>
              <div className="ii1-create__chips">
                <button
                  type="button"
                  className={`ii1-create__chip${feedLayout === "single" ? " is-active" : ""}`}
                  onClick={() => setFeedLayout("single")}
                >
                  Single
                  <span>One image. That is the default.</span>
                </button>
                <button
                  type="button"
                  className={`ii1-create__chip${feedLayout === "triptych" ? " is-active" : ""}`}
                  onClick={() => setFeedLayout("triptych")}
                >
                  3
                  <span>Triptych on the main. Matrix under it. Tap a moment to see every lane.</span>
                </button>
              </div>
            </fieldset>
          ) : null}

          <p className="ii1-create__hint">
            Left + adds a lane (starts at moment 1). Bottom + adds the next moment on the active
            lane. Fill at least two cells for a scrubbable board.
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
            <button
              type="button"
              className="ii1-create__cancel"
              onClick={() => router.push("/explore")}
            >
              Cancel
            </button>
          </div>
        </div>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,video/*"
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
          if (file) setCellMedia(activeType, activeStep, file);
        }}
      />
    </section>
  );
}
