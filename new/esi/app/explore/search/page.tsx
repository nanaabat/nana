import { Ii1DesktopShell } from "@/components/feed/Ii1DesktopShell";
import { Ii1SearchMasonry } from "@/components/feed/Ii1SearchMasonry";

export default function ExploreSearchPage() {
  return (
    <Ii1DesktopShell active="search">
      <Ii1SearchMasonry />
    </Ii1DesktopShell>
  );
}
