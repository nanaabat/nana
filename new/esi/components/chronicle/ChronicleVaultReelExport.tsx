"use client";

import { useCallback, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import type { PublicChronicleFrame } from "@/lib/db/public-chronicle";

type Props = {
  projectTitle: string;
  frames: PublicChronicleFrame[];
  creatorHandle?: string | null;
};

const REEL_WIDTH = 1080;
const REEL_HEIGHT = 1920;
const FRAME_MS = 900;

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Failed to load frame image"));
    img.src = url;
  });
}

function drawFrame(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  label: string,
  creatorHandle: string | null,
  projectTitle: string,
) {
  ctx.fillStyle = "#0a0a0b";
  ctx.fillRect(0, 0, REEL_WIDTH, REEL_HEIGHT);

  const pad = 48;
  const topBand = 120;
  const bottomBand = 220;
  const availW = REEL_WIDTH - pad * 2;
  const availH = REEL_HEIGHT - topBand - bottomBand;

  const scale = Math.min(availW / img.width, availH / img.height);
  const w = img.width * scale;
  const h = img.height * scale;
  const x = (REEL_WIDTH - w) / 2;
  const y = topBand + (availH - h) / 2;

  ctx.drawImage(img, x, y, w, h);

  ctx.fillStyle = "rgba(255,255,255,0.92)";
  ctx.font = "600 36px system-ui, sans-serif";
  ctx.fillText(projectTitle.slice(0, 48), pad, 72);

  ctx.fillStyle = "rgba(255,255,255,0.55)";
  ctx.font = "500 28px system-ui, sans-serif";
  const stepLabel = label.length > 52 ? `${label.slice(0, 49)}…` : label;
  ctx.fillText(stepLabel, pad, 112);

  const tags = creatorHandle?.trim()
    ? `@esi · @${creatorHandle.replace(/^@/, "")}`
    : "@esi";
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.font = "600 40px system-ui, sans-serif";
  ctx.fillText(tags, pad, REEL_HEIGHT - 96);

  ctx.fillStyle = "rgba(255,255,255,0.45)";
  ctx.font = "500 24px system-ui, sans-serif";
  ctx.fillText("Time vault on esi", pad, REEL_HEIGHT - 48);
}

/** Export a vertical social reel scrubbing vault viewport captures. */
export function ChronicleVaultReelExport({ projectTitle, frames, creatorHandle }: Props) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const imageFrames = frames.filter((f) => f.previewUrl && f.previewKind === "image");

  const exportReel = useCallback(async () => {
    if (imageFrames.length < 2) {
      setError("Need at least 2 viewport captures — keep modeling in Rhino, then try again.");
      return;
    }

    setBusy(true);
    setError(null);
    setProgress("Loading frames…");

    try {
      const canvas = canvasRef.current ?? document.createElement("canvas");
      canvas.width = REEL_WIDTH;
      canvas.height = REEL_HEIGHT;
      canvasRef.current = canvas;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas not available");

      const images: { img: HTMLImageElement; label: string }[] = [];
      for (const frame of imageFrames) {
        const img = await loadImage(frame.previewUrl!);
        images.push({ img, label: frame.label });
      }

      const stream = canvas.captureStream(30);
      const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp9")
        ? "video/webm;codecs=vp9"
        : "video/webm";
      const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 6_000_000 });
      const chunks: Blob[] = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };

      const done = new Promise<Blob>((resolve, reject) => {
        recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType }));
        recorder.onerror = () => reject(new Error("Recording failed"));
      });

      recorder.start();

      for (let i = 0; i < images.length; i++) {
        setProgress(`Rendering ${i + 1} / ${images.length}`);
        drawFrame(ctx, images[i].img, images[i].label, creatorHandle ?? null, projectTitle);
        await new Promise((r) => setTimeout(r, FRAME_MS));
      }

      recorder.stop();
      const blob = await done;

      const slug = projectTitle.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "") || "vault";
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `esi-vault-${slug}.webm`;
      a.click();
      URL.revokeObjectURL(a.href);
      setProgress("Saved — upload to TikTok, Reels, or Shorts.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Export failed");
    } finally {
      setBusy(false);
    }
  }, [creatorHandle, imageFrames, projectTitle]);

  if (imageFrames.length < 2) return null;

  return (
    <>
      <Button variant="secondary" type="button" onClick={() => setOpen(true)}>
        Share vault reel
      </Button>

      {open ? (
        <div className="esi-vault-reel-modal" role="dialog" aria-labelledby="esi-vault-reel-title">
          <div className="esi-vault-reel-modal__backdrop" onClick={() => !busy && setOpen(false)} />
          <div className="esi-vault-reel-modal__panel">
            <h3 id="esi-vault-reel-title" className="esi-vault-reel-modal__title">
              Vault reel for social
            </h3>
            <p className="esi-vault-reel-modal__copy">
              Exports a vertical video ({imageFrames.length} steps) with{" "}
              <strong>@esi</strong>
              {creatorHandle ? (
                <>
                  {" "}
                  and <strong>@{creatorHandle.replace(/^@/, "")}</strong>
                </>
              ) : null}{" "}
              — ready for TikTok, Reels, or Shorts.
            </p>
            {error ? <p className="esi-vault-reel-modal__error">{error}</p> : null}
            {progress ? <p className="esi-vault-reel-modal__progress">{progress}</p> : null}
            <div className="esi-vault-reel-modal__actions">
              <Button variant="primary" type="button" disabled={busy} onClick={() => void exportReel()}>
                {busy ? "Rendering…" : "Download .webm"}
              </Button>
              <Button variant="secondary" type="button" disabled={busy} onClick={() => setOpen(false)}>
                Close
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
