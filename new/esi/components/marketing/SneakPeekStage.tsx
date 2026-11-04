"use client";

import { useMemo, useState, type FormEvent } from "react";
import { DoudMachine } from "@/components/doud-film/DoudMachine";
import { VisitorConnect } from "@/components/marketing/VisitorConnect";
import { DOUD_FILM } from "@/lib/doud-film/clips";
import { DOUD_INSTAGRAM_HREF, SNEAK_PEEK_PATH } from "@/lib/nav/public-site-menu";
import { joinWaitlist, type WaitlistJoined } from "@/lib/waitlist/join-client";
import { MARKETING_WAITLIST_TIER_SNEAK_PEEK } from "@/lib/waitlist/marketing-tiers";

type Props = {
  referralCode?: string | null;
};

const LINE_DOTS = 5;

export function SneakPeekStage({ referralCode }: Props) {
  const [joined, setJoined] = useState<WaitlistJoined | null>(null);
  const [statusEmail, setStatusEmail] = useState("");
  const [statusError, setStatusError] = useState<string | null>(null);
  const [shareNote, setShareNote] = useState("Not shared yet.");
  const [checking, setChecking] = useState(false);

  const youIndex = useMemo(() => {
    const groups = Math.floor((joined?.referralCount ?? 0) / 3);
    return Math.max(0, 3 - groups);
  }, [joined]);

  async function share(kind: "social" | "image") {
    if (!joined) return;
    const text = `I'm #${joined.displayLabel} on the Doud line.`;
    if (kind === "social") {
      if (typeof navigator.share === "function") {
        try {
          await navigator.share({ title: "Doud", text, url: joined.shareUrl });
          setShareNote("Shared. Your place can move after 3 people join.");
          return;
        } catch {
          /* fall through to the public apps */
        }
      }
      window.open(
        `https://twitter.com/intent/tweet?text=${encodeURIComponent(`${text} ${joined.shareUrl}`)}`,
        "_blank",
        "noopener,noreferrer",
      );
      setShareNote("Opened X. Your place can move after 3 people join.");
      return;
    }
    await saveCard(joined.displayLabel);
    setShareNote("Image saved. Your place can move after 3 people join.");
  }

  async function checkStatus(event: FormEvent) {
    event.preventDefault();
    setChecking(true);
    setStatusError(null);
    try {
      const result = await joinWaitlist({
        tier: MARKETING_WAITLIST_TIER_SNEAK_PEEK,
        email: statusEmail,
        ref: referralCode,
      });
      if (!result.ok) {
        setStatusError(result.error);
        return;
      }
      setJoined(result.joined);
    } finally {
      setChecking(false);
    }
  }

  return (
    <div className="esi-doud-stage">
      <DoudMachine clip="slow" tapeIndex={youIndex} />
      <h1 className="esi-public-queue__headline">The line is moving.</h1>
      <p className="esi-public-queue__subline">Watch Doud, then take a place.</p>
      {joined ? (
        <>
          <p className="esi-doud-place">#{joined.displayLabel}</p>
          <p className="esi-public-queue__subline">Refer 3 people to move higher.</p>
          <ol className="esi-doud-timeline" aria-label="The line">
            {Array.from({ length: LINE_DOTS }, (_, index) => (
              <li key={index} className={index === youIndex ? "is-you" : undefined} />
            ))}
          </ol>
          <p className="esi-doud-status">{shareNote}</p>
          <div className="esi-doud-share">
            <button type="button" onClick={() => void share("social")}>
              Share
            </button>
            <a
              href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(`I'm #${joined.displayLabel} on the Doud line. ${joined.shareUrl}`)}`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setShareNote("Shared on X. Your place can move after 3 people join.")}
            >
              X
            </a>
            <a
              href={DOUD_INSTAGRAM_HREF}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setShareNote("Shared on Instagram. Your place can move after 3 people join.")}
            >
              Instagram
            </a>
            <button type="button" onClick={() => void share("image")}>
              Save image
            </button>
          </div>
          <p className="esi-public-queue__subline">
            <a href={joined.shareUrl}>{joined.shareUrl}</a>
          </p>
        </>
      ) : (
        <VisitorConnect
          tier={MARKETING_WAITLIST_TIER_SNEAK_PEEK}
          nextPath={SNEAK_PEEK_PATH}
          referralCode={referralCode}
          emailLabel="Continue with email"
          joinWhenSignedIn
          onJoined={setJoined}
        />
      )}
      <form className="esi-doud-connect__form" onSubmit={checkStatus} aria-label="Check your place">
        <p className="esi-public-queue__subline">You can check your status here.</p>
        <label className="esi-public-queue__email">
          <span className="sr-only">Email</span>
          <input
            type="email"
            required
            value={statusEmail}
            onChange={(event) => setStatusEmail(event.target.value)}
            placeholder="you@studio.com"
            autoComplete="email"
            className="esi-public-queue__input"
          />
        </label>
        <button type="submit" className="esi-public-queue__submit" disabled={checking}>
          {checking ? "Checking…" : "Check status"}
        </button>
      </form>
      {statusError ? (
        <p className="esi-public-queue__error" role="alert">
          {statusError}
        </p>
      ) : null}
    </div>
  );
}

async function saveCard(place: string) {
  const img = new Image();
  img.src = DOUD_FILM.poster;
  await img.decode();
  const canvas = document.createElement("canvas");
  canvas.width = 800;
  canvas.height = 900;
  const pen = canvas.getContext("2d");
  if (!pen) return;
  const dark = document.documentElement.dataset.esiTheme === "dark";
  pen.fillStyle = dark ? "#141414" : "#f3f3f3";
  pen.fillRect(0, 0, 800, 900);
  pen.drawImage(img, 140, 80, 520, 520);
  pen.fillStyle = dark ? "#f5f5f5" : "#141414";
  pen.font = "600 52px system-ui, sans-serif";
  pen.textAlign = "center";
  pen.fillText(`#${place}`, 400, 700);
  pen.font = "500 26px system-ui, sans-serif";
  pen.fillText("Douding your time machine", 400, 770);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) return;
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "doud-place.png";
  link.click();
  URL.revokeObjectURL(url);
}
