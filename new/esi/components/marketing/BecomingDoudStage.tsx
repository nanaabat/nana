"use client";

import Image from "next/image";
import { useRef, useState, type PointerEvent } from "react";
import { DoudMachine } from "@/components/doud-film/DoudMachine";
import { MarketingEmailQueue } from "@/components/marketing/MarketingEmailQueue";
import { VisitorConnect } from "@/components/marketing/VisitorConnect";
import "@/components/doud-film/doud-film.css";
import { BECOMING_DOUD_PATH } from "@/lib/nav/public-site-menu";
import type { EsiTheme } from "@/lib/theme/resolve-esi-theme";
import { useEsiTheme } from "@/lib/theme/use-esi-theme";
import type { WaitlistJoined } from "@/lib/waitlist/join-client";
import { MARKETING_WAITLIST_TIER_BECOMING_DOUD } from "@/lib/waitlist/marketing-tiers";

type Props = {
  referralCode?: string | null;
  theme?: EsiTheme;
};

function BecomingDoudDark({ referralCode }: Props) {
  const [joined, setJoined] = useState<WaitlistJoined | null>(null);
  const [marked, setMarked] = useState(false);
  const drawing = useRef(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  function point(event: PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  function start(event: PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    const at = point(event);
    if (!canvas || !at) return;
    drawing.current = true;
    canvas.setPointerCapture(event.pointerId);
    const pen = canvas.getContext("2d");
    if (!pen) return;
    pen.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue("--esi-text").trim() || "#111";
    pen.lineWidth = 3;
    pen.lineCap = "round";
    pen.beginPath();
    pen.moveTo(at.x, at.y);
  }

  function move(event: PointerEvent<HTMLCanvasElement>) {
    if (!drawing.current) return;
    const at = point(event);
    const pen = canvasRef.current?.getContext("2d");
    if (!at || !pen) return;
    pen.lineTo(at.x, at.y);
    pen.stroke();
    setMarked(true);
  }

  return (
    <div className="esi-doud-stage">
      <DoudMachine clip="forward" tapeIndex={4} />
      <h1 className="esi-public-queue__headline">Becoming Doud</h1>
      <p className="esi-public-queue__subline">Help shape a new way to create your dream car.</p>
      {joined ? (
        <>
          <p className="esi-doud-place">#{joined.displayLabel}</p>
          <p className="esi-public-queue__subline">Leave the first line of the car.</p>
          <canvas
            ref={canvasRef}
            className="esi-doud-canvas"
            width={640}
            height={220}
            aria-label="Draw one line"
            onPointerDown={start}
            onPointerMove={move}
            onPointerUp={() => {
              drawing.current = false;
            }}
          />
          <p className="esi-doud-status">{marked ? "That line is yours." : "One stroke is enough."}</p>
        </>
      ) : (
        <VisitorConnect
          tier={MARKETING_WAITLIST_TIER_BECOMING_DOUD}
          nextPath={BECOMING_DOUD_PATH}
          referralCode={referralCode}
          emailLabel="Sign up"
          joinWhenSignedIn
          onJoined={setJoined}
        />
      )}
    </div>
  );
}

function BecomingDoudStill({ referralCode }: Props) {
  return (
    <div className="esi-becoming-doud">
      <figure className="esi-becoming-doud__figure">
        <Image src="/landing/doud-campus-chair.png" alt="" width={220} height={220} priority />
      </figure>
      <MarketingEmailQueue
        referralCode={referralCode}
        tier={MARKETING_WAITLIST_TIER_BECOMING_DOUD}
        headline="Becoming Doud"
        subline="Early access. One line, no checkout."
        ctaLabel="Join the line"
        successHeadline="You're on the Becoming Doud list."
        successSubline="We will email you when early access opens."
        formAriaLabel="Join the Becoming Doud early access line"
      />
    </div>
  );
}

export function BecomingDoudStage({ referralCode, theme = "light" }: Props) {
  const live = useEsiTheme(theme);
  if (live !== "dark") return <BecomingDoudStill referralCode={referralCode} />;
  return <BecomingDoudDark referralCode={referralCode} />;
}
