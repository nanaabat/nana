import { GOS_CLI_SETUP_PATH } from "@/lib/constants/gos";
import { ESI_DESK_DOWNLOAD_HREF } from "@/lib/nav/site-nav";

/** Shared GOS-first copy for vault list + empty vault surfaces. */
export const GOS_VAULT_COPY = {
  eyebrow: "GOS",
  emptyTitle: "Ready for first Seal",
  emptyBody: (vaultTitle: string) =>
    `${vaultTitle} is on the web. Open it in Desktop, Bind your working folder, then Seal when a sheet is ready. Save stays local; Seal writes Chronicle.`,
  cardEmptyMeta: "No sheets yet",
  cardReadyMeta: "Ready for first Seal",
  listEmpty:
    "No vaults yet. Create your first vault, Bind a folder in Desktop, then Seal when ready.",
  createdToast:
    "Next: open this vault in Desktop and Bind your working folder. Save in CAD as usual; Seal when you want a Chronicle moment. Download Desktop if you do not have it yet.",
  emptyHeaderMeta: "Ready for first Seal",
  /** Primary when Desktop may already be installed; download sits beside it. */
  openDesktopCta: "Open in Desktop",
  desktopCta: "Download Desktop",
  cliCta: "Set up GOS CLI",
  glossarySave: "Save = working copy on disk (overwritable)",
  glossarySeal: "Seal = immutable moment on Chronicle (you choose)",
  glossaryBranch: "Branch = parallel line of work (later)",
  inviteHint: "Invite Contributors anytime (even before the first Seal). Owner Folds to main.",
  advancedEcho: "Echo History (optional)",
  legacyTitle: "Web seed (optional)",
  legacyBody:
    "Upload a file from the browser only if you are not using Desktop or GOS yet. Prefer Seal from Desktop or the CLI for CAD sheets.",
  legacyBadge: "Secondary to GOS",
  desktopHref: ESI_DESK_DOWNLOAD_HREF,
  cliHref: GOS_CLI_SETUP_PATH,
} as const;
