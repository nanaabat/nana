import { redirect } from "next/navigation";
import { Ii1ActivityView, type Ii1ActivityItem } from "@/components/feed/Ii1ActivityView";
import { PortfolioIi1Frame } from "@/components/portfolio/PortfolioIi1Frame";
import { getCurrentUser } from "@/lib/auth/session";
import { listLikedIds, listSavedIds } from "@/lib/db/ii1-engagement";
import { ensureProfileForUser, getProfileByUserId, listMomentsForUser } from "@/lib/db/profiles";

export const dynamic = "force-dynamic";

/** Portfolio Activity = same data as /explore/activity. */
export default async function PortfolioActivityPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/portfolio/activity");

  await ensureProfileForUser(user);
  const row = await getProfileByUserId(user.id);
  const handle = row?.handle ?? "you";

  const [moments, saved, liked] = await Promise.all([
    listMomentsForUser(user.id),
    listSavedIds(user.id).catch(() => [] as string[]),
    listLikedIds(user.id).catch(() => [] as string[]),
  ]);

  const items: Ii1ActivityItem[] = [];

  for (const m of moments.slice(0, 24)) {
    items.push({
      id: `pub-${m.id}`,
      who: handle,
      text: `published "${(m.caption || m.projectTitle || "process").slice(0, 64)}"`,
      when: m.createdAt,
      href: `/u/${handle}#ii1-post-${m.id}`,
    });
  }

  for (const id of saved.slice(0, 12)) {
    items.push({
      id: `save-${id}`,
      who: handle,
      text: `saved a process (${id.slice(0, 8)}…)`,
      when: new Date().toISOString(),
      href: `/dashboard`,
    });
  }

  for (const id of liked.slice(0, 12)) {
    items.push({
      id: `like-${id}`,
      who: handle,
      text: `liked a process (${id.slice(0, 8)}…)`,
      when: new Date().toISOString(),
      href: `/dashboard`,
    });
  }

  items.sort((a, b) => b.when.localeCompare(a.when));

  return (
    <PortfolioIi1Frame>
      <Ii1ActivityView items={items} />
    </PortfolioIi1Frame>
  );
}
