/**
 * doud-main on Vercel. A production deploy of this project uses new/esi,
 * the same vercel.json as Esi, so the six Esi cron paths are registered.
 * Routes must no-op here. Auth for this project is GoTrue at auth.wedoudin.com.
 */
export const DOUD_VERCEL_PROJECT_ID = "prj_5Sdp6AvKZTrcmBcywAKZQH2gSyU4";
export const DOUD_VERCEL_PROJECT_NAME = "doud-main";

export function isDoudVercelProject(): boolean {
  const id = (process.env.VERCEL_PROJECT_ID ?? "").trim();
  const name = (process.env.VERCEL_PROJECT_NAME ?? "").trim().toLowerCase();
  return id === DOUD_VERCEL_PROJECT_ID || name === DOUD_VERCEL_PROJECT_NAME;
}
