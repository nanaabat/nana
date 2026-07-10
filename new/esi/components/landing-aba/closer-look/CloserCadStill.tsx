/**
 * CAD still inside closer-look chrome — fills cards and the main stage.
 */

import Image from "next/image";
import type { CloserId } from "@/components/landing-aba/closer-look/closer-look-data";
import { CLOSER_CAD } from "@/components/landing-aba/closer-look/closer-cad-media";

type Props = {
  id: CloserId;
  /** Compact preview inside an expanded chip card. */
  compact?: boolean;
  className?: string;
  priority?: boolean;
};

export function CloserCadStill({ id, compact = false, className = "", priority = false }: Props) {
  const still = CLOSER_CAD[id];
  const root = [
    "esi-closer-cad",
    compact ? "esi-closer-cad--compact" : "esi-closer-cad--stage",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={root} aria-hidden>
      <div className="esi-closer-cad__chrome">
        <span className="esi-closer-cad__file">{still.file}</span>
        <span className="esi-closer-cad__caption">{still.caption}</span>
      </div>
      <div className="esi-closer-cad__frame">
        <Image
          className="esi-closer-cad__img"
          src={still.src}
          alt=""
          fill
          sizes={compact ? "220px" : "(max-width: 900px) 90vw, 720px"}
          priority={priority}
          draggable={false}
        />
      </div>
    </div>
  );
}
