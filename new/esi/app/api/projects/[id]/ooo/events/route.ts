import { NextResponse } from "next/server";
import { ingestRhinoHistoryBatch } from "@/lib/db/ooo-chronicle-bridge";
import { requireCadProjectWrite } from "@/lib/ooo/cad-vault-actor";
import { defaultVaultTitle } from "@/lib/ooo/default-vault-title";
import { hostModelIdFromRequest } from "@/lib/ooo/host-model-pref";
import type { OooHistoryIngestRow } from "@/lib/ooo/chronicle-identity";

type RouteContext = { params: Promise<{ id: string }> };

/** Batch ingest Rhino OOO History rows idempotent via client_event_id per vault.id. */
export async function POST(request: Request, context: RouteContext) {
  const { id: projectId } = await context.params;
  const gate = await requireCadProjectWrite(projectId);
  if (!gate.ok) {
    return NextResponse.json({ error: gate.message }, { status: gate.status });
  }
  const user = gate.user;

  let body: {
    events?: OooHistoryIngestRow[];
    ensure_genesis?: boolean;
    project_title?: string;
    vault_id?: string;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const rows = Array.isArray(body.events) ? body.events : [];
  if (rows.length === 0 && !body.ensure_genesis) {
    return NextResponse.json({ error: "events array required" }, { status: 400 });
  }

  for (const row of rows) {
    if (!row.client_event_id?.trim() || !row.event_name?.trim()) {
      return NextResponse.json(
        { error: "Each event needs client_event_id and event_name" },
        { status: 400 },
      );
    }
  }

  const headerHostModel = hostModelIdFromRequest(request);
  const stampedRows =
    headerHostModel && rows.length
      ? rows.map((row) => {
          const payload =
            row.payload && typeof row.payload === "object"
              ? { ...(row.payload as Record<string, unknown>) }
              : {};
          if (typeof payload.host_model_id !== "string" || !String(payload.host_model_id).trim()) {
            payload.host_model_id = headerHostModel;
          }
          return { ...row, payload };
        })
      : rows;

  try {
    const title = defaultVaultTitle(body.project_title);
    const result = await ingestRhinoHistoryBatch({
      projectId,
      userId: user.id,
      projectTitle: title,
      vaultId: body.vault_id?.trim() || null,
      rows: stampedRows,
      ensureGenesis: Boolean(body.ensure_genesis),
    });

    return NextResponse.json({
      ok: true,
      vault_id: projectId,
      ...result,
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Ingest failed" },
      { status: 503 },
    );
  }
}
