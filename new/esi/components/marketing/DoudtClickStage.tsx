"use client";

import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import { DoudFilm } from "@/components/doud-film/DoudFilm";
import { DoudMachine } from "@/components/doud-film/DoudMachine";
import { VisitorConnect } from "@/components/marketing/VisitorConnect";
import { DOUD_FILM_WORLD, type DoudFilmId } from "@/lib/doud-film/clips";
import { DOUD_INSTAGRAM_HREF, DOUD_X_HREF, DOUDT_CLICK_PATH } from "@/lib/nav/public-site-menu";
import type { EsiTheme } from "@/lib/theme/resolve-esi-theme";
import { useEsiTheme } from "@/lib/theme/use-esi-theme";
import type { WaitlistJoined } from "@/lib/waitlist/join-client";
import { MARKETING_WAITLIST_TIER_SNEAK_PEEK } from "@/lib/waitlist/marketing-tiers";
import "@/components/doud-film/doud-film.css";

function DoudtClickStill() {
  const [clicked, setClicked] = useState(false);

  return (
    <div className="esi-doudt-click">
      {!clicked ? (
        <button
          type="button"
          className="esi-doudt-click__trap"
          onClick={() => setClicked(true)}
          aria-label="Do not click"
        >
          <span className="esi-doudt-click__hint">Doud&apos;t click.</span>
        </button>
      ) : (
        <div className="esi-doudt-click__reveal" role="status">
          <Image
            src="/landing/doud-campus-douding.png"
            alt=""
            width={280}
            height={280}
            className="esi-doudt-click__doud"
            priority
          />
          <p className="esi-doudt-click__line">I told you Doud&apos;t.</p>
        </div>
      )}
    </div>
  );
}

type Step = "warn" | "caught" | "world" | "book";
type Years = 1 | 2 | 3;

const BOOKING_KEY = "esi-doud-booking";
const DRAFT_KEY = "esi-doud-booking-draft";

function DoudtClickDark() {
  const [step, setStep] = useState<Step>("warn");
  const [playId, setPlayId] = useState(0);
  const [clip, setClip] = useState<DoudFilmId>("slow");
  const [years, setYears] = useState<Years | null>(null);
  const [social, setSocial] = useState("");
  const [joined, setJoined] = useState<WaitlistJoined | null>(null);
  const [shareNote, setShareNote] = useState("Not shared yet.");

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(DRAFT_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw) as { years?: number; social?: string };
      if (saved.years === 1 || saved.years === 2 || saved.years === 3) {
        setYears(saved.years);
        setSocial(typeof saved.social === "string" ? saved.social : "");
        setStep("book");
      }
    } catch {
      /* a fresh visit still starts at the warning */
    }
  }, []);

  const slotLabel = useMemo(() => {
    if (!years) return "";
    const when = new Date();
    when.setFullYear(when.getFullYear() + years);
    return when.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
  }, [years]);

  function remember(next: WaitlistJoined) {
    setJoined(next);
    try {
      localStorage.setItem(
        BOOKING_KEY,
        JSON.stringify({ email: "", years, social, place: next.displayLabel, share: shareNote }),
      );
    } catch {
      /* the queue number still lives on the waitlist */
    }
  }

  async function share() {
    if (!joined) return;
    const text = `I'm in the Doud queue, #${joined.displayLabel}.`;
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: "Doud", text, url: joined.shareUrl });
        setShareNote("Shared.");
        return;
      } catch {
        /* opened nothing */
      }
    }
    window.open(
      `https://twitter.com/intent/tweet?text=${encodeURIComponent(`${text} ${joined.shareUrl}`)}`,
      "_blank",
      "noopener,noreferrer",
    );
    setShareNote("Shared on X.");
  }

  return (
    <div className="esi-doud-stage">
      {step === "warn" ? (
        <>
          <h1 className="esi-public-queue__headline">I told you Doud&apos;t</h1>
          <button
            type="button"
            className="esi-doud-trap"
            aria-label="I told you Doud't"
            onClick={() => {
              setClip("laugh");
              setPlayId((value) => value + 1);
              setStep("caught");
            }}
          >
            <DoudFilm clip="slow" button />
          </button>
        </>
      ) : null}

      {step === "caught" ? (
        <>
          <DoudFilm clip="laugh" playId={playId} button />
          <p className="esi-doudt-click__line">oooh you d&apos;ud</p>
          <button type="button" className="esi-doud-connect__google" onClick={() => setStep("world")}>
            click anyway
          </button>
        </>
      ) : null}

      {step === "world" ? (
        <>
          <DoudMachine clip={clip} playId={playId} tapeIndex={playId} />
          <div className="esi-doud-world" aria-label="Doud animations">
            {DOUD_FILM_WORLD.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setClip(item.id);
                  setPlayId((value) => value + 1);
                }}
              >
                {item.label}
              </button>
            ))}
          </div>
          <p className="esi-public-queue__subline">Pick a time that is still far away.</p>
          <div className="esi-doud-slots" aria-label="Years out">
            {([1, 2, 3] as const).map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => {
                  setYears(value);
                  setStep("book");
                  try {
                    sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ years: value, social }));
                  } catch {
                    /* this visit still has the slot */
                  }
                }}
              >
                {value} {value === 1 ? "year" : "years"}
              </button>
            ))}
          </div>
        </>
      ) : null}

      {step === "book" && years ? (
        <>
          <h1 className="esi-public-queue__headline">{slotLabel}</h1>
          <p className="esi-public-queue__subline">
            You are in a queue. That is why this slot is the time available.
          </p>
          {joined ? (
            <>
              <p className="esi-doud-place">#{joined.displayLabel}</p>
              <p className="esi-public-queue__subline">
                see what is possible when physical creation moves with time.
              </p>
              <p className="esi-doud-status">{shareNote}</p>
              <div className="esi-doud-share">
                <button type="button" onClick={() => void share()}>
                  Share
                </button>
                <a href={DOUD_X_HREF} target="_blank" rel="noopener noreferrer" onClick={() => setShareNote("Shared on X.")}>
                  X
                </a>
                <a
                  href={DOUD_INSTAGRAM_HREF}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setShareNote("Shared on Instagram.")}
                >
                  Instagram
                </a>
              </div>
            </>
          ) : (
            <>
              <label className="esi-public-queue__email">
                <span className="sr-only">Social handle</span>
                <input
                  className="esi-public-queue__input"
                  value={social}
                  onChange={(event) => {
                    const next = event.target.value;
                    setSocial(next);
                    if (!years) return;
                    try {
                      sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ years, social: next }));
                    } catch {
                      /* the handle still submits from this field */
                    }
                  }}
                  placeholder="@handle"
                  autoComplete="username"
                  maxLength={40}
                />
              </label>
              <VisitorConnect
                tier={MARKETING_WAITLIST_TIER_SNEAK_PEEK}
                nextPath={DOUDT_CLICK_PATH}
                social={social}
                years={years}
                emailLabel="Join the queue"
                onJoined={remember}
              />
            </>
          )}
        </>
      ) : null}
    </div>
  );
}

export function DoudtClickStage({ theme = "light" }: { theme?: EsiTheme }) {
  const live = useEsiTheme(theme);
  if (live !== "dark") return <DoudtClickStill />;
  return <DoudtClickDark />;
}
