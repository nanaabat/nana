import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { getShippedLineById } from "@/lib/db/ii1-lines";
import { getProfileByUserId } from "@/lib/db/profiles";

type Props = { params: Promise<{ id: string }> };

/** Public Line permalink: opens Line feed focused on this post. */
export default async function LinePermalinkPage({ params }: Props) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) {
    redirect(`/login?next=${encodeURIComponent(`/explore/line/l/${id}`)}`);
  }
  const line = await getShippedLineById(id);
  if (!line) {
    redirect("/explore/line");
  }
  const profile = await getProfileByUserId(user.id);
  const handle = profile?.handle ?? "";
  redirect(`/explore/line?line=${encodeURIComponent(id)}`);
}
