import Link from "next/link";
import { getCurrentUser } from "@/lib/auth/session";
import { ii1WelcomeHref } from "@/lib/ii1/welcome-href";
import { getCreatorInsightsForUser } from "@/lib/db/creator-insights";
import { ensureProfileForUser } from "@/lib/db/profiles";

export const dynamic = "force-dynamic";

export default async function ExploreInsightsPage() {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <div className="ii1-profile ii1-profile--setup">
        <h1 className="ii1-profile__setup-title">Insights</h1>
        <p className="ii1-profile__setup-lede">
          Sign in to see views, likes, and comments on your II.I posts.
        </p>
        <Link
          href={ii1WelcomeHref({ tab: "signin", next: "/explore/insights" })}
          className="ii1-profile__btn ii1-profile__btn--primary"
        >
          Sign in
        </Link>
      </div>
    );
  }

  await ensureProfileForUser(user);
  const summary = await getCreatorInsightsForUser(user.id);

  return (
    <section className="ii1-insights" aria-label="Creator insights">
      <header className="ii1-activity__head">
        <h1>Insights</h1>
        <p>How your recent process posts are performing on II.I.</p>
      </header>

      <div className="ii1-insights__stats">
        <div>
          <strong>{summary.posts}</strong>
          <span>Posts</span>
        </div>
        <div>
          <strong>{summary.views}</strong>
          <span>Views</span>
        </div>
        <div>
          <strong>{summary.likes}</strong>
          <span>Likes</span>
        </div>
        <div>
          <strong>{summary.comments}</strong>
          <span>Comments</span>
        </div>
        <div>
          <strong>{summary.saves}</strong>
          <span>Saves</span>
        </div>
      </div>

      {summary.rows.length === 0 ? (
        <p className="ii1-search__empty">Publish a post to start collecting insights.</p>
      ) : (
        <ul className="ii1-insights__list">
          {summary.rows.map((row) => (
            <li key={row.momentId} className="ii1-insights__item">
              <p className="ii1-insights__caption">{row.caption || "Untitled process"}</p>
              <p className="ii1-insights__meta">
                {row.views} views · {row.likes} likes · {row.comments} comments · {row.saves} saves
              </p>
            </li>
          ))}
        </ul>
      )}

      <p className="ii1-insights__foot">
        <Link href="/explore/profile">Back to profile</Link>
        {" · "}
        <Link href="/account/profile">Account settings</Link>
      </p>
    </section>
  );
}
