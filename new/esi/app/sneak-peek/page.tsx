import type { Metadata } from "next";
import Link from "next/link";
import { DoudClip } from "@/components/landing-aba/DoudClip";
import { DOUD_CLIPS } from "@/components/landing-aba/doud-clips";
import { PublicMarketingShell } from "@/components/marketing/PublicMarketingShell";
import { buildPageMetadata } from "@/lib/seo/site-metadata";
import "@/app/public-marketing.css";

/** Each clip is the recording, a caption, and a join douds button. */
const SNEAK_PEEK_CLIPS = [
  DOUD_CLIPS.blender,
  DOUD_CLIPS.freecad,
  DOUD_CLIPS.hey,
  DOUD_CLIPS.inkscape,
] as const;

export const metadata: Metadata = buildPageMetadata({
  title: "sneak peek",
  description:
    "Doud sketches on a model in Blender, draws on a chair in FreeCAD, builds a box from Inkscape, and sketches a chair in Inkscape.",
  path: "/sneak-peek",
});

function JoinDouds() {
  return (
    <p className="doud-peek__cta">
      <Link href="/waitlist" className="esi-landing__begin esi-landing__begin--quiet">
        <span className="esi-landing__begin-bracket" aria-hidden="true">
          [
        </span>
        <span className="esi-landing__begin-label">join douds</span>
        <span className="esi-landing__begin-bracket" aria-hidden="true">
          ]
        </span>
      </Link>
    </p>
  );
}

export default function SneakPeekPage() {
  return (
    <PublicMarketingShell>
      <div className="esi-public-marketing__copy">
        <h1>sneak peek</h1>
        <p className="doud-peek__lede">Doud in the apps you already use.</p>
        {SNEAK_PEEK_CLIPS.map((clip) => (
          <section key={clip.src} className="doud-peek__block">
            <figure>
              <DoudClip {...clip} className="doud-peek__video" />
              <figcaption>{clip.label}</figcaption>
            </figure>
            <JoinDouds />
          </section>
        ))}
      </div>
    </PublicMarketingShell>
  );
}
