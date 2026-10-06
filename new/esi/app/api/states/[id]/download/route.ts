import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import {
  ensureCadDownloadFilename,
  getSignedDownloadUrlFromState,
  getStateByIdForMember,
} from "@/lib/db/states";
import { resolveVaultBindForProject } from "@/lib/ooo/resolve-vault-bind";
import {
  isProjectMemorySchemaRelatedError,
  projectMemorySchemaErrorUserMessage,
} from "@/lib/utils/db-setup";

/**
 * Exact tip CAD download for Chronicle / Desk.
 * LAW: any vault member (owner or collaborator) may Download and Open the sheet.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  if (!id) {
    return NextResponse.json({ error: "State ID required" }, { status: 400 });
  }

  try {
    const state = await getStateByIdForMember(id, user.id);
    if (!state) {
      return NextResponse.json({ error: "State not found" }, { status: 404 });
    }
    const url = new URL(request.url);
    const role = url.searchParams.get("role") === "preview" ? "preview" : "primary";
    const signed = await getSignedDownloadUrlFromState(state, role);
    if (!signed) {
      return NextResponse.json({ error: "Download not available" }, { status: 404 });
    }

    const vaultBind = await resolveVaultBindForProject(state.project_id, {
      userId: user.id,
      email: user.email,
      sheetKey: signed.filename,
    }).catch(() => null);

    // Desktop / clients that need the original CAD filename + vault bind without a redirect.
    if (url.searchParams.get("format") === "json") {
      return NextResponse.json({
        url: signed.url,
        filename: signed.filename,
        byte_size: signed.byteSize,
        byteSize: signed.byteSize,
        state_id: id,
        project_id: state.project_id,
        vault_bind: vaultBind,
        vaultBind,
      });
    }

    // Companion sidecar for browser Download (fork / dual-laptop OooConnect).
    if (url.searchParams.get("format") === "vault-bind") {
      if (!vaultBind) {
        return NextResponse.json({ error: "Vault bind not available" }, { status: 404 });
      }
      const name = ensureCadDownloadFilename(signed.filename || "tip.3dm").replace(/[/\\]/g, "_");
      const sidecarName = `${name}.ooo.json`;
      const body = {
        ...vaultBind,
        // host_path filled by Desk / Rhino after save; omit until known.
        tip_filename: name,
      };
      return new NextResponse(JSON.stringify(body, null, 2) + "\n", {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Content-Disposition": `attachment; filename="${sidecarName}"`,
          "Cache-Control": "no-store",
        },
      });
    }

    return NextResponse.redirect(signed.url);
  } catch (e) {
    const raw = e instanceof Error ? e.message : "Failed to create download";
    const message = isProjectMemorySchemaRelatedError(raw)
      ? projectMemorySchemaErrorUserMessage("try again")
      : raw;
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
