"use client";

import { useEffect, useRef, useState } from "react";
import { canvasToJpegFile } from "@/lib/media/camera-still";
import { II1_IMAGE_MAX_BYTES, II1_VIDEO_MAX_BYTES } from "@/lib/media/ii1-process-media";
import { II1_ASPECT_RATIO, type Ii1Aspect } from "@/lib/morpho/post-formats";

export type Ii1CameraMode = "photo" | "video";

type Ii1CameraCaptureProps = {
  open: boolean;
  mode: Ii1CameraMode;
  /** Create-frame aspect so the viewfinder matches the post size. */
  aspect?: Ii1Aspect;
  onClose: () => void;
  onCapture: (file: File) => void;
};

/** In-app camera clips only. Library uploads keep the separate size cap. */
const MAX_VIDEO_MS = 60_000;
const MAX_VIDEO_SEC = MAX_VIDEO_MS / 1000;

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

export function Ii1CameraCapture({ open, mode, aspect = "portrait", onClose, onCapture }: Ii1CameraCaptureProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  const [facing, setFacing] = useState<"user" | "environment">("environment");
  /** Photo / video lives inside the camera (chooser only offers Library or Camera). */
  const [activeMode, setActiveMode] = useState<Ii1CameraMode>(mode);
  const [ready, setReady] = useState(false);
  const [recording, setRecording] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setActiveMode(mode);
  }, [open, mode]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    async function start() {
      setError(null);
      setReady(false);
      setRecording(false);
      setElapsedMs(0);
      stopStream();
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error("Camera is not available in this browser.");
        }
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: activeMode === "video",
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
    // eslint-disable-next-line react-hooks/exhaustive-deps -- restart when open/mode/facing change
  }, [open, activeMode, facing]);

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

  function switchMode(next: Ii1CameraMode) {
    if (next === activeMode || busy || recording) return;
    setActiveMode(next);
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
    if (!recording) return;
    if (timerRef.current != null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    const rec = recorderRef.current;
    if (rec && rec.state !== "inactive") rec.stop();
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

  if (!open) return null;

  const stageRatio = II1_ASPECT_RATIO[aspect] ?? "4 / 5";

  const seconds = (elapsedMs / 1000).toFixed(1);

  return (
    <div className="ii1-camera" role="dialog" aria-modal="true" aria-label="Camera capture">
      <div className="ii1-camera__panel">
        <header className="ii1-camera__head">
          <p className="ii1-camera__title">
            {activeMode === "photo" ? "Stamp a photo" : "Record a stamp"}
          </p>
          <button type="button" className="ii1-camera__close" onClick={onClose} disabled={busy}>
            Close
          </button>
        </header>

        <div className="ii1-camera__modes" role="tablist" aria-label="Capture mode">
          <button
            type="button"
            role="tab"
            aria-selected={activeMode === "photo"}
            className={`ii1-camera__mode${activeMode === "photo" ? " is-active" : ""}`}
            onClick={() => switchMode("photo")}
            disabled={busy || recording}
          >
            Photo
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeMode === "video"}
            className={`ii1-camera__mode${activeMode === "video" ? " is-active" : ""}`}
            onClick={() => switchMode("video")}
            disabled={busy || recording}
          >
            Video · 60s
          </button>
        </div>

        <div
          className="ii1-camera__stage"
          style={{ aspectRatio: stageRatio, ["--ii1-aspect" as string]: stageRatio }}
        >
          <video
            ref={videoRef}
            className={`ii1-camera__video${facing === "user" ? " is-mirror" : ""}`}
            playsInline
            muted
            autoPlay
          />
          {!ready && !error ? <p className="ii1-camera__status">Starting camera…</p> : null}
          {recording ? (
            <p className="ii1-camera__rec" aria-live="polite">
              REC {seconds}s / {MAX_VIDEO_SEC}s
            </p>
          ) : null}
        </div>

        {error ? <p className="ii1-camera__error">{error}</p> : null}
        <p className="ii1-camera__hint">
          {activeMode === "photo"
            ? "Photos up to 30 MB."
            : `Camera clips max ${MAX_VIDEO_SEC} seconds. Library videos up to 300 MB.`}
        </p>

        <div className="ii1-camera__actions">
          <button
            type="button"
            className="ii1-camera__secondary"
            onClick={() => setFacing((f) => (f === "user" ? "environment" : "user"))}
            disabled={!ready || busy || recording}
          >
            Flip
          </button>
          {activeMode === "photo" ? (
            <button
              type="button"
              className="ii1-camera__shutter"
              onClick={() => void takePhoto()}
              disabled={!ready || busy}
            >
              {busy ? "Saving…" : "Capture"}
            </button>
          ) : recording ? (
            <button type="button" className="ii1-camera__shutter is-stop" onClick={stopRecording}>
              Stop
            </button>
          ) : (
            <button
              type="button"
              className="ii1-camera__shutter"
              onClick={startRecording}
              disabled={!ready || busy}
            >
              Record
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
