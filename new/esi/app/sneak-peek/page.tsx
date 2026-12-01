import type { Metadata } from "next";
import Link from "next/link";
import { PublicMarketingShell } from "@/components/marketing/PublicMarketingShell";
import { buildPageMetadata } from "@/lib/seo/site-metadata";
import "@/app/public-marketing.css";

/** Add the next clip here. Each one is a video, a caption, and a join douds button. */
const SNEAK_PEEK_CLIPS = [
  {
    src: "/doud-clips/doud-freecad-sketch-on-chair.mp4",
    caption: "Doud draws on the chair in FreeCAD.",
  },
  {
    src: "/doud-clips/doud-hey-doud-inkscape-to-blender.mp4",
    caption: "Hey Doud in Inkscape. A 120 by 80 by 40 mm box, then Build it in Blender.",
  },
  {
    src: "/doud-clips/doud-mascot-pearl-matte.mp4",
    caption: "Doud, in pearl and matte.",
  },
] as const;

export const metadata: Metadata = buildPageMetadata({
  title: "sneak peek",
  description: "Doud drawing on a chair in FreeCAD, then Hey Doud from Inkscape to Blender.",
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
              <video className="doud-peek__video" src={clip.src} controls playsInline preload="metadata" />
              <figcaption>{clip.caption}</figcaption>
            </figure>
            <JoinDouds />
          </section>
        ))}
      </div>
    </PublicMarketingShell>
  );
}
