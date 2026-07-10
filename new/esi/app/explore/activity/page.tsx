import { Ii1DesktopShell } from "@/components/feed/Ii1DesktopShell";
import { Ii1ActivityView } from "@/components/feed/Ii1ActivityView";

export default function ExploreActivityPage() {
  return (
    <Ii1DesktopShell active="activity">
      <Ii1ActivityView />
    </Ii1DesktopShell>
  );
}
