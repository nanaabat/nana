import { Ii1DesktopShell } from "@/components/feed/Ii1DesktopShell";
import { Ii1ProfileView } from "@/components/feed/Ii1ProfileView";

export default function ExploreProfilePage() {
  return (
    <Ii1DesktopShell active="profile">
      <Ii1ProfileView />
    </Ii1DesktopShell>
  );
}
