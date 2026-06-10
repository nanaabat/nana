import { EsiLogo } from "@/components/brand/EsiLogo";

/** @deprecated Prefer EsiLogo — kept for shells that still import EsiWordmark. */
export function EsiWordmark({ className = "" }: { className?: string }) {
  return <EsiLogo className={className} />;
}
