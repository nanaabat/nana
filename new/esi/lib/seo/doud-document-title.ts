import { isDoudServing } from "@/lib/config/doud-domain-env";

/** Browser title for a Doud response. Esi titles stay as written. */
export function titleForServingHost(host: string | null | undefined, esiTitle: string): string {
  if (!isDoudServing(host)) return esiTitle;
  return doudBrowserTitle(esiTitle);
}

/** Turn an Esi or II.I document title into a Doud one. */
export function doudBrowserTitle(title: string): string {
  if (!/\bEsi\b|II\.I/.test(title)) return title;
  const onDoud = title.replace(/\bon II\.I\b/g, "on Doud");
  if (onDoud !== title && !/\bEsi\b|II\.I/.test(onDoud)) return onDoud;
  let next = title.replace(/\s*·\s*Esi\b/g, "");
  next = next.replace(/\bEsi\b/g, "");
  next = next.replace(/\s*\|\s*([^|]*Esi[^|]*)/g, "");
  next = next.replace(/\bII\.I\b/g, "");
  next = next.replace(/(?:\s*·\s*){2,}/g, " · ");
  next = next.replace(/^\s*·\s*|\s*·\s*$/g, "").replace(/\s{2,}/g, " ").trim();
  if (!next) return "Doud";
  if (/\bDoud\b/.test(next)) return next;
  return `${next} · Doud`;
}
