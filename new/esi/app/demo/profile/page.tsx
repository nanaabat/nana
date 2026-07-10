import { DemoBanner } from "@/components/demo/DemoBanner";
import { PublicProfileView } from "@/components/feed/PublicProfileView";
import {
  DEMO_PUBLIC_MOMENTS,
  DEMO_PUBLIC_PROFILE,
  DEMO_PUBLIC_PROJECTS,
} from "@/lib/demo/showcase-data";
import "@/app/signup-chronicle.css";
import "@/app/ii-i-public.css";

export default function DemoProfilePage() {
  return (
    <>
      <DemoBanner active="profile" />
      <PublicProfileView
        profile={DEMO_PUBLIC_PROFILE}
        moments={DEMO_PUBLIC_MOMENTS}
        publicProjects={DEMO_PUBLIC_PROJECTS}
        isOwner={false}
        vaultLinkOverride="/demo/studio"
      />
    </>
  );
}
