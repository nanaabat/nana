import Link from "next/link";
import { DemoBanner } from "@/components/demo/DemoBanner";
import { DEMO_ACTIVITY_STATS, DEMO_HANDLE } from "@/lib/demo/showcase-data";

export default function DemoHubPage() {
  return (
    <>
      <DemoBanner active="hub" />
      <div className="esi-demo-page">
        <h1 className="esi-demo-hub__title">See Esi before you ship</h1>
        <p className="esi-demo-hub__lede">
          Full preview with sample data — public portfolio with photos and video, plus a time machine with{" "}
          {DEMO_ACTIVITY_STATS.vaults} vaults and {DEMO_ACTIVITY_STATS.totalCommits} commits. Scrub every
          version on the machine.
        </p>

        <div className="esi-demo-hub__grid">
          <Link href="/demo/profile" className="esi-demo-hub__card">
            <h2>Public profile</h2>
            <p>
              Visitor view — @{DEMO_HANDLE}, portfolio feed with photos, clips, vault updates, and who-you-are
              moments.
            </p>
            <span className="esi-demo-hub__stat">
              {DEMO_ACTIVITY_STATS.publicMoments} feed moments · 3 public vaults
            </span>
          </Link>

          <Link href="/demo/studio" className="esi-demo-hub__card">
            <h2>Time machine</h2>
            <p>
              Seven projects on the Chronicle — 4 to 15 versions each. Scrub the rail, filmstrip, and viewport
              to see the project at every save.
            </p>
            <span className="esi-demo-hub__stat">
              {DEMO_ACTIVITY_STATS.vaults} vaults · {DEMO_ACTIVITY_STATS.totalCommits} commits
            </span>
          </Link>
        </div>
      </div>
    </>
  );
}
