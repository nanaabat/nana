import Link from "next/link";
import { getCurrentUser } from "@/lib/auth/session";
import { ii1WelcomeHref } from "@/lib/ii1/welcome-href";
import { getCreatorInsightsForUser, type CreatorInsightsDay } from "@/lib/db/creator-insights";
import { ensureProfileForUser } from "@/lib/db/profiles";

export const dynamic = "force-dynamic";

function InsightsViewsChart({ series }: { series: CreatorInsightsDay[] }) {
  const max = Math.max(1, ...series.map((d) => d.views));
  const total = series.reduce((a, d) => a + d.views, 0);
  const w = 560;
  const h = 160;
  const padX = 8;
  const padY = 12;
  const innerW = w - padX * 2;
  const innerH = h - padY * 2;
  const n = Math.max(1, series.length - 1);
  const points = series.map((d, i) => {
    const x = padX + (i / n) * innerW;
    const y = padY + innerH - (d.views / max) * innerH;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const area = `M ${padX},${padY + innerH} L ${points.join(" L ")} L ${padX + innerW},${padY + innerH} Z`;
  const line = `M ${points.join(" L ")}`;
  const first = series[0]?.day?.slice(5) ?? "";
  const last = series[series.length - 1]?.day?.slice(5) ?? "";

  return (
    <div className="ii1-insights__chart" aria-label="Views over the last 28 days">
      <div className="ii1-insights__chart-head">
        <h2 className="ii1-insights__chart-title">Views over time</h2>
        <p className="ii1-insights__chart-meta">
          {total} views in 28 days (owner only)
        </p>
      </div>
      <svg
        className="ii1-insights__svg"
        viewBox={`0 0 ${w} ${h}`}
        role="img"
        aria-label={`Views chart, ${total} total over 28 days`}
      >
        <line
          x1={padX}
          y1={padY + innerH}
          x2={padX + innerW}
          y2={padY + innerH}
          className="ii1-insights__axis"
        />
        <path d={area} className="ii1-insights__area" />
        <path d={line} className="ii1-insights__line" fill="none" />
      </svg>
      <div className="ii1-insights__chart-foot">
        <span>{first}</span>
        <span>{last}</span>
      </div>
    </div>
  );
}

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

      <InsightsViewsChart series={summary.series} />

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
        <Link href="/explore/profile/settings">Profile settings</Link>
        {" · "}
        <Link href="/account/profile">Account settings</Link>
      </p>
    </section>
  );
}
