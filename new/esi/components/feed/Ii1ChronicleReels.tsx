"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ForkVaultModal } from "@/components/projects/ForkVaultModal";
import { ForkIcon } from "@/components/icons/ForkZipIcons";
import { II1_FORK_LABEL } from "@/lib/ii1/fork-copy";
import type { ChronicleReelItem } from "@/lib/morpho/chronicle-reels";
import { onHardNavClick } from "@/lib/nav/hard-navigate";

type Props = {
  items: ChronicleReelItem[];
  viewerSignedIn?: boolean;
};

function ChronicleGlyph() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
      <rect x="4.5" y="5" width="15" height="14" rx="0" stroke="currentColor" strokeWidth="1.5" />
      <path
        d="M8 9.5h8M8 12.5h5M8 15.5h6"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <circle cx="16.5" cy="15.5" r="1.25" fill="currentColor" />
    </svg>
  );
}

export function Ii1ChronicleReels({ items, viewerSignedIn = false }: Props) {
  const router = useRouter();
  const [forkProjectId, setForkProjectId] = useState<string | null>(null);
  const forkTarget = useMemo(
    () => items.find((i) => i.projectId === forkProjectId) ?? null,
    [forkProjectId, items],
  );

  if (items.length === 0) {
    return (
      <section className="ii1-chron-reels ii1-chron-reels--empty" aria-label="Chronicle">
        <p className="ii1-chron-reels__empty-title">No public Chronicles yet</p>
        <p className="ii1-chron-reels__empty-body">
          When designers attach a vault to process, those projects appear here. Fork to take the
          project and its CAD.
        </p>
      </section>
    );
  }

  return (
    <section className="ii1-chron-reels" aria-label="Chronicle projects">
      <p className="ii1-chron-reels__hint">Swipe for projects. Open Chronicle or Fork the vault CAD.</p>
      <div className="ii1-chron-reels__scroller" role="list">
        {items.map((item) => {
          const chronicleHref = `/projects/${item.projectId}#chronicle`;
          const profileHref = `/u/${item.author.handle}`;
          return (
            <article key={item.id} className="ii1-chron-reels__slide" role="listitem">
              <div className="ii1-chron-reels__stage">
                {item.mediaUrl ? (
                  item.mediaKind === "video" ? (
                    <video
                      className="ii1-chron-reels__media"
                      src={item.mediaUrl}
                      muted
                      playsInline
                      loop
                      autoPlay
                      preload="metadata"
                    />
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img className="ii1-chron-reels__media" src={item.mediaUrl} alt="" />
                  )
                ) : (
                  <div className="ii1-chron-reels__placeholder" aria-hidden>
                    <ChronicleGlyph />
                  </div>
                )}
                <div className="ii1-chron-reels__veil" aria-hidden />
              </div>

              <div className="ii1-chron-reels__chrome">
                <Link
                  href={profileHref}
                  className="ii1-chron-reels__author"
                  onClick={(e) => onHardNavClick(profileHref, e)}
                >
                  <span className="ii1-chron-reels__avatar" aria-hidden>
                    {item.author.avatarUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={item.author.avatarUrl} alt="" />
                    ) : (
                      (item.author.displayName || item.author.handle).slice(0, 1).toUpperCase()
                    )}
                  </span>
                  <span className="ii1-chron-reels__author-meta">
                    <strong>{item.author.displayName}</strong>
                    <span>@{item.author.handle}</span>
                  </span>
                </Link>

                <h2 className="ii1-chron-reels__title">{item.title}</h2>
                {item.caption ? <p className="ii1-chron-reels__caption">{item.caption}</p> : null}
                <p className="ii1-chron-reels__cad-note">
                  Vault Chronicle
                  {item.hasAttachedVault ? " · CAD on fork" : ""}
                </p>

                <div className="ii1-chron-reels__actions">
                  <Link
                    href={chronicleHref}
                    className="ii1-chron-reels__btn ii1-chron-reels__btn--primary"
                    onClick={(e) => onHardNavClick(chronicleHref, e)}
                  >
                    <ChronicleGlyph />
                    Chronicle
                  </Link>
                  <button
                    type="button"
                    className="ii1-chron-reels__btn"
                    aria-label={II1_FORK_LABEL}
                    onClick={() => {
                      if (!viewerSignedIn) {
                        window.location.href = `/welcome?tab=signin&next=${encodeURIComponent(chronicleHref)}`;
                        return;
                      }
                      setForkProjectId(item.projectId);
                    }}
                  >
                    <ForkIcon size={18} />
                    Fork
                    {(item.forks ?? 0) > 0 ? <span>{item.forks}</span> : null}
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {forkTarget ? (
        <ForkVaultModal
          open
          onClose={() => setForkProjectId(null)}
          parentProjectId={forkTarget.projectId}
          parentTitle={forkTarget.title}
          onForked={(id) => {
            setForkProjectId(null);
            router.push(`/projects/${id}?forked=1#chronicle`);
          }}
        />
      ) : null}
    </section>
  );
}
