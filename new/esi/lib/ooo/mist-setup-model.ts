/**
 * Mist **setup model** - separate from Echo Setup.
 *
 * Echo Setup installs the Rhino plugin + vault bind (`config.json`).
 * Mist Setup (`MistSetup-v*.cmd`) enables collaboration canvas (`mist-setup.json`).
 *
 * Echo is **recommended** for chronicle + Land; Mist can run on vault collab alone.
 *
 * @see ooo/docs/ooo-modular-products.md
 * @see lib/rhino/mist-setup-version.ts
 */

import { OOO_ECHO_BUNDLE_ID } from "@/lib/ooo/echo-model";
import { formatOOOBundleRevisionId } from "@/lib/ooo/bundle-format";

export const OOO_MIST_BUNDLE_CODE = "OOO-MIST" as const;
export const OOO_MIST_BUNDLE_REVISION = 0;
export const OOO_MIST_BUNDLE_ID = formatOOOBundleRevisionId(
  OOO_MIST_BUNDLE_CODE,
  OOO_MIST_BUNDLE_REVISION,
);

export const OOO_MIST_SETUP_MODEL_ID = "mist-setup-r0" as const;
export const OOO_MIST_SETUP_CONFIG_BASENAME = "mist-setup.json" as const;

export const OOO_MIST_SETUP = {
  id: OOO_MIST_SETUP_MODEL_ID,
  bundle_id: OOO_MIST_BUNDLE_ID,
  recommended_with: OOO_ECHO_BUNDLE_ID,
  product: "Mist",
  tagline: "Mist - shared vault canvas (Echo optional for chronicle memory)",
  prerequisite_setup: "EchoSetup",
  recommended_setup: "EchoSetup",
  env_flag: "OOO_MIST",
  installer_prefix: "MistSetup",
  config_relative_path: `.esi/${OOO_MIST_SETUP_CONFIG_BASENAME}`,
  rhino_commands: ["OooConnect", "OooSelectHostModel", "OooMistSelfTest"] as const,
  scope: "Mist beta - canvas, link part, live collab on shared vault",
} as const;

export type OooMistSetupModelId = typeof OOO_MIST_SETUP_MODEL_ID;

export type MistSetupConfig = {
  setup_model_id: typeof OOO_MIST_SETUP_MODEL_ID;
  setup_version: string;
  bundle_id: typeof OOO_MIST_BUNDLE_ID;
  requires_echo: true;
  recommends_echo: true;
  engine_profile_id: typeof OOO_MIST_BUNDLE_ID;
  enabled_at: string;
  app_url?: string;
};

export function buildMistSetupConfig(opts: {
  setup_version: string;
  app_url?: string;
}): MistSetupConfig {
  return {
    setup_model_id: OOO_MIST_SETUP_MODEL_ID,
    setup_version: opts.setup_version,
    bundle_id: OOO_MIST_BUNDLE_ID,
    requires_echo: true,
    recommends_echo: true,
    engine_profile_id: OOO_MIST_BUNDLE_ID,
    enabled_at: new Date().toISOString(),
    ...(opts.app_url ? { app_url: opts.app_url.replace(/\/+$/, "") } : {}),
  };
}

export function buildMistSetupModelManifest() {
  return {
    ...OOO_MIST_SETUP,
    echo_recommended_bundle: OOO_ECHO_BUNDLE_ID,
    requires_echo: true,
  } as const;
}
