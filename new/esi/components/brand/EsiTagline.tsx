import { ESI_TAGLINE } from "@/lib/copy/brand";

type EsiTaglineProps = {
  className?: string;
  /** Include trailing period (default true). */
  punct?: boolean;
};

/** "Your **time machine**." — signature orange on the accent phrase only. */
export function EsiTagline({ className = "", punct = true }: EsiTaglineProps) {
  return (
    <span className={className}>
      Your <span className="esi-signature-text">{ESI_TAGLINE.accent}</span>
      {punct ? "." : ""}
    </span>
  );
}
