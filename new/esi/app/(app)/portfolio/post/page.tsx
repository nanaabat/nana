import { redirect } from "next/navigation";
import { Ii1CreatePost } from "@/components/feed/Ii1CreatePost";
import { PortfolioIi1Frame } from "@/components/portfolio/PortfolioIi1Frame";
import { getCurrentUser } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

/** Portfolio Post = same create flow as /explore/create. */
export default async function PortfolioPostPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/portfolio/post");

  return (
    <PortfolioIi1Frame>
      <Ii1CreatePost viewerUserId={user.id} />
    </PortfolioIi1Frame>
  );
}
