import { GOS_CLI_SETUP_PATH } from "@/lib/constants/gos";
import { ESI_DESK_DOWNLOAD_HREF } from "@/lib/nav/site-nav";

/** Shared GOS-first copy for vault list + empty vault surfaces. */
export const GOS_VAULT_COPY = {
  eyebrow: "GOS",
  emptyTitle: "Bind a folder",
  emptyBody: (vaultTitle: string) =>
    `${vaultTitle} is ready. Open Desktop, bind your folder, then Seal when a sheet is ready.`,
  cardEmptyMeta: "No sheets yet",
  cardReadyMeta: "Bind folder",
  listEmpty: "No vaults yet. Create one, then bind a folder in Desktop.",
  createdToast:
    "Open this vault in Desktop and bind your working folder. Seal when a sheet is ready.",
  emptyHeaderMeta: "Bind folder",
  openDesktopCta: "Open in Desktop",
  desktopCta: "Download Desktop",
  cliCta: "GOS CLI",
  glossarySave: "Save = working copy on disk",
  glossarySeal: "Seal = immutable sheet moment",
  glossaryBranch: "Branch = parallel line of work",
  inviteHint: "",
  advancedEcho: "Echo History (optional)",
  legacyTitle: "Web seed (optional)",
  legacyBody:
    "Upload from the browser only if you are not using Desktop or GOS yet.",
  legacyBadge: "Secondary to GOS",
  desktopHref: ESI_DESK_DOWNLOAD_HREF,
  cliHref: GOS_CLI_SETUP_PATH,
} as const;
