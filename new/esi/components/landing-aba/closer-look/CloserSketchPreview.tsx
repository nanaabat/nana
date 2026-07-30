/**
 * Compact monochrome sketch preview for expanded closer-look cards.
 */

import { CloserHeroCar } from "@/components/landing-aba/closer-look/CloserHeroCar";
import type { CloserId } from "@/components/landing-aba/closer-look/closer-look-data";

type Props = {
  id: CloserId;
};

export function CloserSketchPreview({ id }: Props) {
  return (
    <div className="esi-closer-sketch" data-idea={id} aria-hidden>
      {id === "branch" || id === "merge" ? (
        <svg viewBox="0 0 120 56" className="esi-closer-sketch__fork" aria-hidden>
          {id === "branch" ? (
            <>
              <path className="esi-closer-idea__fork-main" d="M8 28 H52" />
              <path className="esi-closer-idea__fork-a" d="M52 28 C72 28 78 12 104 12" />
              <path className="esi-closer-idea__fork-b" d="M52 28 C72 28 78 44 104 44" />
              <circle className="esi-closer-idea__fork-node" cx="52" cy="28" r="3.5" />
              <circle className="esi-closer-idea__fork-node esi-closer-idea__fork-node--a" cx="104" cy="12" r="3.5" />
              <circle className="esi-closer-idea__fork-node esi-closer-idea__fork-node--b" cx="104" cy="44" r="3.5" />
            </>
          ) : (
            <>
              <path className="esi-closer-idea__fork-a" d="M12 12 C40 12 48 28 72 28" />
              <path className="esi-closer-idea__fork-b" d="M12 44 C40 44 48 28 72 28" />
              <path className="esi-closer-idea__fork-main" d="M72 28 H112" />
              <circle className="esi-closer-idea__fork-node esi-closer-idea__fork-node--a" cx="12" cy="12" r="3.5" />
              <circle className="esi-closer-idea__fork-node esi-closer-idea__fork-node--b" cx="12" cy="44" r="3.5" />
              <circle className="esi-closer-idea__fork-node" cx="72" cy="28" r="3.5" />
              <circle className="esi-closer-idea__fork-node is-merge" cx="112" cy="28" r="4" />
            </>
          )}
        </svg>
      ) : id === "machine" ? (
        <svg viewBox="0 0 64 64" className="esi-closer-sketch__dial" aria-hidden>
          <circle cx="32" cy="32" r="26" className="esi-closer-idea__dial-ring" />
          <circle cx="32" cy="32" r="20" className="esi-closer-idea__dial-ring esi-closer-idea__dial-ring--inner" />
          {Array.from({ length: 12 }, (_, i) => {
            const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
            return (
              <line
                key={i}
                x1={32 + Math.cos(a) * 22}
                y1={32 + Math.sin(a) * 22}
                x2={32 + Math.cos(a) * 26}
                y2={32 + Math.sin(a) * 26}
                className="esi-closer-idea__dial-tick"
              />
            );
          })}
          <line x1="32" y1="32" x2="32" y2="12" className="esi-closer-idea__dial-hand" />
          <circle cx="32" cy="32" r="2.5" className="esi-closer-idea__dial-hub" />
        </svg>
      ) : (
        <>
          <CloserHeroCar
            variant="ink"
            wireframe
            className={`esi-closer-sketch__car${id === "capture" || id === "compare" ? " esi-closer-apple__car--draw" : ""}`}
          />
          {id === "capture" ? <span className="esi-closer-idea__save-ring esi-closer-idea__save-ring--card" /> : null}
          {id === "collaborate" ? (
            <>
              <span className="esi-closer-idea__cursor esi-closer-idea__cursor--you">You</span>
              <span className="esi-closer-idea__cursor esi-closer-idea__cursor--peer">Alex</span>
            </>
          ) : null}
          {id === "compare" ? <span className="esi-closer-idea__wipe esi-closer-idea__wipe--card" /> : null}
          {id === "restore" ? (
            <div className="esi-closer-idea__scrub esi-closer-idea__scrub--card">
              <span className="esi-closer-idea__scrub-track" />
              <span className="esi-closer-idea__scrub-thumb" />
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
