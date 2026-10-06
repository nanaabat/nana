import { Fragment, type ReactNode } from "react";
import Link from "next/link";
import { ArcChronicleMark, type ChronicleAct } from "@/components/landing-aba/ArcChronicleMark";
import {
  LandingChronicleBand,
  LandingHeroBand,
  LandingRememberBand,
} from "@/components/landing-aba/LandingBands";
import { LandingChangelog } from "@/components/landing-aba/LandingChangelog";
import {
  LandingCloserLook,
  LandingCompareWays,
  LandingFeatureStories,
  LandingFilm,
  LandingNeoFeature,
  LandingOneMoreThing,
  LandingOooReveal,
  LandingScrollStory,
  LandingVerseFilm,
} from "@/components/landing-aba/LandingDeferredSections";
import { LandingDoudCampusStrip } from "@/components/landing-aba/LandingDoudCampusStrip";
import { LandingJoinTeam } from "@/components/landing-aba/LandingJoinTeam";
import { LandingTeamThoughts } from "@/components/landing-aba/LandingTeamThoughts";

/** Local story-order studies. `/` keeps the live order; these render under /dev/arc/*. */
export const LANDING_ARCS = ["current", "story", "rewind"] as const;
export type LandingArc = (typeof LANDING_ARCS)[number];
export type LandingStudyArc = Exclude<LandingArc, "current">;

export const LANDING_ARC_LABEL: Record<LandingArc, string> = {
  current: "Current",
  story: "Story",
  rewind: "Rewind",
};

type SectionKey =
  | "opening"
  | "compare"
  | "chronicle"
  | "film"
  | "verse"
  | "neo"
  | "notes"
  | "closer"
  | "ooo"
  | "omt"
  | "remember"
  | "campus"
  | "changelog"
  | "thoughts"
  | "join";

type Mark = { mark: string; line: string; chronicle?: ChronicleAct };
type Beat = SectionKey | Mark;

const SECTIONS: Record<SectionKey, () => ReactNode> = {
  opening: () => (
    <>
      <LandingHeroBand />
      <LandingScrollStory />
      <div className="esi-scroll-story-exit" aria-hidden="true" />
    </>
  ),
  compare: () => <LandingCompareWays />,
  chronicle: () => <LandingChronicleBand />,
  film: () => <LandingFilm />,
  verse: () => <LandingVerseFilm />,
  neo: () => <LandingNeoFeature />,
  notes: () => <LandingFeatureStories />,
  closer: () => <LandingCloserLook />,
  ooo: () => <LandingOooReveal />,
  omt: () => <LandingOneMoreThing />,
  remember: () => <LandingRememberBand />,
  campus: () => <LandingDoudCampusStrip />,
  changelog: () => <LandingChangelog />,
  thoughts: () => <LandingTeamThoughts />,
  join: () => <LandingJoinTeam />,
};

/**
 * story: hook, problem, proof (one person, two people, two tools, full pipeline),
 * under the hood, one more thing as the finale, one ask, then the company.
 *
 * rewind: the page moves like a Chronicle. Finished work first, scrub back through
 * how it became, the timelines not taken, proof it holds, then commit forward.
 * Each mark is a checkpoint on the same shot's timeline (see ArcChronicleMark).
 */
const ARC_BEATS: Record<LandingStudyArc, readonly Beat[]> = {
  story: [
    "opening",
    "compare",
    "chronicle",
    "film",
    "verse",
    "neo",
    "notes",
    "closer",
    "ooo",
    "omt",
    "remember",
    "campus",
    "changelog",
    "thoughts",
    "join",
  ],
  rewind: [
    "opening",
    { mark: "Final", line: "What you made.", chronicle: "final" },
    "neo",
    { mark: "Rewind", line: "How it became.", chronicle: "rewind" },
    "chronicle",
    "notes",
    "omt",
    { mark: "Branch", line: "The timelines you didn't take.", chronicle: "branch" },
    "compare",
    "film",
    "verse",
    { mark: "Seal", line: "It holds.", chronicle: "seal" },
    "ooo",
    "closer",
    { mark: "Commit", line: "What comes next.", chronicle: "commit" },
    "remember",
    "campus",
    "changelog",
    "thoughts",
    "join",
  ],
};

function ArcMark({ index, mark, line }: Mark & { index: number }) {
  return (
    <div className="esi-arc-mark" role="separator" aria-label={`${mark}. ${line}`}>
      <div className="esi-arc-mark__rail" aria-hidden>
        <span className="esi-arc-mark__dot" />
      </div>
      <p className="esi-arc-mark__stamp" aria-hidden>
        {String(index).padStart(2, "0")} · {mark}
      </p>
      <p className="esi-arc-mark__line" aria-hidden>
        {line}
      </p>
    </div>
  );
}

export function LandingArcBody({ arc }: { arc: LandingStudyArc }) {
  let markIndex = 0;
  return (
    <>
      {ARC_BEATS[arc].map((beat) => {
        if (typeof beat === "string") {
          return <Fragment key={beat}>{SECTIONS[beat]()}</Fragment>;
        }
        markIndex += 1;
        if (beat.chronicle) {
          return (
            <ArcChronicleMark
              key={beat.mark}
              index={markIndex}
              mark={beat.mark}
              line={beat.line}
              act={beat.chronicle}
            />
          );
        }
        return <ArcMark key={beat.mark} index={markIndex} {...beat} />;
      })}
    </>
  );
}

/** Floating picker so the three orders can be flipped side by side on localhost. */
export function LandingArcSwitch({ active }: { active: LandingArc }) {
  return (
    <nav className="esi-arc-switch" aria-label="Landing story order">
      {LANDING_ARCS.map((arc) => (
        <Link
          key={arc}
          href={`/dev/arc/${arc}`}
          className={`esi-arc-switch__link${arc === active ? " is-active" : ""}`}
          aria-current={arc === active ? "page" : undefined}
        >
          {LANDING_ARC_LABEL[arc]}
        </Link>
      ))}
    </nav>
  );
}
