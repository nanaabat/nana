import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import {
  labelForCadId,
  labelForVersioningId,
  formatToolLabels,
} from "@/lib/beta/design-tools";
import {
  cadLaneLabel,
  resolveCadApplicationLane,
  type CadApplicationLane,
} from "@/lib/beta/cad-application-lane";

export type AdminApplicationKind = "beta_code" | "head_lead" | "warm_join";

export type AdminApplicationEmail = {
  id: string;
  kind: AdminApplicationKind;
  /** Stable key for UI selection across kinds. */
  key: string;
  fromEmail: string;
  fromName: string;
  subject: string;
  preview: string;
  bodyText: string;
  bodyHtml: string;
  status: string;
  createdAt: string;
  cadLane?: CadApplicationLane;
  cadSoftwares?: string[];
  /** Present for beta_code rows so admin can accept/reject. */
  betaRequestId?: string;
  kickoffStartsAt?: string | null;
  phone?: string | null;
};

function esc(value: string): string {
  return value.replace(/</g, "&lt;").replace(/\n/g, "<br/>");
}

function asStringArray(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((v) => String(v)).filter(Boolean);
}

function formatWhen(iso: string | null | undefined): string {
  if (!iso) return "(none)";
  return new Date(iso).toLocaleString("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "America/New_York",
  });
}

export async function listAdminApplicationEmails(
  limit = 150,
): Promise<AdminApplicationEmail[] | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;

  const [betaRes, headRes, warmRes] = await Promise.all([
    admin
      .from("beta_code_requests")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(limit),
    admin
      .from("head_lead_applications")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(limit),
    admin
      .from("beta_warm_joins")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(limit),
  ]);

  if (betaRes.error) {
    console.error("[admin-applications] beta_code_requests", betaRes.error.message);
  }
  if (headRes.error) {
    console.error("[admin-applications] head_lead_applications", headRes.error.message);
  }
  if (warmRes.error) {
    console.error("[admin-applications] beta_warm_joins", warmRes.error.message);
  }

  const out: AdminApplicationEmail[] = [];

  for (const row of betaRes.error ? [] : (betaRes.data ?? [])) {
    const email = String(row.email ?? "");
    const phone = (row.phone as string | null) ?? null;
    const cadIds = asStringArray(row.cad_softwares);
    const cadLane = resolveCadApplicationLane(cadIds);
    const cad = formatToolLabels(cadIds, labelForCadId);
    const versioning = formatToolLabels(
      asStringArray(row.versioning_tools),
      labelForVersioningId,
    );
    const other = (row.tools_other as string | null)?.trim() || "";
    const kickoff = (row.intro_call_booked_at as string | null) ?? null;
    const status = String(row.status ?? "pending");
    const createdAt = String(row.created_at);
    const subject = `[${cadLaneLabel(cadLane)}] Beta code application · ${email}`;
    const bodyText = `New beta code application

From: ${email}
Name: ${(row.name as string | null)?.trim() || "(none)"}
Phone: ${phone || "(none)"}
Kickoff: ${formatWhen(kickoff)}
Host: ${(row.intro_host_email as string | null) || "(none)"}
Status: ${status}
Lane: ${cadLaneLabel(cadLane)}

CAD / design: ${cad || "(none)"}
Versioning / sync: ${versioning || "(none)"}
${other ? `Other tools: ${other}\n` : ""}
Submitted: ${formatWhen(createdAt)}
`;
    out.push({
      id: String(row.id),
      kind: "beta_code",
      key: `beta_code:${row.id}`,
      fromEmail: email,
      fromName: (row.name as string | null)?.trim() || email.split("@")[0] || email,
      subject,
      preview: [
        cad ? `CAD: ${cad}` : `Lane: ${cadLaneLabel(cadLane)}`,
        kickoff ? `Kickoff ${formatWhen(kickoff)}` : null,
        status,
      ]
        .filter(Boolean)
        .join(" · "),
      bodyText,
      bodyHtml: `<p><strong>From:</strong> ${esc(email)}</p>
<p><strong>Name:</strong> ${esc((row.name as string | null)?.trim() || "(none)")}</p>
<p><strong>Phone:</strong> ${esc(phone || "(none)")}</p>
<p><strong>Kickoff:</strong> ${esc(formatWhen(kickoff))}</p>
<p><strong>Host:</strong> ${esc((row.intro_host_email as string | null) || "(none)")}</p>
<p><strong>Status:</strong> ${esc(status)}</p>
<p><strong>Lane:</strong> ${esc(cadLaneLabel(cadLane))}</p>
<p><strong>CAD / design:</strong> ${esc(cad || "(none)")}</p>
<p><strong>Versioning / sync:</strong> ${esc(versioning || "(none)")}</p>
${other ? `<p><strong>Other tools:</strong> ${esc(other)}</p>` : ""}
<p style="color:#888;margin-top:24px;">Submitted ${esc(formatWhen(createdAt))}</p>`,
      status,
      createdAt,
      cadLane,
      cadSoftwares: cadIds,
      betaRequestId: String(row.id),
      kickoffStartsAt: kickoff,
      phone,
    });
  }

  for (const row of headRes.error ? [] : (headRes.data ?? [])) {
    const name = String(row.name ?? "");
    const email = String(row.email ?? "");
    const status = String(row.status ?? "pending");
    const createdAt = String(row.created_at);
    const why = String(row.why_you ?? "");
    const networks = String(row.networks ?? "");
    const subject = `Head Beta Lead application · ${name}`;
    const bodyText = `New Head Beta Lead application

Name: ${name}
Email: ${email}
City / timezone: ${(row.city_timezone as string | null) || "(none)"}
Portfolio: ${(row.portfolio_url as string | null) || "(none)"}
Status: ${status}

Why you:
${why}

Networks:
${networks}

Submitted: ${formatWhen(createdAt)}
`;
    out.push({
      id: String(row.id),
      kind: "head_lead",
      key: `head_lead:${row.id}`,
      fromEmail: email,
      fromName: name || email,
      subject,
      preview: why.slice(0, 100) || `Head Lead · ${status}`,
      bodyText,
      bodyHtml: `<p><strong>Name:</strong> ${esc(name)}</p>
<p><strong>Email:</strong> <a href="mailto:${esc(email)}">${esc(email)}</a></p>
<p><strong>City / timezone:</strong> ${esc((row.city_timezone as string | null) || "(none)")}</p>
<p><strong>Portfolio:</strong> ${esc((row.portfolio_url as string | null) || "(none)")}</p>
<p><strong>Status:</strong> ${esc(status)}</p>
<p><strong>Why you</strong></p>
<p style="white-space:pre-wrap;">${esc(why)}</p>
<p><strong>Networks</strong></p>
<p style="white-space:pre-wrap;">${esc(networks)}</p>
<p style="color:#888;margin-top:24px;">Submitted ${esc(formatWhen(createdAt))}</p>`,
      status,
      createdAt,
    });
  }

  // Warm joins: Head Lead always; beta only when there is no beta_code_request yet
  // (so a failed code-queue still surfaces CAD lane on /admin/application).
  const betaEmails = new Set(
    out.filter((i) => i.kind === "beta_code").map((i) => i.fromEmail.toLowerCase()),
  );

  for (const row of warmRes.error ? [] : (warmRes.data ?? [])) {
    const role = String(row.role ?? "");
    const email = String(row.email ?? "").toLowerCase();
    if (role === "beta" && betaEmails.has(email)) continue;

    const name = String(row.name ?? "");
    const createdAt = String(row.created_at);
    const kickoff = (row.kickoff_starts_at as string | null) ?? null;
    const phone = (row.phone as string | null) ?? null;
    const cadIds = asStringArray(row.cad_softwares);
    const cadLane = resolveCadApplicationLane(cadIds);
    const cad = formatToolLabels(cadIds, labelForCadId);
    const versioning = formatToolLabels(
      asStringArray(row.versioning_tools),
      labelForVersioningId,
    );
    const other = (row.tools_other as string | null)?.trim() || "";

    if (role === "beta") {
      const subject = `[${cadLaneLabel(cadLane)}] Beta code application · ${email}`;
      const bodyText = `New beta code application (from warm join)

From: ${email}
Name: ${name || "(none)"}
Phone: ${phone || "(none)"}
Kickoff: ${formatWhen(kickoff)}
Lane: ${cadLane}

CAD / design: ${cad || "(none)"}
Versioning / sync: ${versioning || "(none)"}
${other ? `Other tools: ${other}\n` : ""}
Submitted: ${formatWhen(createdAt)}
`;
      out.push({
        id: String(row.id),
        kind: "beta_code",
        key: `warm_beta:${row.id}`,
        fromEmail: email,
        fromName: name || email.split("@")[0] || email,
        subject,
        preview: [
          cad ? `CAD: ${cad}` : null,
          kickoff ? `Kickoff ${formatWhen(kickoff)}` : null,
        ]
          .filter(Boolean)
          .join(" · ") || `Beta request · pending`,
        bodyText,
        bodyHtml: `<p><strong>From:</strong> ${esc(email)}</p>
<p><strong>Name:</strong> ${esc(name || "(none)")}</p>
<p><strong>Phone:</strong> ${esc(phone || "(none)")}</p>
<p><strong>Kickoff:</strong> ${esc(formatWhen(kickoff))}</p>
<p><strong>Lane:</strong> ${esc(cadLaneLabel(cadLane))}</p>
<p><strong>CAD / design:</strong> ${esc(cad || "(none)")}</p>
<p><strong>Versioning / sync:</strong> ${esc(versioning || "(none)")}</p>
${other ? `<p><strong>Other tools:</strong> ${esc(other)}</p>` : ""}
<p style="color:#888;margin-top:24px;">Submitted ${esc(formatWhen(createdAt))}</p>`,
        status: "pending",
        createdAt,
        cadLane,
        cadSoftwares: cadIds,
        kickoffStartsAt: kickoff,
        phone,
      });
      continue;
    }

    const subject = `Warm join · Paid Head Beta Lead · ${name}`;
    const bodyText = `Warm join commitment (Head Lead)

Name: ${name}
Email: ${email}
Phone: ${phone || "(none)"}
Kickoff: ${formatWhen(kickoff)}
CAD / design: ${cad || "(none)"}

Submitted: ${formatWhen(createdAt)}
`;
    out.push({
      id: String(row.id),
      kind: "warm_join",
      key: `warm_join:${row.id}`,
      fromEmail: email,
      fromName: name || email,
      subject,
      preview: [
        cad ? `CAD: ${cad}` : null,
        `Kickoff ${formatWhen(kickoff)}`,
      ]
        .filter(Boolean)
        .join(" · "),
      bodyText,
      bodyHtml: `<p><strong>Name:</strong> ${esc(name)}</p>
<p><strong>Email:</strong> ${esc(email)}</p>
<p><strong>Phone:</strong> ${esc(phone || "(none)")}</p>
<p><strong>Kickoff:</strong> ${esc(formatWhen(kickoff))}</p>
<p><strong>CAD / design:</strong> ${esc(cad || "(none)")}</p>
<p style="color:#888;margin-top:24px;">Submitted ${esc(formatWhen(createdAt))}</p>`,
      status: "committed",
      createdAt,
      cadLane: cadIds.length ? cadLane : undefined,
      cadSoftwares: cadIds.length ? cadIds : undefined,
      kickoffStartsAt: kickoff,
      phone,
    });
  }

  out.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  return out.slice(0, limit);
}
