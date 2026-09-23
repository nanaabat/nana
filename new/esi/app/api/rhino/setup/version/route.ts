import { NextResponse } from "next/server";
import {
  ECHO_SETUP_VERSION,
  echoSetupVersionPayload,
} from "@/lib/rhino/echo-setup-version";
import { readBundledRhino8ZipVersion } from "@/lib/rhino/plugin-release";
import { objectStoreMode } from "@/lib/storage/object-store";

export const runtime = "nodejs";

/** Public — verify which Echo setup version esi-test is serving (no sign-in). */
export async function GET() {
  const payload = {
    ...echoSetupVersionPayload(),
    // Live scan of the Windows Rhino 8 bundle — oneshots wait on this, not the constant alone.
    plugin_zip_version: readBundledRhino8ZipVersion(),
    // Where tip CAD / stills land on this host: "s3" (AWS direct) or "supabase" (legacy Storage API).
    object_store: objectStoreMode(),
  };
  return NextResponse.json(payload, {
    status: 200,
    headers: {
      "Cache-Control": "no-store",
      "X-Echo-Setup-Version": ECHO_SETUP_VERSION,
    },
  });
}
