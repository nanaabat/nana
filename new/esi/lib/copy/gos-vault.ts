import { GOS_CLI_SETUP_PATH } from "@/lib/constants/gos";
import { ESI_DESK_DOWNLOAD_HREF } from "@/lib/nav/site-nav";

/** Shared GOS-first copy for vault list + empty vault surfaces. */
export const GOS_VAULT_COPY = {
  eyebrow: "GOS",
  emptyTitle: "Ready for first Seal",
  emptyBody: (vaultTitle: string) =>
    `${vaultTitle} is linked on the web. Seal CAD sheets with Esi Desktop or the GOS CLI. Use the vault id with gos init --vault when setting up a folder.`,
  cardEmptyMeta: "No sheets yet",
  cardReadyMeta: "Ready for first Seal",
  listEmpty:
    "No vaults yet. Create your first vault, then Seal sheets with Desktop or the GOS CLI.",
  createdToast:
    "Seal your first sheet with Esi Desktop or set up the GOS CLI. Echo History (OooConnect) is optional for Rhino timelines.",
  emptyHeaderMeta: "Ready for first Seal",
  desktopCta: "Download Desktop",
  cliCta: "Set up GOS CLI",
  advancedEcho: "Echo History (optional)",
  legacyTitle: "Web seed (optional)",
  legacyBody:
    "Upload a file from the browser only if you are not using Desktop or GOS yet. Prefer Seal from Desktop or the CLI for CAD sheets.",
  legacyBadge: "Secondary to GOS",
  desktopHref: ESI_DESK_DOWNLOAD_HREF,
  cliHref: GOS_CLI_SETUP_PATH,
} as const;
