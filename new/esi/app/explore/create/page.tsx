import Link from "next/link";
import { Ii1CreatePost } from "@/components/feed/Ii1CreatePost";
import { getCurrentUser } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export default async function ExploreCreatePage() {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <div className="ii1-profile ii1-profile--setup">
        <h1 className="ii1-profile__setup-title">Create</h1>
        <p className="ii1-profile__setup-lede">
        Sign in to publish a moment. You stay in Explore.
        </p>
        <Link
          href="/login?next=/explore/create"
          className="ii1-profile__btn ii1-profile__btn--primary"
        >
          Sign in
        </Link>
      </div>
    );
  }

  return <Ii1CreatePost viewerUserId={user.id} />;
}
