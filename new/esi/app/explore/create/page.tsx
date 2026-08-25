import Link from "next/link";
import { Ii1CreatePost } from "@/components/feed/Ii1CreatePost";
import { Ii1ForkDraftComposer } from "@/components/feed/Ii1ForkDraftComposer";
import { getCurrentUser } from "@/lib/auth/session";
import { ii1WelcomeHref } from "@/lib/ii1/welcome-href";

export const dynamic = "force-dynamic";

type PageProps = { searchParams: Promise<{ draft?: string }> };

export default async function ExploreCreatePage({ searchParams }: PageProps) {
  const user = await getCurrentUser();
  const { draft } = await searchParams;
  const draftId = draft?.trim() ?? "";
  if (!user) {
    return (
      <div className="ii1-profile ii1-profile--setup">
        <h1 className="ii1-profile__setup-title">Create</h1>
        <p className="ii1-profile__setup-lede">
          Sign up or Sign in to publish a moment you can Scrub, Comment on, and Fork.
        </p>
        <div className="ii1-profile__setup-actions">
          <Link
            href={ii1WelcomeHref({ tab: "signup", next: "/explore/create" })}
            className="ii1-profile__btn ii1-profile__btn--primary"
          >
            Sign up
          </Link>
          <Link
            href={ii1WelcomeHref({ tab: "signin", next: "/explore/create" })}
            className="ii1-profile__btn"
          >
            Sign in
          </Link>
        </div>
      </div>
    );
  }

  if (draftId) {
    return <Ii1ForkDraftComposer draftId={draftId} viewerUserId={user.id} />;
  }

  return <Ii1CreatePost viewerUserId={user.id} />;
}
