import { DemoBanner } from "@/components/demo/DemoBanner";
import { Ii1DesktopShell } from "@/components/feed/Ii1DesktopShell";
import { PublicProfileView } from "@/components/feed/PublicProfileView";
import {
  DEMO_PUBLIC_MOMENTS,
  DEMO_PUBLIC_PROFILE,
  DEMO_PUBLIC_PROJECTS,
} from "@/lib/demo/showcase-data";
import "@/app/ii1-feed.css";

export default function DemoProfilePage() {
  return (
    <>
      <DemoBanner active="profile" />
      <Ii1DesktopShell active="explore">
        <PublicProfileView
          profile={DEMO_PUBLIC_PROFILE}
          moments={DEMO_PUBLIC_MOMENTS}
          publicProjects={DEMO_PUBLIC_PROJECTS}
          isOwner={false}
          vaultLinkOverride="/demo/studio"
        />
      </Ii1DesktopShell>
    </>
  );
}
