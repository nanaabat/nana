import { Ii1DesktopShell } from "@/components/feed/Ii1DesktopShell";
import { Ii1CreatePost } from "@/components/feed/Ii1CreatePost";

export default function ExploreCreatePage() {
  return (
    <Ii1DesktopShell active="create">
      <Ii1CreatePost />
    </Ii1DesktopShell>
  );
}
