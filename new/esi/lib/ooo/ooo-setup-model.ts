/**
 * OOO Setup model - enables all entitled products in one install.
 * @see ooo/docs/ooo-setup-architecture.md
 */

import type { OooProductSku } from "@/lib/ooo/product-capabilities";
import {
  OOO_SETUP_LIVE_HOSTS,
  type OooSetupHostsScope,
  type OooSetupLiveHost,
} from "@/lib/ooo/setup-hosts";
import {
  DOUD_VOICE_VERSION,
  ECHO_SETUP_VERSION,
  RHINO_PLUGIN_MARKER_VERSION,
  RHINO_QUIET_PLUGIN_MARKER_VERSION,
  type DoodBuddy,
} from "@/lib/rhino/echo-setup-version";

export const OOO_SETUP_MODEL_ID = "ooo-setup-r0" as const;
export const OOO_SETUP_CONFIG_BASENAME = "ooo-setup.json" as const;
/** Same train as Echo Setup / Rhino plugin stamp (Dood is the product CTA). */
export const OOO_SETUP_VERSION = ECHO_SETUP_VERSION;

export const OOO_SETUP = {
  id: OOO_SETUP_MODEL_ID,
  product: "OOO",
  tagline: "Doud - one CAD adapter; entitled models appear inside it",
  env_flags: {
    echo: "OOO_MVP1B",
    mist: "OOO_MIST",
    orwd: "OOO_FORWARD",
    inum: "OOO_INUM",
  } as const,
  installer_prefix: "DoudSetup",
  config_relative_path: `.esi/${OOO_SETUP_CONFIG_BASENAME}`,
  scope: "Doud (CAD adapter) + parking permit bootstrap + entitled models",
} as const;

export type OooSetupConfig = {
  setup_model_id: typeof OOO_SETUP_MODEL_ID;
  setup_version: string;
  enable_products: OooProductSku[];
  enabled_at: string;
  app_url?: string;
};

export function buildOooSetupConfig(opts: {
  setup_version: string;
  enable_products: readonly OooProductSku[];
  app_url?: string;
}): OooSetupConfig {
  return {
    setup_model_id: OOO_SETUP_MODEL_ID,
    setup_version: opts.setup_version,
    enable_products: [...opts.enable_products],
    enabled_at: new Date().toISOString(),
    ...(opts.app_url ? { app_url: opts.app_url.replace(/\/+$/, "") } : {}),
  };
}

export function oooSetupFilename(
  hosts: OooSetupHostsScope = "all",
  buddy: DoodBuddy = "quiet",
): string {
  const tag = buddy === "voice" ? "-doud" : "";
  const version = buddy === "voice" ? DOUD_VOICE_VERSION : OOO_SETUP_VERSION;
  return hosts === "all"
    ? `DoudSetup-v${version}-all${tag}.cmd`
    : `DoudSetup-v${version}-${hosts}${tag}.cmd`;
}

export function oooSetupDownloadUrl(
  hosts: OooSetupHostsScope = "all",
  buddy: DoodBuddy = "quiet",
): string {
  const buddyQs = buddy === "voice" ? "&buddy=voice" : "";
  return `/api/ooo/setup?download=auto&hosts=${hosts}${buddyQs}`;
}

export function oooSetupVersionPayload(enableProducts: readonly OooProductSku[]) {
  const filenames = {
    all: oooSetupFilename("all"),
    ...Object.fromEntries(
      OOO_SETUP_LIVE_HOSTS.map((host) => [host, oooSetupFilename(host)]),
    ),
  } as { all: string } & Record<OooSetupLiveHost, string>;

  const download_urls = {
    all: oooSetupDownloadUrl("all"),
    ...Object.fromEntries(
      OOO_SETUP_LIVE_HOSTS.map((host) => [host, oooSetupDownloadUrl(host)]),
    ),
  } as { all: string } & Record<OooSetupLiveHost, string>;

  return {
    version: OOO_SETUP_VERSION,
    voice_version: DOUD_VOICE_VERSION,
    plugin_marker_version: RHINO_QUIET_PLUGIN_MARKER_VERSION,
    voice_plugin_marker_version: RHINO_PLUGIN_MARKER_VERSION,
    install_method: "ooo-entitled-union" as const,
    enable_products: [...enableProducts],
    filenames,
    download_urls,
  };
}

export function buildOooSetupModelManifest(enableProducts: readonly OooProductSku[]) {
  return {
    ...OOO_SETUP,
    enable_products: [...enableProducts],
  } as const;
}
