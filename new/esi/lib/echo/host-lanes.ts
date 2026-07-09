/**
 * Echo host lanes — per-host deployment status for Esi UI and EchoSetup.
 * Canonical registry: ooo/examples/host-registry.json (keep in sync on status changes).
 *
 * @see ooo/docs/echo-host-lanes.md
 */

import { OOO_ECHO_BUNDLE_ID } from "@/lib/ooo/echo-model";
import { echoSetupV2VersionPayload } from "@/lib/echo/echo-setup-v2-version";

export type EchoHostStatus = "test" | "ship" | "suspend" | "planned";

export type EchoHostLane = {
  tool: string;
  label: string;
  status: EchoHostStatus;
  /** Esi setup route is live (download + authorize). */
  setupLive: boolean;
  setupApiBase: string | null;
  downloadApi: string | null;
  releaseTag: string | null;
  platformHint: string;
  connectHint: string;
  docPath: string;
  adapterProfile: string;
};

/** Shared Echo engine — all hosts on MVP. */
export const ECHO_ENGINE_PROFILE_ID = OOO_ECHO_BUNDLE_ID;

export const ECHO_HOST_LANES: EchoHostLane[] = [
  {
    tool: "rhino",
    label: "Rhino",
    status: "test",
    setupLive: true,
    setupApiBase: "/api/rhino/setup",
    downloadApi: "/api/rhino/download",
    releaseTag: "rhino-beta",
    platformHint: "Rhino 7 & 8 · Windows",
    connectHint: "OooConnect on a saved .3dm",
    docPath: "ooo/docs/adapters/rhino.md",
    adapterProfile: "echo-adapter-rhino-1f",
  },
  {
    tool: "revit",
    label: "Revit",
    status: "test",
    setupLive: true,
    setupApiBase: "/api/revit/setup",
    downloadApi: "/api/revit/download",
    releaseTag: "revit-beta",
    platformHint: "Revit 2024 · Windows (2025 soon)",
    connectHint: "OOO tab → Connect on a saved .rvt",
    docPath: "ooo/docs/adapters/revit.md",
    adapterProfile: "echo-adapter-revit-a0",
  },
  {
    tool: "illustrator",
    label: "Illustrator",
    status: "test",
    setupLive: true,
    setupApiBase: "/api/illustrator/setup",
    downloadApi: "/api/illustrator/download",
    releaseTag: "illustrator-beta",
    platformHint: "Illustrator 27.4+ · UXP · Windows/Mac",
    connectHint: "Window → Extensions → OOO History on a saved .ai",
    docPath: "ooo/connectors/ooo-for-adobe/illustrator/README.md",
    adapterProfile: "echo-adapter-illustrator-a0",
  },
  {
    tool: "photoshop",
    label: "Photoshop",
    status: "test",
    setupLive: false,
    setupApiBase: null,
    downloadApi: null,
    releaseTag: "photoshop-beta",
    platformHint: "Photoshop · UXP",
    connectHint: "Echo panel → Connect",
    docPath: "ooo/docs/adapters/photoshop.md",
    adapterProfile: "echo-adapter-photoshop-a0",
  },
  {
    tool: "blender",
    label: "Blender",
    status: "test",
    setupLive: false,
    setupApiBase: null,
    downloadApi: null,
    releaseTag: "blender-beta",
    platformHint: "Blender 3.x+ · Python addon",
    connectHint: "OooConnect in addon",
    docPath: "ooo/docs/adapters/blender.md",
    adapterProfile: "echo-adapter-blender-a0",
  },
  {
    tool: "fusion360",
    label: "Fusion 360",
    status: "test",
    setupLive: false,
    setupApiBase: null,
    downloadApi: null,
    releaseTag: "fusion360-beta",
    platformHint: "Fusion 360 · Windows",
    connectHint: "OooConnect",
    docPath: "ooo/docs/adapters/fusion360.md",
    adapterProfile: "echo-adapter-fusion360-a0",
  },
  {
    tool: "solidworks",
    label: "SolidWorks",
    status: "test",
    setupLive: false,
    setupApiBase: null,
    downloadApi: null,
    releaseTag: "solidworks-beta",
    platformHint: "SolidWorks · Windows",
    connectHint: "OooConnect",
    docPath: "ooo/docs/adapters/solidworks.md",
    adapterProfile: "echo-adapter-solidworks-a0",
  },
];

export function echoHostsForSetup(): EchoHostLane[] {
  return ECHO_HOST_LANES.filter((h) => h.setupLive && h.status !== "suspend");
}

export function echoHostsManifest() {
  const includedHosts = echoHostsForSetup().map((h) => h.tool);
  return {
    engine_profile_id: ECHO_ENGINE_PROFILE_ID,
    unified_setup: echoSetupV2VersionPayload(includedHosts),
    hosts: ECHO_HOST_LANES.map((h) => ({
      tool: h.tool,
      label: h.label,
      status: h.status,
      setup_live: h.setupLive,
      setup_api: h.setupApiBase,
      download_api: h.downloadApi,
      release_tag: h.releaseTag,
      platform_hint: h.platformHint,
      adapter_profile: h.adapterProfile,
    })),
  };
}
