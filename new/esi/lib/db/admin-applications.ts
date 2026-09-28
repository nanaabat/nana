import {
  contactSalesTopicLabel,
  isContactSalesTopicId,
} from "@/lib/contact-sales/contact-sales-content";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import {
  listCareersApplications,
  listCareersRoundsForApplication,
} from "@/lib/db/careers-applications";
import { createCareersResumeSignedUrl } from "@/lib/db/careers-resumes";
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
import { requestHasOneMonthFreeOverride } from "@/lib/billing/grant-one-month-free";

export type AdminApplicationKind =
  | "beta_code"
  | "head_lead"
  | "warm_join"
  | "sales"
  | "careers"
  | "doud_demo";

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
  /** Accepted tester discontinued — Issue Care emails stop. */
  discontinuedAt?: string | null;
  programEndsAt?: string | null;
  /** Admin queued/applied 1-month complimentary (free) override. */
  oneMonthFreeOverride?: boolean;
  /** Present for head_lead rows so admin can accept/decline/provision. */
  headLeadApplicationId?: string;
  headLeadCohortId?: string | null;
  headLeadCodesSeeded?: number;
  commitSixMonths?: boolean;
  understandCompAfterCommit?: boolean;
  /** Present for sales inquiry rows. */
  salesInquiryId?: string;
  salesTopic?: string;
  salesCompany?: string | null;
  salesPriority?: "normal" | "high";
  kickoffStartsAt?: string | null;
  phone?: string | null;
  /** Careers application fields */
  careersApplicationId?: string;
  careersRoleSlug?: string;
  careersRoleTitle?: string;
  careersPipelineStage?: string;
  careersCurrentRound?: number;
  careersResumeFilename?: string | null;
  careersHasResume?: boolean;
  careersVisa?: string | null;
  careersLinkedin?: string | null;
  careersGithub?: string | null;
  careersCanHire?: boolean;
  careersCanIssueBeta?: boolean;
  careersOpenRoundId?: string | null;
  careersNeedsDecision?: boolean;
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

/** Inbox row for a person who submitted the Meet Doud form. */
export function doudDemoInterestEmail(row: {
  id: string;
  name: string;
  email: string;
  company?: string | null;
  location?: string | null;
  team_size?: string | null;
  making?: string | null;
  found_us?: string | null;
  notes?: string | null;
  starts_at: string;
  created_at: string;
}): AdminApplicationEmail {
  const email = String(row.email ?? "");
  const name = String(row.name ?? "").trim() || email;
  const company = row.company?.trim() || "(none)";
  const location = row.location?.trim() || "(none)";
  const teamSize = row.team_size?.trim() || "(none)";
  const making = row.making?.trim() || "(none)";
  const foundUs = row.found_us?.trim() || "(none)";
  const notes = row.notes?.trim() || "";
  const when = formatWhen(row.starts_at);
  const createdAt = String(row.created_at);
  const subject = `Doud DEMO Interest · ${name}`;
  const bodyText = `Doud DEMO Interest

Name: ${name}
Email: ${email}
Company or school: ${company}
Where: ${location}
Team size: ${teamSize}
Making: ${making}
Found us: ${foundUs}
Demo: ${when} Eastern
${notes ? `Notes: ${notes}\n` : ""}
Submitted: ${formatWhen(createdAt)}
`;
  return {
    id: String(row.id),
    kind: "doud_demo",
    key: `doud_demo:${row.id}`,
    fromEmail: email,
    fromName: name,
    subject,
    preview: `${company} · Demo ${when} Eastern`,
    bodyText,
    bodyHtml: `<p><strong>Doud DEMO Interest</strong></p>
<p><strong>Name:</strong> ${esc(name)}</p>
<p><strong>Email:</strong> <a href="mailto:${esc(email)}">${esc(email)}</a></p>
<p><strong>Company or school:</strong> ${esc(company)}</p>
<p><strong>Where:</strong> ${esc(location)}</p>
<p><strong>Team size:</strong> ${esc(teamSize)}</p>
<p><strong>Making:</strong> ${esc(making)}</p>
<p><strong>Found us:</strong> ${esc(foundUs)}</p>
<p><strong>Demo:</strong> ${esc(when)} Eastern</p>
${notes ? `<p><strong>Notes:</strong> ${esc(notes)}</p>` : ""}
<p style="margin-top:24px;">Submitted ${esc(formatWhen(createdAt))}</p>`,
    status: "confirmed",
    createdAt,
    kickoffStartsAt: row.starts_at,
  };
}

export async function listAdminApplicationEmails(
  limit = 150,
): Promise<AdminApplicationEmail[] | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;

  const [betaRes, headRes, warmRes, salesRes, doudDemoRes] = await Promise.all([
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
    admin
      .from("sales_inquiries")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(limit),
    admin
      .from("doud_meet_bookings")
      .select(
        "id, name, email, company, location, team_size, making, found_us, notes, starts_at, created_at",
      )
      .eq("status", "confirmed")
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
  if (salesRes.error && !/sales_inquiries|relation|does not exist/i.test(salesRes.error.message)) {
    console.error("[admin-applications] sales_inquiries", salesRes.error.message);
  }
  if (
    doudDemoRes.error &&
    !/doud_meet_bookings|relation|does not exist/i.test(doudDemoRes.error.message)
  ) {
    console.error("[admin-applications] doud_meet_bookings", doudDemoRes.error.message);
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
    const discontinuedAt = (row.discontinued_at as string | null) ?? null;
    const programEndsAt = (row.program_ends_at as string | null) ?? null;
    const oneMonthFreeOverride = requestHasOneMonthFreeOverride({
      one_month_free_override: row.one_month_free_override as boolean | null,
      admin_notes: row.admin_notes as string | null,
    });
    const subject = `[${cadLaneLabel(cadLane)}] Beta code application · ${email}`;
    const bodyText = `New beta code application

From: ${email}
Name: ${(row.name as string | null)?.trim() || "(none)"}
Phone: ${phone || "(none)"}
Kickoff: ${formatWhen(kickoff)}
Host: ${(row.intro_host_email as string | null) || "(none)"}
Status: ${status}
Program ends: ${programEndsAt ? formatWhen(programEndsAt) : "(n/a)"}
Discontinued: ${discontinuedAt ? formatWhen(discontinuedAt) : "no"}
1 month free: ${oneMonthFreeOverride ? "yes" : "no"}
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
        oneMonthFreeOverride ? "1 mo free" : null,
        discontinuedAt ? "discontinued" : status,
      ]
        .filter(Boolean)
        .join(" · "),
      bodyText,
      bodyHtml: `<p><strong>From:</strong> ${esc(email)}</p>
<p><strong>Name:</strong> ${esc((row.name as string | null)?.trim() || "(none)")}</p>
<p><strong>Phone:</strong> ${esc(phone || "(none)")}</p>
<p><strong>Kickoff:</strong> ${esc(formatWhen(kickoff))}</p>
<p><strong>Host:</strong> ${esc((row.intro_host_email as string | null) || "(none)")}</p>
<p><strong>Status:</strong> ${esc(status)}${discontinuedAt ? " · discontinued" : ""}</p>
<p><strong>Program ends:</strong> ${esc(programEndsAt ? formatWhen(programEndsAt) : "(n/a)")}</p>
<p><strong>1 month free:</strong> ${oneMonthFreeOverride ? "yes" : "no"}</p>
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
      discontinuedAt,
      programEndsAt,
      oneMonthFreeOverride,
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
    const screening = (row.screening_starts_at as string | null) ?? null;
    const host = (row.screening_host_email as string | null) ?? null;
    const commitSix = Boolean(row.commit_six_months);
    const understandComp = Boolean(row.understand_comp_after_commit);
    const codesSeeded = Number(row.invite_codes_seeded ?? 0);
    const leadId = (row.head_beta_lead_id as string | null) ?? null;
    const subject = `Head Beta Lead application · ${name}`;
    const bodyText = `New Head Beta Lead application

Name: ${name}
Email: ${email}
City / timezone: ${(row.city_timezone as string | null) || "(none)"}
Portfolio: ${(row.portfolio_url as string | null) || "(none)"}
Screening: ${screening ? formatWhen(String(screening)) : "(not booked)"}
Host: ${host || "(none)"}
Commit 6 months: ${commitSix ? "yes" : "no"}
Understands comp on call: ${understandComp ? "yes" : "no"}
Status: ${status}
${leadId ? `Lead roster id: ${leadId}\n` : ""}${codesSeeded ? `Codes seeded: ${codesSeeded}\n` : ""}${
      row.agreed_pay_cents_per_recruit != null
        ? `Agreed pay: $${(Number(row.agreed_pay_cents_per_recruit) / 100).toFixed(2)} / managed tester / mo\n`
        : ""
    }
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
      preview: [
        screening ? `Screening ${formatWhen(String(screening))}` : null,
        why.slice(0, 80) || null,
        status,
      ]
        .filter(Boolean)
        .join(" · "),
      bodyText,
      bodyHtml: `<p><strong>Name:</strong> ${esc(name)}</p>
<p><strong>Email:</strong> <a href="mailto:${esc(email)}">${esc(email)}</a></p>
<p><strong>City / timezone:</strong> ${esc((row.city_timezone as string | null) || "(none)")}</p>
<p><strong>Portfolio:</strong> ${esc((row.portfolio_url as string | null) || "(none)")}</p>
<p><strong>Screening:</strong> ${esc(screening ? formatWhen(String(screening)) : "(not booked)")}</p>
<p><strong>Host:</strong> ${esc(host || "(none)")}</p>
<p><strong>Commit 6 months:</strong> ${commitSix ? "yes" : "no"}</p>
<p><strong>Understands comp on call:</strong> ${understandComp ? "yes" : "no"}</p>
<p><strong>Status:</strong> ${esc(status)}</p>
${leadId ? `<p><strong>Lead roster id:</strong> ${esc(leadId)}</p>` : ""}
${codesSeeded ? `<p><strong>Codes seeded:</strong> ${codesSeeded}</p>` : ""}
${
  row.agreed_pay_cents_per_recruit != null
    ? `<p><strong>Agreed pay:</strong> $${(Number(row.agreed_pay_cents_per_recruit) / 100).toFixed(2)} / managed tester / mo (e.g. 10 → $${((Number(row.agreed_pay_cents_per_recruit) * 10) / 100).toFixed(2)})</p>`
    : ""
}
<p><strong>Why you</strong></p>
<p style="white-space:pre-wrap;">${esc(why)}</p>
<p><strong>Networks</strong></p>
<p style="white-space:pre-wrap;">${esc(networks)}</p>
<p style="color:#888;margin-top:24px;">Submitted ${esc(formatWhen(createdAt))}</p>`,
      status,
      createdAt,
      headLeadApplicationId: String(row.id),
      headLeadCodesSeeded: codesSeeded,
      commitSixMonths: commitSix,
      understandCompAfterCommit: understandComp,
      kickoffStartsAt: screening,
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

  const salesRows = salesRes.error ? [] : (salesRes.data ?? []);
  const salesBookingIds = salesRows
    .map((row) => (row.booking_id ? String(row.booking_id) : null))
    .filter((id): id is string => Boolean(id));
  const salesKickoffByBooking = new Map<string, string>();
  if (salesBookingIds.length) {
    const { data: bookingRows } = await admin
      .from("beta_intro_bookings")
      .select("id, starts_at")
      .in("id", salesBookingIds);
    for (const b of bookingRows ?? []) {
      salesKickoffByBooking.set(String(b.id), String(b.starts_at));
    }
  }

  for (const row of salesRows) {
    const email = String(row.email ?? "");
    const company = (row.company as string | null)?.trim() || null;
    const topicRaw = String(row.topic ?? "other");
    const topicLabel = isContactSalesTopicId(topicRaw)
      ? contactSalesTopicLabel(topicRaw)
      : topicRaw;
    const message = (row.message as string | null)?.trim() || "";
    const status = String(row.status ?? "new");
    const priority = (row.priority as string | null) === "high" ? "high" : "normal";
    const createdAt = String(row.created_at);
    const notes = (row.admin_notes as string | null)?.trim() || "";
    const kickoff = row.booking_id
      ? salesKickoffByBooking.get(String(row.booking_id)) ?? null
      : null;

    const subject = `[Sales] ${topicLabel} · ${company || email}`;
    const bodyText = `Sales inquiry

From: ${email}
Company: ${company || "(none)"}
Topic: ${topicLabel}
Status: ${status}
Priority: ${priority}
Demo: ${formatWhen(kickoff)}

Message:
${message || "(none)"}

${notes ? `Admin notes:\n${notes}\n\n` : ""}Submitted: ${formatWhen(createdAt)}
`;
    out.push({
      id: String(row.id),
      kind: "sales",
      key: `sales:${row.id}`,
      fromEmail: email,
      fromName: company || email.split("@")[0] || email,
      subject,
      preview: [
        topicLabel,
        priority === "high" ? "High priority" : null,
        kickoff ? `Demo ${formatWhen(kickoff)}` : status,
      ]
        .filter(Boolean)
        .join(" · "),
      bodyText,
      bodyHtml: `<p><strong>From:</strong> <a href="mailto:${esc(email)}">${esc(email)}</a></p>
<p><strong>Company:</strong> ${esc(company || "(none)")}</p>
<p><strong>Topic:</strong> ${esc(topicLabel)}</p>
<p><strong>Status:</strong> ${esc(status)}</p>
<p><strong>Priority:</strong> ${esc(priority)}</p>
<p><strong>Demo booked:</strong> ${esc(formatWhen(kickoff))}</p>
${message ? `<p style="margin-top:16px;"><strong>Message</strong></p><p style="white-space:pre-wrap;">${esc(message)}</p>` : ""}
${notes ? `<p style="margin-top:16px;"><strong>Admin notes</strong></p><p style="white-space:pre-wrap;">${esc(notes)}</p>` : ""}
<p style="color:#888;margin-top:24px;">Submitted ${esc(formatWhen(createdAt))}</p>`,
      status,
      createdAt,
      salesInquiryId: String(row.id),
      salesTopic: topicLabel,
      salesCompany: company,
      salesPriority: priority,
      kickoffStartsAt: kickoff,
    });
  }

  out.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));

  // Careers applications (grouped in UI by role).
  try {
    const careers = await listCareersApplications(limit);
    const bookingIds = careers
      .map((c) => c.interview_booking_id)
      .filter((id): id is string => Boolean(id));
    const kickoffByBooking = new Map<string, string>();
    if (bookingIds.length) {
      const { data: bookingRows } = await admin
        .from("beta_intro_bookings")
        .select("id, starts_at")
        .in("id", bookingIds);
      for (const b of bookingRows ?? []) {
        kickoffByBooking.set(String(b.id), String(b.starts_at));
      }
    }

    for (const row of careers) {
      const rounds = await listCareersRoundsForApplication(row.id);
      const openRound =
        [...rounds].reverse().find((r) => r.status === "slots_sent" || r.status === "booked") ??
        null;
      const needsDecision = rounds.some(
        (r) => r.status === "completed" && !r.decision,
      );
      const latestCompleted = [...rounds]
        .reverse()
        .find((r) => r.status === "completed" || r.decision);
      const kickoff = row.interview_booking_id
        ? kickoffByBooking.get(row.interview_booking_id) ?? null
        : null;

      let resumeLinkHtml = "";
      if (row.resume_storage_path) {
        const signed = await createCareersResumeSignedUrl(row.resume_storage_path);
        if (signed) {
          resumeLinkHtml = `<p><strong>Resume:</strong> <a href="${esc(signed)}" target="_blank" rel="noopener noreferrer">${esc(row.resume_filename || "Download")}</a></p>`;
        } else {
          resumeLinkHtml = `<p><strong>Resume:</strong> ${esc(row.resume_filename || "on file")} (signed URL unavailable)</p>`;
        }
      } else if (row.resume_filename) {
        resumeLinkHtml = `<p><strong>Resume:</strong> ${esc(row.resume_filename)} (email attachment only)</p>`;
      }

      const roundsHtml = rounds.length
        ? `<p style="margin-top:16px;"><strong>Interview rounds</strong></p><ul>${rounds
            .map(
              (r) =>
                `<li>Round ${r.round_number} · ${esc(r.kind)} · ${r.duration_minutes}m · ${esc(r.status)}${r.decision ? ` · decision: ${esc(r.decision)}` : ""}</li>`,
            )
            .join("")}</ul>`
        : `<p style="margin-top:16px;color:#888;">No interview rounds yet.</p>`;

      const canHire =
        row.pipeline_stage === "offer" ||
        row.status === "offer" ||
        (row.status === "interview_completed" && Boolean(latestCompleted?.decision === "advance" || latestCompleted?.decision === "hire"));
      const canIssueBeta =
        (row.status === "hired" || row.pipeline_stage === "hired") && !row.beta_invite_sent_at;

      const subject = `[Careers · ${row.role_title}] ${row.name}`;
      const bodyText = `Careers application

Role: ${row.role_title} (${row.role_slug})
Name: ${row.name}
Email: ${row.email}
Visa sponsorship: ${row.visa}
LinkedIn: ${row.linkedin || "(none)"}
GitHub: ${row.github || "(none)"}
Status: ${row.status}
Pipeline: ${row.pipeline_stage}
Round: ${row.current_round}
Interview: ${formatWhen(kickoff)}
Resume: ${row.resume_filename || "(none)"}

Project note:
${row.project_note}

Submitted: ${formatWhen(row.created_at)}
`;

      out.push({
        id: row.id,
        kind: "careers",
        key: `careers:${row.id}`,
        fromEmail: row.email,
        fromName: row.name || row.email,
        subject,
        preview: [
          row.role_title,
          `R${row.current_round || 0}`,
          kickoff ? `Interview ${formatWhen(kickoff)}` : row.pipeline_stage,
        ]
          .filter(Boolean)
          .join(" · "),
        bodyText,
        bodyHtml: `<p><strong>Role:</strong> ${esc(row.role_title)} <span style="color:#888;">(${esc(row.role_slug)})</span></p>
<p><strong>Name:</strong> ${esc(row.name)}</p>
<p><strong>Email:</strong> <a href="mailto:${esc(row.email)}">${esc(row.email)}</a></p>
<p><strong>Visa sponsorship:</strong> ${esc(row.visa)}</p>
<p><strong>LinkedIn:</strong> ${esc(row.linkedin || "(none)")}</p>
<p><strong>GitHub:</strong> ${esc(row.github || "(none)")}</p>
<p><strong>Status:</strong> ${esc(row.status)} · <strong>Pipeline:</strong> ${esc(row.pipeline_stage)} · <strong>Round:</strong> ${row.current_round}</p>
<p><strong>Interview booked:</strong> ${esc(formatWhen(kickoff))}</p>
${resumeLinkHtml}
<p style="margin-top:16px;"><strong>Project note</strong></p>
<p style="white-space:pre-wrap;">${esc(row.project_note)}</p>
${roundsHtml}
<p style="color:#888;margin-top:24px;">Submitted ${esc(formatWhen(row.created_at))}</p>`,
        status: row.status,
        createdAt: row.created_at,
        kickoffStartsAt: kickoff,
        careersApplicationId: row.id,
        careersRoleSlug: row.role_slug,
        careersRoleTitle: row.role_title,
        careersPipelineStage: row.pipeline_stage,
        careersCurrentRound: row.current_round,
        careersResumeFilename: row.resume_filename,
        careersHasResume: Boolean(row.resume_storage_path || row.resume_filename),
        careersVisa: row.visa,
        careersLinkedin: row.linkedin,
        careersGithub: row.github,
        careersCanHire: canHire,
        careersCanIssueBeta: canIssueBeta,
        careersOpenRoundId: openRound?.id ?? null,
        careersNeedsDecision: needsDecision || row.status === "interview_completed",
      });
    }
  } catch (e) {
    console.error(
      "[admin-applications] careers",
      e instanceof Error ? e.message : e,
    );
  }

  for (const row of doudDemoRes.error ? [] : (doudDemoRes.data ?? [])) {
    out.push(
      doudDemoInterestEmail({
        id: String(row.id),
        name: String(row.name ?? ""),
        email: String(row.email ?? ""),
        company: (row.company as string | null) ?? null,
        location: (row.location as string | null) ?? null,
        team_size: (row.team_size as string | null) ?? null,
        making: (row.making as string | null) ?? null,
        found_us: (row.found_us as string | null) ?? null,
        notes: (row.notes as string | null) ?? null,
        starts_at: String(row.starts_at ?? ""),
        created_at: String(row.created_at ?? ""),
      }),
    );
  }

  out.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  return out.slice(0, limit);
}
