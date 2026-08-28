import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { getShippedLineById } from "@/lib/db/ii1-lines";
import { Ii1LinePermalinkView } from "@/components/feed/Ii1LinePermalinkView";

type Props = { params: Promise<{ id: string }> };

/** Public Line permalink: opens Line feed focused on this post. */
export default async function LinePermalinkPage({ params }: Props) {
  const { id } = await params;
  const lineId = id.trim();
  if (!lineId) notFound();

  const line = await getShippedLineById(lineId);
  if (!line || !line.active) notFound();

  const user = await getCurrentUser();
  if (user) {
    redirect(`/explore/line?line=${encodeURIComponent(lineId)}`);
  }

  if (line.visibility !== "public") {
    redirect(`/login?next=${encodeURIComponent(`/explore/line/l/${lineId}`)}`);
  }

  return <Ii1LinePermalinkView line={line} />;
}
