import { NextResponse } from "next/server";
import { deleteShapeCopiesForEnterprise, deleteShapeCopiesForTeam } from "@/lib/db/geometry-training";
import { flushPendingSeatCharges } from "@/lib/billing/seat-overage";
import { readPaidTeamInvoice, updatePaidTeamQuantity } from "@/lib/billing/sync-team-seats";
import { getCurrentUser } from "@/lib/auth/session";
import {
  adoptTeamIntoEnterprise,
  createCustomerEnterprise,
  findCustomerEnterpriseForUser,
  setEnterpriseSeatCount,
  syncEnterpriseDirectory,
  updateEnterpriseSignIn,
  userEnterpriseRole,
  writeTeamAudit,
} from "@/lib/db/customer-enterprises";
import {
  acceptCustomerTeamInvite,
  attachVaultToCustomerTeam,
  createCustomerTeam,
  findCustomerTeamForUser,
  inviteCustomerTeamMember,
  leaveCustomerTeam,
  listCustomerTeamsForUser,
  removeCustomerTeamMember,
  setCustomerTeamSeats,
  shareVaultWithCustomerTeam,
  transferCustomerTeam,
} from "@/lib/db/customer-teams";
import { seatAllowanceForUser } from "@/lib/db/seat-memory";
import { sendTeamSeatInviteEmail } from "@/lib/email/send-team-seat-invite-email";
import { assertTeamCapWithinPool } from "@/lib/teams/enterprise";

function emailOf(user: { email?: string | null }): string {
  return String(user.email || "").trim().toLowerCase();
}

function issuersOf(user: { identities?: { identity_data?: Record<string, unknown> }[] | null }): string[] {
  return (user.identities ?? [])
    .map((identity) => String(identity.identity_data?.iss || ""))
    .filter(Boolean);
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const email = emailOf(user);
  try {
    const [teams, enterprise, paid, allowance] = await Promise.all([
      listCustomerTeamsForUser({ userId: user.id, email }),
      findCustomerEnterpriseForUser({ userId: user.id, email }),
      readPaidTeamInvoice(user.id).catch(() => ({ ok: false as const, message: "A paid team plan is required before opening a team." })),
      seatAllowanceForUser(user.id),
    ]);
    const subscriptionId = enterprise?.stripeSubscriptionId || teams[0]?.stripeSubscriptionId || null;
    await flushPendingSeatCharges(subscriptionId).catch(() => undefined);
    return NextResponse.json({
      ok: true,
      team: teams[0] ?? null,
      teams,
      enterprise,
      paid: paid.ok ? paid.invoice : null,
      allowance,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not load the team.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const action = String(body.action || "");
  const email = emailOf(user);
  const teamId = String(body.teamId || "") || null;
  try {
    const enterprise = await findCustomerEnterpriseForUser({ userId: user.id, email });
    const billing = enterprise ? await userEnterpriseRole({ userId: user.id, enterpriseId: enterprise.id }) : null;
    const actorRole = billing ? "billing" : null;

    if (action === "company") {
      const paid = await readPaidTeamInvoice(user.id);
      if (!paid.ok) throw new Error(paid.message);
      const company = await createCustomerEnterprise({
        userId: user.id,
        email,
        name: String(body.name || ""),
        domain: String(body.domain || ""),
        seatCount: paid.invoice.seats,
        stripeSubscriptionId: paid.invoice.subscriptionId,
      });
      await writeTeamAudit({
        enterpriseId: company.id,
        teamId: null,
        actorId: user.id,
        action: "company.open",
        detail: company.name,
      });
      return NextResponse.json({ ok: true, enterprise: company });
    }

    if (action === "org-training") {
      const allow = body.allow === true;
      const admin = (await import("@/lib/db/service-role")).createSupabaseServiceRoleClient();
      if (!admin) throw new Error("Team storage is not configured.");
      if (enterprise) {
        if (billing !== "billing" && billing !== "admin") {
          throw new Error("Only the company billing admin can set company training.");
        }
        const { error } = await admin
          .from("customer_enterprises")
          .update({ training_allowed: allow })
          .eq("id", enterprise.id);
        if (error) throw new Error(error.message);
        if (!allow) await deleteShapeCopiesForEnterprise(enterprise.id);
        return NextResponse.json({ ok: true, trainingAllowed: allow });
      }
      const team = await findCustomerTeamForUser({ userId: user.id, email });
      if (!team || team.role !== "owner") throw new Error("Only the team owner can set team training.");
      const { error } = await admin.from("customer_teams").update({ training_allowed: allow }).eq("id", team.id);
      if (error) throw new Error(error.message);
      if (!allow) await deleteShapeCopiesForTeam(team.id);
      return NextResponse.json({ ok: true, trainingAllowed: allow });
    }

    if (action === "signin") {
      const company = await updateEnterpriseSignIn({
        userId: user.id,
        ssoIssuer: String(body.ssoIssuer || ""),
        ssoClientId: String(body.ssoClientId || ""),
        ssoClientSecret: String(body.ssoClientSecret || ""),
      });
      await writeTeamAudit({
        enterpriseId: company.id,
        teamId: null,
        actorId: user.id,
        action: "company.signin",
        detail: company.ssoIssuer || "domain only",
      });
      return NextResponse.json({ ok: true, enterprise: company });
    }

    if (action === "company-seats") {
      if (!enterprise?.stripeSubscriptionId) throw new Error("The company invoice is not connected.");
      const seats = await updatePaidTeamQuantity({
        subscriptionId: enterprise.stripeSubscriptionId,
        seats: Number(body.seatCount),
      });
      const company = await setEnterpriseSeatCount({ userId: user.id, seatCount: seats });
      await writeTeamAudit({
        enterpriseId: company.id,
        teamId: null,
        actorId: user.id,
        action: "company.seats",
        detail: String(seats),
      });
      return NextResponse.json({ ok: true, enterprise: company });
    }

    if (action === "adopt") {
      await adoptTeamIntoEnterprise({ userId: user.id, email, teamId: String(body.teamId || "") });
      const team = await findCustomerTeamForUser({ userId: user.id, email });
      return NextResponse.json({ ok: true, team });
    }

    if (action === "directory") {
      const diff = await syncEnterpriseDirectory({
        userId: user.id,
        teamId: String(body.teamId || enterprise?.directoryTeamId || ""),
        emails: String(body.emails || "").split(/[\s,;]+/),
      });
      await writeTeamAudit({
        enterpriseId: enterprise?.id ?? null,
        teamId: String(body.teamId || "") || null,
        actorId: user.id,
        action: "directory.sync",
        detail: `invite ${diff.invite.length}, remove ${diff.remove.length}`,
      });
      return NextResponse.json({ ok: true, diff });
    }

    if (action === "create") {
      const paid = await readPaidTeamInvoice(user.id);
      if (!paid.ok) throw new Error(paid.message);
      const underCompany = body.enterprise === true || Boolean(body.enterpriseId);
      if (underCompany && !enterprise) throw new Error("Open a company first.");
      const requested = underCompany ? Number(body.seatCount || enterprise?.seatCount || paid.invoice.seats) : paid.invoice.seats;
      const cap = underCompany
        ? assertTeamCapWithinPool({ teamSeats: requested, pool: enterprise?.seatCount || paid.invoice.seats })
        : { ok: true as const, teamSeats: paid.invoice.seats };
      if (!cap.ok) throw new Error(cap.message);
      const team = await createCustomerTeam({
        userId: user.id,
        email,
        name: String(body.name || ""),
        seatCount: cap.teamSeats,
        enterpriseId: underCompany ? enterprise?.id : null,
        stripeSubscriptionId: underCompany ? enterprise?.stripeSubscriptionId : paid.invoice.subscriptionId,
      });
      await writeTeamAudit({
        enterpriseId: team.enterpriseId,
        teamId: team.id,
        actorId: user.id,
        action: "team.create",
        detail: team.name,
      });
      return NextResponse.json({ ok: true, team });
    }

    if (action === "seats") {
      const current = teamId
        ? (await listCustomerTeamsForUser({ userId: user.id, email })).find((item) => item.id === teamId)
        : await findCustomerTeamForUser({ userId: user.id, email });
      if (!current) throw new Error("Create a team first.");
      let seatCount = Number(body.seatCount);
      if (current.enterpriseId) {
        const pool = enterprise?.seatCount ?? current.seatCount;
        const cap = assertTeamCapWithinPool({ teamSeats: seatCount, pool });
        if (!cap.ok) throw new Error(cap.message);
        seatCount = cap.teamSeats;
      } else if (current.stripeSubscriptionId) {
        seatCount = await updatePaidTeamQuantity({
          subscriptionId: current.stripeSubscriptionId,
          seats: seatCount,
        });
      } else {
        throw new Error("The team invoice is not connected.");
      }
      const team = await setCustomerTeamSeats({ userId: user.id, email, seatCount, teamId: current.id, actorRole });
      await writeTeamAudit({
        enterpriseId: team.enterpriseId,
        teamId: team.id,
        actorId: user.id,
        action: "team.seats",
        detail: String(seatCount),
      });
      return NextResponse.json({ ok: true, team });
    }

    if (action === "invite") {
      const team = await inviteCustomerTeamMember({
        userId: user.id,
        email,
        inviteEmail: String(body.email || ""),
        teamId,
        actorRole,
      });
      const mailed = await sendTeamSeatInviteEmail({
        to: String(body.email || ""),
        teamName: team.name,
        inviterLabel: email,
      });
      await writeTeamAudit({
        enterpriseId: team.enterpriseId,
        teamId: team.id,
        actorId: user.id,
        action: "team.invite",
        detail: `${String(body.email || "")} email ${mailed.ok ? "sent" : mailed.reason}`,
      });
      return NextResponse.json({ ok: true, team, emailSent: mailed.ok });
    }

    if (action === "accept") {
      const team = await acceptCustomerTeamInvite({
        userId: user.id,
        email,
        identityIssuers: issuersOf(user),
      });
      await writeTeamAudit({
        enterpriseId: team.enterpriseId,
        teamId: team.id,
        actorId: user.id,
        action: "team.accept",
        detail: email,
      });
      return NextResponse.json({ ok: true, team });
    }

    if (action === "remove") {
      const team = await removeCustomerTeamMember({
        userId: user.id,
        email,
        memberEmail: String(body.email || ""),
        teamId,
        actorRole,
      });
      await writeTeamAudit({
        enterpriseId: team.enterpriseId,
        teamId: team.id,
        actorId: user.id,
        action: "team.remove",
        detail: String(body.email || ""),
      });
      return NextResponse.json({ ok: true, team });
    }

    if (action === "leave") {
      const team = await leaveCustomerTeam({ userId: user.id, email, teamId });
      return NextResponse.json({ ok: true, team });
    }

    if (action === "transfer") {
      const team = await transferCustomerTeam({
        userId: user.id,
        email,
        memberEmail: String(body.email || ""),
        teamId,
        actorRole,
      });
      await writeTeamAudit({
        enterpriseId: team.enterpriseId,
        teamId: team.id,
        actorId: user.id,
        action: "team.transfer",
        detail: String(body.email || ""),
      });
      return NextResponse.json({ ok: true, team });
    }

    if (action === "attach") {
      const team = await attachVaultToCustomerTeam({
        userId: user.id,
        email,
        projectId: String(body.projectId || ""),
      });
      return NextResponse.json({ ok: true, team });
    }
    if (action === "share") {
      const team = await shareVaultWithCustomerTeam({
        userId: user.id,
        email,
        projectId: String(body.projectId || ""),
      });
      return NextResponse.json({ ok: true, team });
    }
    return NextResponse.json({ error: "Unknown action." }, { status: 400 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Team action failed.";
    const status = /not ready|not configured/i.test(message) ? 503 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
