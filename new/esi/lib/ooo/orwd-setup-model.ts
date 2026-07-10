/**
 * ORWD **setup model** — separate from Echo Setup.
 *
 * Echo Setup (`EchoSetup-v*.cmd`) installs backward travel (OOO-ECHO-r1).
 * ORWD Setup (`ORWDSetup-v*.cmd`) enables forward explore (OOO-ORWD-r0).
 *
 * Same subscription (bundled with Echo) — different setup step and config file.
 *
 * @see docs/ooo-orwd-setup-model.md
 * @see lib/rhino/orwd-setup-version.ts
 */

import { OOO_ECHO_BUNDLE_ID } from "@/lib/ooo/echo-model";
import { OOO_ORWD_BUNDLE_ID } from "@/lib/ooo/forward-model";

/** Setup product id (not the OOO bundle revision). */
export const OOO_ORWD_SETUP_MODEL_ID = "orwd-setup-r0" as const;

export const OOO_ORWD_SETUP_CONFIG_BASENAME = "orwd-setup.json" as const;

export const OOO_ORWD_SETUP = {
  id: OOO_ORWD_SETUP_MODEL_ID,
  bundle_id: OOO_ORWD_BUNDLE_ID,
  bundled_with: OOO_ECHO_BUNDLE_ID,
  product: "ORWD",
  tagline: "Echo + ORWD — past, present, and forward completions (bundled)",
  prerequisite_setup: "EchoSetup",
  env_flag: "OOO_FORWARD",
  installer_prefix: "ORWDSetup",
  config_relative_path: `.esi/${OOO_ORWD_SETUP_CONFIG_BASENAME}`,
  rhino_commands: ["OooNewExplore", "OooReturnToMain"] as const,
  scope: "ORWD 2A+ — New explore, Return to main (Rhino wedge first)",
} as const;

export type OooOrwdSetupModelId = typeof OOO_ORWD_SETUP_MODEL_ID;

/** JSON schema ORWD Setup writes to ~/.esi/orwd-setup.json */
export type OrwdSetupConfig = {
  setup_model_id: typeof OOO_ORWD_SETUP_MODEL_ID;
  setup_version: string;
  bundle_id: typeof OOO_ORWD_BUNDLE_ID;
  requires_echo: true;
  engine_profile_id: typeof OOO_ORWD_BUNDLE_ID;
  enabled_at: string;
  app_url?: string;
};

export function buildOrwdSetupConfig(opts: {
  setup_version: string;
  app_url?: string;
}): OrwdSetupConfig {
  return {
    setup_model_id: OOO_ORWD_SETUP_MODEL_ID,
    setup_version: opts.setup_version,
    bundle_id: OOO_ORWD_BUNDLE_ID,
    requires_echo: true,
    engine_profile_id: OOO_ORWD_BUNDLE_ID,
    enabled_at: new Date().toISOString(),
    ...(opts.app_url ? { app_url: opts.app_url.replace(/\/+$/, "") } : {}),
  };
}

export function buildOrwdSetupModelManifest() {
  return {
    ...OOO_ORWD_SETUP,
    echo_prerequisite_bundle: OOO_ECHO_BUNDLE_ID,
  } as const;
}
