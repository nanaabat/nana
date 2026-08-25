"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { canvasToJpegFile } from "@/lib/media/camera-still";
import {
  II1_IMAGE_MAX_BYTES,
  II1_PROCESS_MEDIA_ACCEPT,
  II1_VIDEO_MAX_BYTES,
} from "@/lib/media/ii1-process-media";
import { II1_ASPECT_OPTIONS, II1_ASPECT_RATIO, type Ii1Aspect } from "@/lib/morpho/post-formats";

export type Ii1PhoneCreateCameraProps = {
  open: boolean;
  aspect: Ii1Aspect;
  onAspectChange: (next: Ii1Aspect) => void;
  onClose: () => void;
  onCapture: (file: File) => void;
  onPickLibrary: (files: FileList | null) => void;
};

const MAX_VIDEO_MS = 60_000;
const MAX_VIDEO_SEC = MAX_VIDEO_MS / 1000;
const HOLD_RECORD_MS = 260;
const SWIPE_MODE_PX = 56;
const DOUBLE_TAP_MS = 280;
const PHONE_ASPECTS = II1_ASPECT_OPTIONS.filter(
  (o) => o.id === "story" || o.id === "portrait" || o.id === "1:1" || o.id === "landscape",
);
const CAPTURE_MODES = [
  { id: "photo" as const, label: "Photo" },
  { id: "video" as const, label: "60s" },
];

function formatRecTime(ms: number): string {
  const totalSec = Math.floor(ms / 1000);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

type LibraryItem = { id: string; file: File; url: string };

function pickRecorderMime(): string | undefined {
  if (typeof MediaRecorder === "undefined") return undefined;
  const candidates = [
    "video/webm;codecs=vp9,opus",
    "video/webm;codecs=vp8,opus",
    "video/webm",
    "video/mp4",
  ];
  return candidates.find((t) => MediaRecorder.isTypeSupported(t));
}

function toFileList(files: File[]): FileList {
  const dt = new DataTransfer();
  for (const file of files) dt.items.add(file);
  return dt.files;
}

function AspectGlyph({ id }: { id: Ii1Aspect }) {
  const box =
    id === "story"
      ? { w: 10, h: 16 }
      : id === "1:1"
        ? { w: 12, h: 12 }
        : id === "landscape"
          ? { w: 16, h: 10 }
          : { w: 12, h: 15 };
  const x = (24 - box.w) / 2;
  const y = (24 - box.h) / 2;
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
      <rect
        x={x}
        y={y}
        width={box.w}
        height={box.h}
        stroke="currentColor"
        strokeWidth="2"
      />
    </svg>
  );
}

/**
 * Phone-home create: full-bleed camera with ratio rail and pull-up library.
 * Desktop create keeps the separate modal / dock flow.
 */
export function Ii1PhoneCreateCamera({
  open,
  aspect,
  onAspectChange,
  onClose,
  onCapture,
  onPickLibrary,
}: Ii1PhoneCreateCameraProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const sheetStartY = useRef<number | null>(null);
  const libraryItemsRef = useRef<LibraryItem[]>([]);
  const holdTimerRef = useRef<number | null>(null);
  const holdRecordingRef = useRef(false);
  const shutterPressRef = useRef(false);
  const stageSwipeRef = useRef<{ x: number; y: number; t: number } | null>(null);
  const lastTapRef = useRef(0);
  const modesRef = useRef<HTMLDivElement | null>(null);

  const [facing, setFacing] = useState<"user" | "environment">("environment");
  const [mode, setMode] = useState<"photo" | "video">("photo");
  const [ready, setReady] = useState(false);
  const [recording, setRecording] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [libraryItems, setLibraryItems] = useState<LibraryItem[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [shutterPressed, setShutterPressed] = useState(false);

  useEffect(() => {
    libraryItemsRef.current = libraryItems;
  }, [libraryItems]);

  useEffect(() => {
    return () => {
      for (const item of libraryItemsRef.current) URL.revokeObjectURL(item.url);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    async function start() {
      setError(null);
      setReady(false);
      setRecording(false);
      setElapsedMs(0);
      setTorchOn(false);
      setTorchSupported(false);
      stopStream();
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error("Camera is not available in this browser.");
        }
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: true,
          video: {
            facingMode: { ideal: facing },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        const track = stream.getVideoTracks()[0];
        const caps = track?.getCapabilities?.() as MediaTrackCapabilities & { torch?: boolean } | undefined;
        setTorchSupported(Boolean(caps && "torch" in caps && caps.torch));
        const el = videoRef.current;
        if (el) {
          el.srcObject = stream;
          await el.play().catch(() => undefined);
        }
        setReady(true);
      } catch (e) {
        const msg =
          e instanceof DOMException && e.name === "NotAllowedError"
            ? "Camera permission denied. Allow camera access and try again."
            : e instanceof Error
              ? e.message
              : "Could not open camera";
        setError(msg);
      }
    }

    void start();
    return () => {
      cancelled = true;
      stopRecorder();
      stopStream();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, mode, facing]);

  function stopStream() {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }

  function stopRecorder() {
    if (timerRef.current != null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    const rec = recorderRef.current;
    if (rec && rec.state !== "inactive") {
      try {
        rec.stop();
      } catch {
        // ignore
      }
    }
    recorderRef.current = null;
  }

  async function toggleTorch() {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track || !torchSupported) return;
    const next = !torchOn;
    try {
      // Torch is a non-standard ImageCapture constraint supported on many mobile browsers.
      await track.applyConstraints({
        advanced: [{ torch: next } as unknown as MediaTrackConstraintSet],
      });
      setTorchOn(next);
    } catch {
      setTorchSupported(false);
      setTorchOn(false);
    }
  }

  async function takePhoto() {
    const video = videoRef.current;
    if (!video || !ready || busy) return;
    setBusy(true);
    setError(null);
    try {
      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth || 1280;
      canvas.height = video.videoHeight || 720;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Could not capture photo");
      if (facing === "user") {
        ctx.translate(canvas.width, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const file = await canvasToJpegFile(canvas, `ii1-capture-${Date.now()}.jpg`, II1_IMAGE_MAX_BYTES);
      onCapture(file);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not capture photo");
    } finally {
      setBusy(false);
    }
  }

  function startRecording() {
    const stream = streamRef.current;
    if (!stream || !ready || busy || recording) return;
    setError(null);
    chunksRef.current = [];
    const mime = pickRecorderMime();
    let recorder: MediaRecorder;
    try {
      recorder = mime
        ? new MediaRecorder(stream, {
            mimeType: mime,
            videoBitsPerSecond: 1_200_000,
            audioBitsPerSecond: 96_000,
          })
        : new MediaRecorder(stream);
    } catch {
      setError("Video recording is not supported in this browser.");
      return;
    }
    recorderRef.current = recorder;
    recorder.ondataavailable = (ev) => {
      if (ev.data.size > 0) chunksRef.current.push(ev.data);
    };
    recorder.onstop = () => {
      void finalizeRecording(recorder.mimeType || mime || "video/webm");
    };
    recorder.start(250);
    setRecording(true);
    setElapsedMs(0);
    const started = Date.now();
    timerRef.current = window.setInterval(() => {
      const ms = Date.now() - started;
      setElapsedMs(ms);
      if (ms >= MAX_VIDEO_MS) stopRecording();
    }, 100);
  }

  function stopRecording() {
    if (timerRef.current != null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    const rec = recorderRef.current;
    if (!rec || rec.state === "inactive") {
      setRecording(false);
      return;
    }
    try {
      rec.stop();
    } catch {
      // ignore
    }
    setRecording(false);
  }

  async function finalizeRecording(mimeType: string) {
    setBusy(true);
    try {
      const blob = new Blob(chunksRef.current, { type: mimeType });
      chunksRef.current = [];
      if (blob.size === 0) throw new Error("Recording was empty. Try again.");
      if (blob.size > II1_VIDEO_MAX_BYTES) {
        throw new Error(`Clip must be 300 MB or smaller. Record a shorter clip (max ${MAX_VIDEO_SEC}s).`);
      }
      const ext = mimeType.includes("mp4") ? "mp4" : "webm";
      const file = new File([blob], `ii1-clip-${Date.now()}.${ext}`, {
        type: mimeType.split(";")[0] || `video/${ext}`,
      });
      onCapture(file);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save video");
    } finally {
      setBusy(false);
    }
  }

  function clearLibraryPreviews() {
    for (const item of libraryItemsRef.current) URL.revokeObjectURL(item.url);
    setLibraryItems([]);
    setSelectedIds([]);
  }

  function closeLibrary() {
    setLibraryOpen(false);
  }

  function clearHoldTimer() {
    if (holdTimerRef.current != null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  }

  function onShutterPointerDown(e: ReactPointerEvent) {
    if (!ready || busy || libraryOpen) return;
    e.preventDefault();
    shutterPressRef.current = true;
    setShutterPressed(true);
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    if (mode === "video") return;
    clearHoldTimer();
    holdTimerRef.current = window.setTimeout(() => {
      holdRecordingRef.current = true;
      startRecording();
    }, HOLD_RECORD_MS);
  }

  function onShutterPointerUp(e: ReactPointerEvent) {
    if (!shutterPressRef.current) return;
    shutterPressRef.current = false;
    setShutterPressed(false);
    (e.currentTarget as HTMLElement).releasePointerCapture?.(e.pointerId);
    if (mode === "video") {
      if (recording) stopRecording();
      else startRecording();
      return;
    }
    clearHoldTimer();
    if (holdRecordingRef.current) {
      holdRecordingRef.current = false;
      stopRecording();
      return;
    }
    if (!recording && !busy) void takePhoto();
  }

  function onShutterPointerCancel() {
    shutterPressRef.current = false;
    setShutterPressed(false);
    clearHoldTimer();
    if (holdRecordingRef.current) {
      holdRecordingRef.current = false;
      stopRecording();
    }
  }

  function onStagePointerDown(e: ReactPointerEvent) {
    if (libraryOpen || busy) return;
    stageSwipeRef.current = { x: e.clientX, y: e.clientY, t: Date.now() };
  }

  function onStagePointerUp(e: ReactPointerEvent) {
    const start = stageSwipeRef.current;
    stageSwipeRef.current = null;
    if (!start || recording || busy) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    const dt = Date.now() - start.t;
    if (Math.abs(dx) < 12 && Math.abs(dy) < 12 && dt < DOUBLE_TAP_MS) {
      const since = Date.now() - lastTapRef.current;
      lastTapRef.current = Date.now();
      if (since < DOUBLE_TAP_MS && !busy) {
        setFacing((f) => (f === "user" ? "environment" : "user"));
      }
      return;
    }
    if (Math.abs(dx) < SWIPE_MODE_PX || Math.abs(dy) > Math.abs(dx)) return;
    const next = dx < 0 ? "video" : "photo";
    if (next !== mode) {
      setMode(next);
      scrollModeIntoView(next);
    }
  }

  function scrollModeIntoView(next: "photo" | "video") {
    const el = modesRef.current?.querySelector<HTMLButtonElement>(`[data-mode="${next}"]`);
    el?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
  }

  function exitCreate() {
    clearLibraryPreviews();
    onClose();
  }

  function onSheetPointerDown(e: ReactPointerEvent) {
    sheetStartY.current = e.clientY;
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
  }

  function onSheetPointerUp(e: ReactPointerEvent) {
    const start = sheetStartY.current;
    sheetStartY.current = null;
    if (start == null) return;
    const dy = e.clientY - start;
    if (dy < -48) setLibraryOpen(true);
    if (dy > 56 && libraryOpen) closeLibrary();
  }

  function ingestLibraryFiles(list: FileList | null) {
    if (!list || list.length === 0) return;
    const next: LibraryItem[] = [];
    const ids: string[] = [];
    for (let i = 0; i < list.length; i++) {
      const file = list.item(i);
      if (!file) continue;
      const id = `${file.name}-${file.size}-${file.lastModified}-${i}-${Date.now()}`;
      next.push({ id, file, url: URL.createObjectURL(file) });
      ids.push(id);
    }
    if (next.length === 0) return;
    setLibraryItems((prev) => {
      for (const item of prev) URL.revokeObjectURL(item.url);
      return next;
    });
    setSelectedIds(ids);
    setLibraryOpen(true);
  }

  function toggleSelected(id: string) {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  function confirmLibrary() {
    const chosen = libraryItems.filter((item) => selectedIds.includes(item.id)).map((item) => item.file);
    if (chosen.length === 0) return;
    onPickLibrary(toFileList(chosen));
    clearLibraryPreviews();
    setLibraryOpen(false);
  }

  useEffect(() => {
    if (open) return;
    clearHoldTimer();
    holdRecordingRef.current = false;
    shutterPressRef.current = false;
    setShutterPressed(false);
    stageSwipeRef.current = null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open) return;
    scrollModeIntoView(mode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, mode]);

  const galleryThumbUrl = useMemo(() => libraryItems[0]?.url ?? null, [libraryItems]);
  const selectedCount = selectedIds.length;
  const recordProgress = Math.min(1, elapsedMs / MAX_VIDEO_MS);
  const showFrame = aspect !== "story";

  if (!open) return null;

  const stageRatio = II1_ASPECT_RATIO[aspect] ?? "4 / 5";

  return (
    <div
      className={`ii1-phone-cam${libraryOpen ? " is-library" : ""}`}
      role="dialog"
      aria-modal="true"
      aria-label="Create"
    >
      <div className="ii1-phone-cam__stage" style={{ ["--ii1-aspect" as string]: stageRatio }}>
        <video
          ref={videoRef}
          className={`ii1-phone-cam__video${facing === "user" ? " is-mirror" : ""}`}
          playsInline
          muted
          autoPlay
        />
        <div className="ii1-phone-cam__vignette" aria-hidden />
        {showFrame ? (
          <div className="ii1-phone-cam__frame" style={{ aspectRatio: stageRatio }} aria-hidden />
        ) : null}
        <button
          type="button"
          className="ii1-phone-cam__stage-tap"
          aria-label="Double tap to flip camera. Swipe for mode."
          onPointerDown={onStagePointerDown}
          onPointerUp={onStagePointerUp}
          onPointerCancel={() => {
            stageSwipeRef.current = null;
          }}
          disabled={busy || libraryOpen}
        />
      </div>

      <header className="ii1-phone-cam__top">
        <button
          type="button"
          className="ii1-phone-cam__icon-btn"
          aria-label="Cancel"
          onClick={exitCreate}
          disabled={busy}
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
            <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          </svg>
        </button>

        {torchSupported ? (
          <button
            type="button"
            className={`ii1-phone-cam__icon-btn${torchOn ? " is-on" : ""}`}
            aria-label={torchOn ? "Flash off" : "Flash on"}
            aria-pressed={torchOn}
            onClick={() => void toggleTorch()}
            disabled={!ready || busy || recording || facing === "user"}
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
              <path
                d="M8 2h8l-2 7h3L9 22l1.5-8H8L8 2z"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        ) : (
          <span className="ii1-phone-cam__top-spacer" aria-hidden />
        )}
      </header>

      <aside className="ii1-phone-cam__rail" aria-label="Frame ratio">
        {PHONE_ASPECTS.map((opt) => (
          <button
            key={opt.id}
            type="button"
            className={`ii1-phone-cam__rail-btn${aspect === opt.id ? " is-active" : ""}`}
            aria-label={`Frame ${opt.ratio}`}
            aria-pressed={aspect === opt.id}
            onClick={() => onAspectChange(opt.id)}
            disabled={recording || busy}
          >
            <AspectGlyph id={opt.id} />
          </button>
        ))}
      </aside>

      {recording ? (
        <p className="ii1-phone-cam__rec" aria-live="polite">
          <span className="ii1-phone-cam__rec-dot" aria-hidden />
          {formatRecTime(elapsedMs)} / {formatRecTime(MAX_VIDEO_MS)}
        </p>
      ) : null}
      {error ? <p className="ii1-phone-cam__error">{error}</p> : null}
      {!ready && !error ? <p className="ii1-phone-cam__status">Starting camera…</p> : null}

      <div className="ii1-phone-cam__bottom">
        <button
          type="button"
          className="ii1-phone-cam__library-thumb"
          aria-label="Open library"
          onClick={() => setLibraryOpen(true)}
          disabled={busy || recording}
        >
          {galleryThumbUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={galleryThumbUrl} alt="" />
          ) : (
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
              <rect x="4" y="5" width="16" height="14" stroke="currentColor" strokeWidth="2" />
              <path
                d="m7 15 3.2-3.5 2.4 2.4L16 10l3 5"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinejoin="round"
              />
            </svg>
          )}
        </button>

        <div className="ii1-phone-cam__shutter-wrap">
          {recording ? (
            <svg className="ii1-phone-cam__shutter-progress" viewBox="0 0 100 100" aria-hidden>
              <circle cx="50" cy="50" r="46" fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="3.5" />
              <circle
                cx="50"
                cy="50"
                r="46"
                fill="none"
                stroke="#ff3b30"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeDasharray={`${2 * Math.PI * 46}`}
                strokeDashoffset={`${2 * Math.PI * 46 * (1 - recordProgress)}`}
                transform="rotate(-90 50 50)"
              />
            </svg>
          ) : null}
          <button
            type="button"
            className={`ii1-phone-cam__shutter${mode === "video" ? " is-video" : ""}${
              recording ? " is-stop is-recording" : ""
            }${shutterPressed ? " is-pressing" : ""}`}
            aria-label={
              mode === "photo"
                ? recording
                  ? "Release to stop"
                  : "Tap for photo, hold for clip"
                : recording
                  ? "Stop clip"
                  : "Record clip"
            }
            disabled={!ready || busy}
            onPointerDown={onShutterPointerDown}
            onPointerUp={onShutterPointerUp}
            onPointerCancel={onShutterPointerCancel}
            onContextMenu={(e) => e.preventDefault()}
          />
        </div>

        <button
          type="button"
          className="ii1-phone-cam__flip"
          aria-label="Flip camera"
          onClick={() => setFacing((f) => (f === "user" ? "environment" : "user"))}
          disabled={!ready || busy || recording}
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
            <path
              d="M7 8V5.5h10.5M17 16v2.5H6.5"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <path
              d="m15.5 4 2 1.5-2 1.5M8.5 20l-2-1.5 2-1.5"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      </div>

      <div className="ii1-phone-cam__modes" ref={modesRef} role="tablist" aria-label="Capture mode">
        <div className="ii1-phone-cam__modes-track">
          {CAPTURE_MODES.map((opt) => (
            <button
              key={opt.id}
              type="button"
              role="tab"
              data-mode={opt.id}
              className={`ii1-phone-cam__mode-btn${mode === opt.id ? " is-active" : ""}`}
              aria-selected={mode === opt.id}
              onClick={() => {
                setMode(opt.id);
                scrollModeIntoView(opt.id);
              }}
              disabled={recording || busy}
            >
              {opt.label}
            </button>
          ))}
        </div>
        <p className="ii1-phone-cam__modes-hint">
          {mode === "photo" ? "Tap or hold shutter" : "Tap shutter to record"}
        </p>
      </div>

      <div
        className={`ii1-phone-cam__sheet${libraryOpen ? " is-open" : ""}`}
        onPointerDown={onSheetPointerDown}
        onPointerUp={onSheetPointerUp}
        onPointerCancel={() => {
          sheetStartY.current = null;
        }}
      >
        <div className="ii1-phone-cam__sheet-grab">
          <button
            type="button"
            className="ii1-phone-cam__sheet-handle"
            aria-label={libraryOpen ? "Close library" : "Open library"}
            onClick={() => (libraryOpen ? closeLibrary() : setLibraryOpen(true))}
          >
            <span />
          </button>
        </div>

        <div className="ii1-phone-cam__sheet-head">
          <button
            type="button"
            className="ii1-phone-cam__sheet-x"
            aria-label="Close library"
            onClick={closeLibrary}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden>
              <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
            </svg>
          </button>
          <p className="ii1-phone-cam__sheet-title">Recents</p>
          <button
            type="button"
            className="ii1-phone-cam__sheet-add"
            disabled={selectedCount === 0 || busy}
            onClick={confirmLibrary}
          >
            {selectedCount > 0 ? `Add (${selectedCount})` : "Add"}
          </button>
        </div>

        <div className="ii1-phone-cam__sheet-body">
          <div className="ii1-phone-cam__grid" role="list">
            <button
              type="button"
              className="ii1-phone-cam__grid-cell ii1-phone-cam__grid-cell--camera"
              aria-label="Return to camera"
              onClick={closeLibrary}
            >
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" aria-hidden>
                <rect x="3" y="6" width="18" height="13" stroke="currentColor" strokeWidth="1.8" />
                <circle cx="12" cy="12.5" r="3.2" stroke="currentColor" strokeWidth="1.8" />
                <path d="M8 6l1.2-2h5.6L16 6" stroke="currentColor" strokeWidth="1.8" />
              </svg>
            </button>

            <button
              type="button"
              className="ii1-phone-cam__grid-cell ii1-phone-cam__grid-cell--browse"
              aria-label="Choose from library"
              onClick={() => fileInputRef.current?.click()}
              disabled={busy || recording}
            >
              <span>+</span>
              <small>Library</small>
            </button>

            {libraryItems.map((item) => {
              const selected = selectedIds.includes(item.id);
              const isVideo = item.file.type.startsWith("video/");
              return (
                <button
                  key={item.id}
                  type="button"
                  role="listitem"
                  className={`ii1-phone-cam__grid-cell${selected ? " is-selected" : ""}`}
                  aria-pressed={selected}
                  aria-label={selected ? "Deselect media" : "Select media"}
                  onClick={() => toggleSelected(item.id)}
                >
                  {isVideo ? (
                    <video src={item.url} muted playsInline preload="metadata" />
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={item.url} alt="" />
                  )}
                  <span className="ii1-phone-cam__grid-check" aria-hidden>
                    {selected ? "✓" : ""}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="ii1-phone-cam__sheet-hint">
            Multi-select from your library. Camera clips max {MAX_VIDEO_SEC}s.
          </p>
        </div>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept={II1_PROCESS_MEDIA_ACCEPT}
        multiple
        className="ii1-phone-cam__file"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          ingestLibraryFiles(e.target.files);
          e.target.value = "";
        }}
      />
    </div>
  );
}
