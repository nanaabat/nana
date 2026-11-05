"use client";

import { useRef, useState, type PointerEvent } from "react";
import { VisitorConnect } from "@/components/marketing/VisitorConnect";
import { useEsiTheme } from "@/lib/theme/use-esi-theme";
import "@/components/doud-film/doud-film.css";
import { BECOMING_DOUD_PATH } from "@/lib/nav/public-site-menu";
import type { WaitlistJoined } from "@/lib/waitlist/join-client";
import { MARKETING_WAITLIST_TIER_BECOMING_DOUD } from "@/lib/waitlist/marketing-tiers";

type Props = {
  referralCode?: string | null;
};

export function BecomingDoudStage({ referralCode }: Props) {
  const theme = useEsiTheme();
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
      <h1 className="esi-public-queue__headline">Becoming Doud</h1>
      <p className="esi-public-queue__subline">Help shape a new way to create your dream car.</p>
      {joined ? (
        <>
          <p className="esi-doud-place">#{joined.displayLabel}</p>
          {theme === "dark" ? (
            <>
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
          ) : null}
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
