"use client";

import Link from "next/link";
import type { ProfileMoment } from "@/types/profile";

type MomentsFeedProps = {
  moments: ProfileMoment[];
  emptyTitle: string;
  emptyBody: string;
  onDelete?: (id: string) => void;
  /** When set, all vault links use this href (e.g. demo → /demo/studio). */
  vaultLinkOverride?: string;
};

function formatWhen(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

function kindLabel(kind: ProfileMoment["kind"]): string {
  switch (kind) {
    case "media":
      return "Photo / video";
    case "project":
      return "Vault update";
    case "live":
      return "Live moment";
    case "behind":
      return "Behind the scenes";
    default:
      return "Moment";
  }
}

export function MomentsFeed({
  moments,
  emptyTitle,
  emptyBody,
  onDelete,
  vaultLinkOverride,
}: MomentsFeedProps) {
  if (moments.length === 0) {
    return (
      <div className="esi-feed__empty">
        <p className="esi-feed__empty-title">{emptyTitle}</p>
        <p className="esi-feed__empty-body">{emptyBody}</p>
      </div>
    );
  }

  return (
    <div className="esi-feed__grid" role="list">
      {moments.map((moment) => (
        <article key={moment.id} className="esi-feed__card" role="listitem">
          <div className="esi-feed__card-media">
            {moment.mediaUrl ? (
              moment.mediaKind === "video" ? (
                <video src={moment.mediaUrl} controls className="esi-feed__card-visual" />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={moment.mediaUrl} alt="" className="esi-feed__card-visual" />
              )
            ) : (
              <div className="esi-feed__card-placeholder">
                <span className="esi-feed__card-kind">{kindLabel(moment.kind)}</span>
                {moment.projectTitle ? (
                  <strong className="esi-feed__card-project">{moment.projectTitle}</strong>
                ) : null}
                {moment.stateCount != null ? (
                  <span className="esi-feed__card-meta">{moment.stateCount} states</span>
                ) : null}
              </div>
            )}
          </div>

          <div className="esi-feed__card-body">
            <div className="esi-feed__card-head">
              <span className="esi-feed__card-head-left">
                {moment.visibility !== "private" ? (
                  <span className="esi-feed__card-ii1" title="From II.I">
                    II.I
                  </span>
                ) : null}
                <span className="esi-feed__card-badge">{kindLabel(moment.kind)}</span>
              </span>
              <time className="esi-feed__card-time" dateTime={moment.createdAt}>
                {formatWhen(moment.createdAt)}
              </time>
            </div>
            <p className="esi-feed__card-caption">{moment.caption}</p>
            {moment.projectId ? (
              <Link
                href={vaultLinkOverride ?? `/projects/${moment.projectId}`}
                className="esi-feed__card-link"
              >
                Open vault →
              </Link>
            ) : null}
            {onDelete && !moment.id.startsWith("project-") && !moment.id.startsWith("public-project-") ? (
              <button
                type="button"
                className="esi-feed__card-delete"
                onClick={() => onDelete(moment.id)}
              >
                Remove
              </button>
            ) : null}
          </div>
        </article>
      ))}
    </div>
  );
}
