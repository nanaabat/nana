"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { VaultIconButton } from "@/components/vault/VaultIconButton";
import { VaultReelIcon } from "@/components/vault/VaultActionIcons";
import type { PublicChronicleFrame } from "@/lib/db/public-chronicle";
import {
  II1_SHARE_EXPORT_MAX_FRAMES,
  loadImageViaFetch,
  sampleExportFrames,
  saveIi1MediaFilesToDevice,
} from "@/lib/media/ii1-share-export";
import { DOUD_PUBLIC_ORIGIN } from "@/lib/doud/public-site";
import { shareFileOrLink, shareFilesOnly } from "@/lib/social/web-share";

type Props = {
  projectTitle: string;
  frames: PublicChronicleFrame[];
  creatorHandle?: string | null;
  /** Compact icon control for Time Machine toolbar. */
  iconTrigger?: boolean;
};

const REEL_WIDTH = 1080;
const REEL_HEIGHT = 1920;
const FRAME_MS = 900;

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

  const iw = Math.max(1, img.naturalWidth || img.width || 1);
  const ih = Math.max(1, img.naturalHeight || img.height || 1);
  const scale = Math.min(availW / iw, availH / ih);
  const w = iw * scale;
  const h = ih * scale;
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

function vaultReelFileName(projectTitle: string): string {
  const slug = projectTitle.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "") || "vault";
  return `esi-vault-${slug}.webm`;
}

/** Export a vertical social reel scrubbing vault viewport captures. */
export function ChronicleVaultReelExport({
  projectTitle,
  frames,
  creatorHandle,
  iconTrigger = false,
}: Props) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const builtFileRef = useRef<File | null>(null);

  const imageFrames = useMemo(
    () => frames.filter((f) => f.previewUrl && f.previewKind === "image"),
    [frames],
  );
  const exportFrames = useMemo(
    () => sampleExportFrames(imageFrames, II1_SHARE_EXPORT_MAX_FRAMES),
    [imageFrames],
  );

  const buildReelFile = useCallback(
    async (onProgress?: (label: string) => void): Promise<File> => {
      if (exportFrames.length < 2) {
        throw new Error("Need at least 2 viewport captures. Keep modeling in Rhino, then try again.");
      }
      if (typeof MediaRecorder === "undefined") {
        throw new Error("Video export is not supported in this browser.");
      }

      onProgress?.("Loading frames…");
      const canvas = canvasRef.current ?? document.createElement("canvas");
      canvas.width = REEL_WIDTH;
      canvas.height = REEL_HEIGHT;
      canvasRef.current = canvas;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas not available");

      const images: { img: HTMLImageElement; label: string }[] = [];
      for (const frame of exportFrames) {
        try {
          const img = await loadImageViaFetch(frame.previewUrl!);
          images.push({ img, label: frame.label });
        } catch {
          /* skip unloadable frame; continue like II.I process export */
        }
      }
      if (images.length < 2) {
        throw new Error(
          "Could not load vault frame images. Refresh Chronicle, then try again.",
        );
      }

      const stream = canvas.captureStream(30);
      const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp9")
        ? "video/webm;codecs=vp9"
        : MediaRecorder.isTypeSupported("video/webm")
          ? "video/webm"
          : "";
      if (!mimeType) {
        for (const track of stream.getTracks()) track.stop();
        throw new Error("This browser cannot encode .webm video.");
      }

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
        onProgress?.(`Rendering ${i + 1} / ${images.length}`);
        drawFrame(ctx, images[i].img, images[i].label, creatorHandle ?? null, projectTitle);
        await new Promise((r) => setTimeout(r, FRAME_MS));
      }
      recorder.stop();
      const blob = await done;
      for (const track of stream.getTracks()) track.stop();
      canvas.width = 0;
      canvas.height = 0;

      const name = vaultReelFileName(projectTitle);
      return new File([blob], name, { type: mimeType });
    },
    [creatorHandle, exportFrames, projectTitle],
  );

  const ensureReelFile = useCallback(
    async (onProgress?: (label: string) => void): Promise<File> => {
      if (builtFileRef.current && builtFileRef.current.size > 0) {
        return builtFileRef.current;
      }
      const file = await buildReelFile(onProgress);
      builtFileRef.current = file;
      return file;
    },
    [buildReelFile],
  );

  const downloadReel = useCallback(async () => {
    setBusy(true);
    setError(null);
    setProgress("Loading frames…");
    try {
      const file = await ensureReelFile((label) => setProgress(label));
      const outcome = await saveIi1MediaFilesToDevice([file]);
      if (outcome === "cancelled") {
        setProgress(null);
        return;
      }
      if (outcome === "shared") {
        setProgress("Share sheet opened. Save the video to Photos or Files.");
        return;
      }
      if (outcome === "downloaded") {
        setProgress("Saved. Upload to TikTok, Reels, or Shorts.");
        return;
      }
      if (outcome === "opened") {
        setProgress("Opened video. Use Share / Save from the browser menu.");
        return;
      }
      setError("Could not save the reel on this device.");
      setProgress(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Export failed");
      setProgress(null);
    } finally {
      setBusy(false);
    }
  }, [ensureReelFile]);

  const shareReel = useCallback(async () => {
    setBusy(true);
    setError(null);
    setProgress("Loading frames…");
    try {
      const file = await ensureReelFile((label) => setProgress(label));
      const filesOutcome = await shareFilesOnly([file]);
      if (filesOutcome === "shared") {
        setProgress("Shared.");
        return;
      }
      if (filesOutcome === "cancelled") {
        setProgress(null);
        return;
      }

      const pageUrl =
        typeof window !== "undefined" ? window.location.href.split("#")[0] || window.location.href : "";
      const handleBit = creatorHandle?.trim()
        ? ` @${creatorHandle.replace(/^@/, "")}`
        : "";
      const linkOutcome = await shareFileOrLink({
        file,
        title: projectTitle,
        text: `${projectTitle} vault reel on @esi${handleBit}`,
        url: pageUrl || DOUD_PUBLIC_ORIGIN,
      });
      if (linkOutcome === "shared_file" || linkOutcome === "shared_link") {
        setProgress("Shared.");
        return;
      }
      if (linkOutcome === "copied") {
        setProgress("Link copied.");
        return;
      }
      if (linkOutcome === "cancelled") {
        setProgress(null);
        return;
      }
      setError("Sharing is unavailable here. Try Download instead.");
      setProgress(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Share failed");
      setProgress(null);
    } finally {
      setBusy(false);
    }
  }, [creatorHandle, ensureReelFile, projectTitle]);

  const openModal = useCallback(() => {
    builtFileRef.current = null;
    setError(null);
    setProgress(null);
    setOpen(true);
  }, []);

  if (imageFrames.length < 2) return null;

  const stepCopy =
    exportFrames.length < imageFrames.length
      ? `${exportFrames.length} of ${imageFrames.length} steps`
      : `${imageFrames.length} steps`;

  return (
    <>
      {iconTrigger ? (
        <VaultIconButton
          label="Reel"
          icon={<VaultReelIcon />}
          title="Share a vertical vault reel"
          showLabel
          onClick={openModal}
        />
      ) : (
        <Button variant="secondary" type="button" onClick={openModal}>
          Share vault reel
        </Button>
      )}

      {open ? (
        <div className="esi-vault-reel-modal" role="dialog" aria-labelledby="esi-vault-reel-title">
          <div className="esi-vault-reel-modal__backdrop" onClick={() => !busy && setOpen(false)} />
          <div className="esi-vault-reel-modal__panel">
            <h3 id="esi-vault-reel-title" className="esi-vault-reel-modal__title">
              Vault reel for social
            </h3>
            <p className="esi-vault-reel-modal__copy">
              Exports a vertical video ({stepCopy}) with <strong>@esi</strong>
              {creatorHandle ? (
                <>
                  {" "}
                  and <strong>@{creatorHandle.replace(/^@/, "")}</strong>
                </>
              ) : null}{" "}
              ready for TikTok, Reels, or Shorts.
            </p>
            {error ? <p className="esi-vault-reel-modal__error">{error}</p> : null}
            {progress ? <p className="esi-vault-reel-modal__progress">{progress}</p> : null}
            <div className="esi-vault-reel-modal__actions">
              <Button variant="primary" type="button" disabled={busy} onClick={() => void shareReel()}>
                {busy ? "Working…" : "Share"}
              </Button>
              <Button
                variant="secondary"
                type="button"
                disabled={busy}
                onClick={() => void downloadReel()}
              >
                {busy ? "Working…" : "Download .webm"}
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
