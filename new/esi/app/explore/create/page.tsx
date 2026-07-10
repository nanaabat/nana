import { redirect } from "next/navigation";
import { Ii1DesktopShell } from "@/components/feed/Ii1DesktopShell";
import { Ii1CreatePost } from "@/components/feed/Ii1CreatePost";
import { getCurrentUser } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export default async function ExploreCreatePage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/explore/create");
  }

  return (
    <Ii1DesktopShell active="create">
      <Ii1CreatePost />
    </Ii1DesktopShell>
  );
}
