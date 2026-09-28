"use client";

import type { OooSessionPayload } from "@/lib/ooo/session";
import { CadHostSetupTabs } from "@/components/cad/CadHostSetupTabs";
import { DOOD_NAME, DOUD_PRONUNCIATION_HINT } from "@/lib/ooo/dood";
import { DOUD_VOICE_VERSION, ECHO_SETUP_VERSION } from "@/lib/rhino/echo-setup-version";
import { ILLUSTRATOR_ECHO_SETUP_VERSION } from "@/lib/illustrator/echo-setup-version";

/** Doud install hub. One download installs every live CAD host. */
export function OooSetupContent({
  session,
  campusQuiet = false,
}: {
  session: OooSessionPayload | null;
  /** Paid Campus students. Versions stay on the installer. */
  campusQuiet?: boolean;
}) {
  const staffVoice = !campusQuiet && session?.hey_dood?.teacher_enabled === true;
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold text-[var(--esi-text)] m-0">{DOOD_NAME}</h1>
        {campusQuiet ? null : (
          <p className="text-xs text-[var(--esi-text-muted)] m-0">{DOUD_PRONUNCIATION_HINT}</p>
        )}
        {campusQuiet ? null : (
          <p className="text-sm text-[var(--esi-text-muted)] m-0">
            v{ECHO_SETUP_VERSION}
            {staffVoice ? `, voice v${DOUD_VOICE_VERSION}` : ""}, Illustrator {ILLUSTRATOR_ECHO_SETUP_VERSION}
          </p>
        )}
        {campusQuiet ? null : (
          <p className="text-sm text-[var(--esi-text-muted)] m-0">
            One install: Rhino, Revit, and Illustrator
          </p>
        )}
        {staffVoice ? (
          <p className="text-xs text-[var(--esi-text-muted)] m-0">
            Voice listens on your PC with Whisper. Screenshots for teach moments are not stored on Esi.
          </p>
        ) : null}
      </div>
      <CadHostSetupTabs product="ooo" session={session} quietOnly={campusQuiet} />
    </div>
  );
}
