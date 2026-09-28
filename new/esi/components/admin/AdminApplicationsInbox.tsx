"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  BETA_REJECTION_REASONS,
  type BetaRejectionReasonId,
} from "@/lib/beta/future-pipeline";
import { cadLaneLabel, type CadApplicationLane } from "@/lib/beta/cad-application-lane";
import type { AdminApplicationEmail } from "@/lib/db/admin-applications";
import "@/app/admin-analytics.css";
import "@/app/admin-application.css";

type Props = {
  adminEmail: string;
};

type Filter =
  | "all"
  | "pending"
  | "beta_code"
  | "head_lead"
  | "sales"
  | "careers"
  | "doud_demo"
  | "rhino"
  | "illustrator"
  | "revit"
  | "other_tools";

type CareersCalendarSlot = {
  startsAt: string;
  endsAt: string;
  label: string;
  hostName?: string;
};

const CALENDAR_FOCUS_KEY = "esi.inhouseCalendar.focusBookingId";

function formatListTime(iso: string) {
  return new Date(iso).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function filterFromLaneParam(raw: string | null): Filter | null {
  if (!raw) return null;
  const lane = raw.trim().toLowerCase();
  if (lane === "rhino" || lane === "illustrator" || lane === "revit") return lane;
  if (lane === "other" || lane === "other_tools") return "other_tools";
  if (lane === "sales") return "sales";
  if (lane === "careers") return "careers";
  if (lane === "doud_demo" || lane === "doud-demo" || lane === "demo") return "doud_demo";
  return null;
}

export function AdminApplicationsInbox({ adminEmail }: Props) {
  const searchParams = useSearchParams();
  const laneFromUrl = filterFromLaneParam(searchParams.get("lane"));
  const [items, setItems] = useState<AdminApplicationEmail[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>(laneFromUrl ?? "pending");
  const [busy, setBusy] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState<BetaRejectionReasonId | "">("");
  const [rejectNotes, setRejectNotes] = useState("");
  const [headLeadDeclineOpen, setHeadLeadDeclineOpen] = useState(false);
  const [headLeadDeclineNote, setHeadLeadDeclineNote] = useState("");
  /** Dollars per managed tester / month: set before Send agreement. */
  const [headLeadPayDollars, setHeadLeadPayDollars] = useState("5");
  const [slotPickerOpen, setSlotPickerOpen] = useState(false);
  const [calendarSlots, setCalendarSlots] = useState<CareersCalendarSlot[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [slotDurationMinutes, setSlotDurationMinutes] = useState<number | null>(null);
  /** Starts that were chosen or reported taken: faded + non-clickable until refreshed away. */
  const [takenSlotStarts, setTakenSlotStarts] = useState<string[]>([]);
  const [choosingSlotStart, setChoosingSlotStart] = useState<string | null>(null);

  useEffect(() => {
    if (laneFromUrl) setFilter(laneFromUrl);
  }, [laneFromUrl]);

  useEffect(() => {
    setSlotPickerOpen(false);
    setCalendarSlots([]);
    setSlotDurationMinutes(null);
  }, [selectedKey]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/applications", { credentials: "include" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not load applications");
        return;
      }
      const next = (data.applications as AdminApplicationEmail[]) ?? [];
      setItems(next);
      setSelectedKey((prev) => {
        if (prev && next.some((i) => i.key === prev)) return prev;
        return next[0]?.key ?? null;
      });
    } catch {
      setError("Network error loading applications");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const base = items.filter((item) => {
      if (filter === "all") return true;
      if (filter === "beta_code") return item.kind === "beta_code";
      if (filter === "head_lead") return item.kind === "head_lead" || item.kind === "warm_join";
      if (filter === "sales") return item.kind === "sales";
      if (filter === "careers") return item.kind === "careers";
      if (filter === "doud_demo") return item.kind === "doud_demo";
      if (filter === "rhino") return item.cadLane === "rhino";
      if (filter === "illustrator") return item.cadLane === "illustrator";
      if (filter === "revit") return item.cadLane === "revit";
      if (filter === "other_tools") return item.kind === "beta_code" && item.cadLane === "other";
      return (
        item.status === "pending" ||
        item.status === "reviewing" ||
        item.status === "agreement_sent" ||
        item.status === "signed" ||
        item.status === "committed" ||
        item.status === "new" ||
        item.status === "slots_sent" ||
        item.status === "interview_booked" ||
        item.status === "interview_completed" ||
        item.status === "offer"
      );
    });

    if (filter !== "careers") return base;

    // Group careers by role: sort role title then createdAt.
    return [...base].sort((a, b) => {
      const roleCmp = (a.careersRoleTitle ?? "").localeCompare(b.careersRoleTitle ?? "");
      if (roleCmp !== 0) return roleCmp;
      return a.createdAt < b.createdAt ? 1 : -1;
    });
  }, [filter, items]);

  const selected = useMemo(
    () => filtered.find((i) => i.key === selectedKey) ?? filtered[0] ?? null,
    [filtered, selectedKey],
  );

  async function acceptSelected() {
    if (!selected?.betaRequestId) return;
    if (!confirm("Approve and email a beta invite code? They must have signed the agreement.")) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/beta-requests/${selected.betaRequestId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "accept" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not accept application");
        return;
      }
      alert(
        `Invite emailed: ${data.invite_code ?? ""}\n${data.checkout_url ?? ""}`,
      );
      await load();
    } catch {
      setError("Network error accepting application");
    } finally {
      setBusy(false);
    }
  }

  async function sendBetaAgreement() {
    if (!selected?.betaRequestId) return;
    const resend = selected.status === "agreement_sent";
    if (
      !confirm(
        resend
          ? `Resend Beta Program Agreement to ${selected.fromEmail}?`
          : `Email Beta Program Agreement to ${selected.fromEmail}? They must sign before you can send a code.`,
      )
    ) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/beta-requests/${selected.betaRequestId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: resend ? "resend_agreement" : "send_agreement",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not send agreement");
        return;
      }
      alert("Agreement emailed: wait until status is signed, then Approve & email beta code.");
      await load();
    } catch {
      setError("Network error sending agreement");
    } finally {
      setBusy(false);
    }
  }

  async function resendOnboarding() {
    if (!selected?.betaRequestId) return;
    if (!confirm(`Resend thank-you + Zoom emails to ${selected.fromEmail}?`)) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/beta-requests/${selected.betaRequestId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "resend_onboarding",
          name: selected.fromName,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not resend applicant emails");
        return;
      }
      const parts = [
        data.received_email_sent ? "thank-you sent" : "thank-you failed",
        data.zoom_invite_sent ? "Zoom invite sent" : "Zoom invite failed/skipped",
      ];
      alert(`Emails to ${data.to}: ${parts.join("; ")}`);
    } catch {
      setError("Network error resending emails");
    } finally {
      setBusy(false);
    }
  }

  async function resendInvite() {
    if (!selected?.betaRequestId) return;
    if (!confirm(`Resend beta invite code to ${selected.fromEmail}?`)) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/beta-requests/${selected.betaRequestId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "resend_invite" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not resend invite");
        return;
      }
      alert(`Invite resent: ${data.invite_code}\n${data.checkout_url ?? ""}`);
      await load();
    } catch {
      setError("Network error resending invite");
    } finally {
      setBusy(false);
    }
  }

  async function discontinueSelected() {
    if (!selected?.betaRequestId) return;
    if (
      !confirm(
        `Discontinue ${selected.fromEmail}? Issue Care prompt emails will stop. They stay accepted historically.`,
      )
    ) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/beta-requests/${selected.betaRequestId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "discontinue" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not discontinue");
        return;
      }
      await load();
    } catch {
      setError("Network error discontinuing");
    } finally {
      setBusy(false);
    }
  }

  async function continueSelected() {
    if (!selected?.betaRequestId) return;
    if (
      !confirm(
        `Continue ${selected.fromEmail} for another month of testing? Extends program_ends_at and renews their waived beta plan seat.`,
      )
    ) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/beta-requests/${selected.betaRequestId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "continue" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not continue");
        return;
      }
      await load();
    } catch {
      setError("Network error continuing");
    } finally {
      setBusy(false);
    }
  }

  async function grantOneMonthFreeSelected() {
    if (!selected?.betaRequestId) return;
    if (
      !confirm(
        `Grant ${selected.fromEmail} 1 month free (complimentary, no Stripe)?\n\n` +
          `If they are not accepted yet, this queues the override for when you Approve.\n` +
          `If already accepted, their invite becomes complimentary for 30 days.`,
      )
    ) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/beta-requests/${selected.betaRequestId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "grant_one_month_free" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message ?? data.error ?? "Could not grant 1 month free");
        return;
      }
      if (data.path === "queued") {
        alert(
          data.already
            ? "1 month free was already queued for this applicant."
            : "1 month free queued. It applies to their invite when you Approve & email beta code.",
        );
      } else if (data.path === "invite_ready") {
        alert(
          `Invite ${data.invite_code ?? ""} is complimentary for 30 days. They activate at checkout (no charge) after sign-in.`,
        );
      } else if (data.path === "direct_grant") {
        alert(
          `Granted. Active through ${
            data.current_period_end
              ? new Date(data.current_period_end).toLocaleDateString()
              : "30 days"
          }.`,
        );
      }
      await load();
    } catch {
      setError("Network error granting 1 month free");
    } finally {
      setBusy(false);
    }
  }

  async function sendIssueCarePrompt(action: "send_report_prompt" | "send_weekly_checkin") {
    if (!selected?.betaRequestId) return;
    const label =
      action === "send_report_prompt" ? "report prompt" : "weekly check-in";
    if (!confirm(`Send ${label} email to ${selected.fromEmail}?`)) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/beta-requests/${selected.betaRequestId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? `Could not send ${label}`);
        return;
      }
      alert(`${label} sent to ${selected.fromEmail}`);
    } catch {
      setError(`Network error sending ${label}`);
    } finally {
      setBusy(false);
    }
  }

  async function rejectSelected() {
    if (!selected?.betaRequestId || !rejectReason) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/beta-requests/${selected.betaRequestId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "reject",
          rejectionReason: rejectReason,
          notes: rejectNotes.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not reject application");
        return;
      }
      setRejectOpen(false);
      setRejectReason("");
      setRejectNotes("");
      await load();
    } catch {
      setError("Network error rejecting application");
    } finally {
      setBusy(false);
    }
  }

  async function headLeadAction(
    action:
      | "mark_reviewing"
      | "send_agreement"
      | "accept"
      | "decline"
      | "resend_onboarding"
      | "resend_agreement"
      | "resend_codes"
      | "revoke_unused_codes",
    extra?: { note?: string },
  ) {
    if (!selected?.headLeadApplicationId) return;
    const labels: Record<string, string> = {
      mark_reviewing: "Mark this Head Lead application as reviewing?",
      send_agreement: `Email payment agreement at $${Number(headLeadPayDollars) || "?"} / managed tester / mo to ${selected.fromEmail}? They must sign before provision.`,
      accept:
        "Provision this Head Lead? Requires signed contract. Creates roster (next HBL-0N), seeds invite pool, emails their personal checkout code. Leads send recruit codes one-at-a-time from /lead.",
      decline: `Decline and email ${selected.fromEmail}?`,
      resend_onboarding: `Resend thank-you + Zoom to ${selected.fromEmail}?`,
      resend_agreement: `Resend Head Lead agreement to ${selected.fromEmail}?`,
      resend_codes: `Email the FULL code list to ${selected.fromEmail}? Prefer /lead one-at-a-time sends.`,
      revoke_unused_codes:
        "Revoke all unused (unredeemed) codes in this lead’s cohort? Redeemed seats stay.",
    };
    if (action !== "decline" && labels[action] && !confirm(labels[action])) return;
    if (action === "decline" && !confirm(labels.decline)) return;

    const payDollars = Number(headLeadPayDollars);
    const needsPay =
      action === "send_agreement" ||
      (action === "resend_agreement" &&
        selected.status !== "accepted");
    if (needsPay && (!Number.isFinite(payDollars) || payDollars <= 0)) {
      setError("Enter a pay amount ($ per managed tester / month) before sending the agreement.");
      return;
    }

    setBusy(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/admin/head-lead-applications/${selected.headLeadApplicationId}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            action,
            note: extra?.note?.trim() || undefined,
            ...(needsPay || action === "accept"
              ? { pay_dollars_per_tester: payDollars }
              : {}),
          }),
        },
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? data.message ?? "Could not update Head Lead application");
        if (data.details?.cohort_id) {
          alert(
            `Provisioned ${data.details.cohort_id} (${data.details.codes_seeded ?? "?"} codes) but email failed. Use Resend: do not Accept again.`,
          );
        }
        return;
      }
      if (action === "send_agreement" || (action === "resend_agreement" && !data.cohort_id)) {
        alert(`Payment agreement emailed: wait until status is signed, then Accept · provision.`);
      }
      if (action === "accept") {
        alert(
          `Provisioned · cohort ${data.cohort_id}\n${data.codes_seeded ?? 0} codes in pool\nPersonal checkout code: ${data.personal_code ?? "(email to lead)"}\nWelcome email: ${data.agreement_sent ? "sent" : "failed: use Resend"}`,
        );
      }
      if (action === "resend_onboarding") {
        alert(`Thank-you resent to ${data.to}`);
      }
      if (action === "resend_agreement" && data.cohort_id) {
        alert(`Agreement resent · ${data.cohort_id}`);
      }
      if (action === "resend_codes") {
        alert(`Full code list emailed (${data.codes_count ?? 0}) · ${data.cohort_id ?? ""}`);
      }
      if (action === "revoke_unused_codes") {
        alert(`Revoked ${data.revoked ?? 0} unused codes · ${data.cohort_id ?? ""}`);
      }
      setHeadLeadDeclineOpen(false);
      setHeadLeadDeclineNote("");
      await load();
    } catch {
      setError("Network error updating Head Lead application");
    } finally {
      setBusy(false);
    }
  }

  async function salesAction(
    action: "send_slots" | "decline" | "close" | "priority",
    extra?: { priority?: string },
  ) {
    if (!selected?.salesInquiryId) return;
    if (action === "send_slots" && !confirm(`Send open times to ${selected.fromEmail}?`)) return;
    if (action === "decline" && !confirm("Decline this sales inquiry?")) return;
    if (action === "close" && !confirm("Close this sales inquiry?")) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/sales-inquiries/${selected.salesInquiryId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...extra }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? data.message ?? "Could not update sales inquiry");
        return;
      }
      if (action === "send_slots") {
        alert(`Slots emailed to ${data.to} (${data.slots_count ?? 0} open times)`);
      }
      await load();
    } catch {
      setError("Network error updating sales inquiry");
    } finally {
      setBusy(false);
    }
  }

  async function careersAction(
    action:
      | "send_interview_slots"
      | "book_interview"
      | "mark_completed"
      | "decide"
      | "hire"
      | "decline"
      | "issue_beta"
      | "resend_interview",
    extra?: { decision?: string; notes?: string; startsAt?: string },
  ) {
    if (!selected?.careersApplicationId) return;
    const labels: Record<string, string> = {
      send_interview_slots: `Email interview schedule link to ${selected.fromEmail}?`,
      mark_completed: "Mark the latest interview as completed?",
      hire: "Mark this candidate as hired? (Only after Move forward / offer.)",
      decline: "Decline this careers application?",
      issue_beta: "Issue a beta invite code and email checkout link?",
      resend_interview: "Resend the calendar invite?",
    };
    if (action !== "decide" && action !== "book_interview" && labels[action] && !confirm(labels[action])) {
      return;
    }
    if (action === "decide" && extra?.decision === "reject" && !confirm("Reject after interview?")) {
      return;
    }
    if (
      action === "decide" &&
      extra?.decision === "next_interview" &&
      !confirm("Open the next interview round and keep this candidate in pipeline?")
    ) {
      return;
    }
    if (
      action === "decide" &&
      (extra?.decision === "advance" || extra?.decision === "hire") &&
      !confirm("Move forward to offer stage?")
    ) {
      return;
    }

    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/careers-applications/${selected.careersApplicationId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ action, ...extra }),
      });
      const data = await res.json();
      if (!res.ok) {
        const msg = data.error ?? data.message ?? "Could not update careers application";
        setError(msg);
        if (action === "book_interview") {
          alert(`Could not book that time: ${msg}\nTry Refresh calendar slots and pick another open time.`);
          setChoosingSlotStart(null);
          const failedStart = extra?.startsAt;
          const taken =
            data.code === "slot_unavailable" || /unavailable|taken/i.test(msg);
          if (failedStart && !taken) {
            setTakenSlotStarts((prev) => prev.filter((s) => s !== failedStart));
          }
          void openCareersSlotPicker();
        }
        return;
      }
      if (action === "send_interview_slots") {
        alert(
          `Interview slots emailed to ${data.to} (round ${data.roundNumber}, ${data.durationMinutes} min, ${data.slots_count ?? 0} times)`,
        );
      }
      if (action === "book_interview") {
        const bookingId =
          typeof data.bookingId === "string" && data.bookingId ? data.bookingId : "";
        if (bookingId && typeof window !== "undefined") {
          try {
            sessionStorage.setItem(CALENDAR_FOCUS_KEY, bookingId);
          } catch {
            /* ignore */
          }
        }
        const calendarHref = bookingId
          ? `/admin/ops?section=calendar&focus=${encodeURIComponent(bookingId)}`
          : "/admin/ops?section=calendar";
        alert(
          `Interview booked for ${formatListTime(String(data.startsAt))} (${data.durationMinutes ?? slotDurationMinutes ?? "?"} min). Calendar invite sent.\n\nIt is on the in-house calendar (Careers). Open Admin → Calendar to view it.`,
        );
        setSlotPickerOpen(false);
        setCalendarSlots([]);
        setTakenSlotStarts([]);
        setChoosingSlotStart(null);
        if (typeof window !== "undefined" && confirm("Open in-house calendar now?")) {
          window.location.href = calendarHref;
          return;
        }
      }
      if (action === "hire") {
        const personHint = data.person_id
          ? "\n\nPeople record ready: open Admin → People to onboard."
          : "";
        alert(
          data.already
            ? `Already marked hired.${personHint}`
            : `Marked hired.${personHint}`,
        );
      }
      if (action === "issue_beta") {
        alert(
          `Beta invite${data.already ? " already" : ""}: ${data.invite_code ?? ""}\n${data.checkout_url ?? ""}`,
        );
      }
      await load();
      if (action === "decide" && extra?.decision === "next_interview") {
        const nextRound =
          typeof data.nextRoundNumber === "number"
            ? data.nextRoundNumber
            : Math.max(1, (selected.careersCurrentRound || 0) + 1);
        void openCareersSlotPicker(nextRound);
      }
    } catch {
      setError("Network error updating careers application");
    } finally {
      setBusy(false);
    }
  }

  async function openCareersSlotPicker(roundOverride?: number) {
    if (!selected?.careersApplicationId) return;
    const round = Math.max(1, roundOverride ?? (selected.careersCurrentRound || 1));
    setSlotPickerOpen(true);
    setSlotsLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/careers/interview-slots?round=${round}`, {
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? data.message ?? "Could not load calendar slots");
        setCalendarSlots([]);
        return;
      }
      setSlotDurationMinutes(
        typeof data.durationMinutes === "number" ? data.durationMinutes : null,
      );
      const next = (data.slots as CareersCalendarSlot[]) ?? [];
      setCalendarSlots(next);
      // Drop taken marks that are no longer in the list (already removed server-side).
      setTakenSlotStarts((prev) => prev.filter((s) => next.some((slot) => slot.startsAt === s)));
    } catch {
      setError("Network error loading calendar slots");
      setCalendarSlots([]);
    } finally {
      setSlotsLoading(false);
    }
  }

  // Keep the picker honest while open: used holds/bookings drop out of the list.
  useEffect(() => {
    if (!slotPickerOpen || !selected?.careersApplicationId) return;
    const round = Math.max(1, selected.careersCurrentRound || 1);
    const id = window.setInterval(() => {
      void (async () => {
        try {
          const res = await fetch(`/api/careers/interview-slots?round=${round}`, {
            credentials: "include",
          });
          const data = await res.json();
          if (!res.ok) return;
          const next = (data.slots as CareersCalendarSlot[]) ?? [];
          setCalendarSlots(next);
          if (typeof data.durationMinutes === "number") {
            setSlotDurationMinutes(data.durationMinutes);
          }
          setTakenSlotStarts((prev) =>
            prev.filter((s) => next.some((slot) => slot.startsAt === s)),
          );
        } catch {
          /* ignore poll errors */
        }
      })();
    }, 25_000);
    return () => window.clearInterval(id);
  }, [slotPickerOpen, selected?.careersApplicationId, selected?.careersCurrentRound]);

  async function bookCareersSlot(slot: CareersCalendarSlot) {
    if (takenSlotStarts.includes(slot.startsAt)) return;
    if (
      !confirm(
        `Book ${slot.label} ET${slotDurationMinutes ? ` (${slotDurationMinutes} min)` : ""} for ${selected?.fromName ?? "candidate"}? They will get a calendar invite.`,
      )
    ) {
      return;
    }
    setChoosingSlotStart(slot.startsAt);
    setTakenSlotStarts((prev) =>
      prev.includes(slot.startsAt) ? prev : [...prev, slot.startsAt],
    );
    await careersAction("book_interview", { startsAt: slot.startsAt });
    setChoosingSlotStart(null);
  }

  return (
    <div className="esi-admin">
      <div className="esi-admin-mail">
        <header className="esi-admin-mail__header">
          <div>
            <p className="esi-admin__eyebrow">Inbox · Applications</p>
            <h1 className="esi-admin__title">Applications</h1>
            <p className="esi-admin__lede">
              Beta code requests, Head Lead applications, Sales inquiries, Careers hiring, and Doud DEMO Interest.
              Beta: Send agreement → they sign → Approve & email beta code. Head Leads: screen →
              Send agreement → they sign → Accept · provision. Careers is grouped by role.
            </p>
          </div>
          <div className="esi-admin-mail__header-actions">
            <button type="button" className="esi-admin__refresh" onClick={() => void load()}>
              Refresh
            </button>
            <span className="esi-admin__whoami" title={adminEmail}>
              <span className="esi-admin__whoami-dot" aria-hidden />
              {adminEmail}
            </span>
          </div>
        </header>

        <div className="esi-admin-mail__filters" role="tablist" aria-label="Filter applications">
          {(
            [
              ["pending", "Unread / pending"],
              ["all", "All"],
              ["careers", "Careers"],
              ["sales", "Sales"],
              ["doud_demo", "Doud DEMO Interest"],
              ["rhino", "Rhino"],
              ["illustrator", "Illustrator"],
              ["revit", "Revit"],
              ["other_tools", "Other tools"],
              ["beta_code", "Beta codes"],
              ["head_lead", "Head Leads"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={filter === id}
              className={`esi-admin-mail__filter${filter === id ? " is-active" : ""}`}
              onClick={() => setFilter(id)}
            >
              {label}
            </button>
          ))}
        </div>

        {error ? (
          <p className="esi-admin__error" role="alert">
            {error}
          </p>
        ) : null}

        {loading ? (
          <p className="esi-admin__lede">Loading applications…</p>
        ) : (
          <div className="esi-admin-mail__layout">
            <ul className="esi-admin-mail__list" aria-label="Application emails">
              {!filtered.length ? (
                <li className="esi-admin-mail__empty">No applications in this view.</li>
              ) : (
                filtered.map((item) => (
                  <li key={item.key}>
                    <button
                      type="button"
                      className={`esi-admin-mail__row${
                        selected?.key === item.key ? " is-selected" : ""
                      }                      ${
                        item.status === "pending" ||
                        item.status === "reviewing" ||
                        item.status === "agreement_sent" ||
                        item.status === "signed" ||
                        item.status === "new" ||
                        item.status === "slots_sent" ||
                        item.status === "interview_booked" ||
                        item.status === "interview_completed" ||
                        item.status === "offer" ||
                        item.status === "confirmed"
                          ? " is-unread"
                          : ""
                      }`}
                      onClick={() => setSelectedKey(item.key)}
                    >
                      <span className="esi-admin-mail__from">{item.fromName}</span>
                      <span className="esi-admin-mail__subject">{item.subject}</span>
                      <span className="esi-admin-mail__preview">{item.preview}</span>
                      <span className="esi-admin-mail__time">{formatListTime(item.createdAt)}</span>
                    </button>
                  </li>
                ))
              )}
            </ul>

            <article className="esi-admin-mail__reader" aria-live="polite">
              {!selected ? (
                <p className="esi-admin__lede">Select an application to read it.</p>
              ) : (
                <>
                  <header className="esi-admin-mail__reader-head">
                    <h2 className="esi-admin-mail__reader-subject">{selected.subject}</h2>
                    <p className="esi-admin-mail__reader-meta">
                      From{" "}
                      <a href={`mailto:${selected.fromEmail}`}>{selected.fromEmail}</a>
                      {" · "}
                      {formatListTime(selected.createdAt)}
                      {" · "}
                      <span className="esi-admin-mail__status">{selected.status}</span>
                      {selected.oneMonthFreeOverride ? (
                        <>
                          {" · "}
                          <span className="esi-admin-mail__status">1 month free</span>
                        </>
                      ) : null}
                      {selected.kind === "doud_demo" ? (
                        <>
                          {" · "}
                          <span className="esi-admin-mail__status">Doud DEMO Interest</span>
                        </>
                      ) : null}
                      {selected.cadLane ? (
                        <>
                          {" · "}
                          <span className="esi-admin-mail__status">
                            {cadLaneLabel(selected.cadLane as CadApplicationLane)}
                          </span>
                        </>
                      ) : null}
                    </p>
                  </header>
                  <div
                    className="esi-admin-mail__body"
                    dangerouslySetInnerHTML={{ __html: selected.bodyHtml }}
                  />
                  {selected.kind === "beta_code" ? (
                    <div className="esi-admin-mail__actions">
                      {selected.betaRequestId ? (
                        <button
                          type="button"
                          className="esi-admin__refresh"
                          disabled={busy}
                          onClick={() => void resendOnboarding()}
                        >
                          {busy ? "Sending…" : "Resend thank-you + Zoom"}
                        </button>
                      ) : null}
                      {selected.status === "accepted" && selected.betaRequestId ? (
                        <button
                          type="button"
                          className="esi-admin__refresh"
                          disabled={busy}
                          onClick={() => void resendInvite()}
                        >
                          {busy ? "Sending…" : "Resend invite code"}
                        </button>
                      ) : null}
                      {selected.status === "accepted" &&
                      selected.betaRequestId &&
                      !selected.discontinuedAt ? (
                        <>
                          <button
                            type="button"
                            className="esi-admin__refresh"
                            disabled={busy}
                            onClick={() => void sendIssueCarePrompt("send_report_prompt")}
                          >
                            Send report prompt
                          </button>
                          <button
                            type="button"
                            className="esi-admin__refresh"
                            disabled={busy}
                            onClick={() => void sendIssueCarePrompt("send_weekly_checkin")}
                          >
                            Send weekly check-in
                          </button>
                        </>
                      ) : null}
                      {selected.status === "accepted" &&
                      selected.betaRequestId &&
                      !selected.discontinuedAt ? (
                        <button
                          type="button"
                          className="esi-admin__refresh"
                          disabled={busy}
                          onClick={() => void discontinueSelected()}
                        >
                          Discontinue testing
                        </button>
                      ) : null}
                      {selected.status === "accepted" && selected.betaRequestId ? (
                        <button
                          type="button"
                          className="esi-admin__refresh"
                          disabled={busy}
                          onClick={() => void continueSelected()}
                        >
                          Continue +1 month
                        </button>
                      ) : null}
                      {selected.betaRequestId &&
                      selected.status !== "rejected" ? (
                        <button
                          type="button"
                          className="esi-admin__refresh"
                          disabled={busy}
                          onClick={() => void grantOneMonthFreeSelected()}
                        >
                          {busy
                            ? "Saving…"
                            : selected.oneMonthFreeOverride
                              ? "1 month free · set"
                              : "Grant 1 month free"}
                        </button>
                      ) : null}
                      {selected.status === "accepted" && selected.betaRequestId ? (
                        <a
                          className="esi-admin__refresh"
                          href={`/admin/issues`}
                        >
                          Issue Care reports →
                        </a>
                      ) : null}
                      {(selected.status === "pending" ||
                        selected.status === "agreement_sent") &&
                      selected.betaRequestId ? (
                        <button
                          type="button"
                          className="esi-careers-hero-grid__cta"
                          disabled={busy}
                          onClick={() => void sendBetaAgreement()}
                        >
                          {busy
                            ? "Sending…"
                            : selected.status === "agreement_sent"
                              ? "Resend Beta Program Agreement"
                              : "Send Beta Program Agreement"}
                        </button>
                      ) : null}
                      {selected.status === "signed" && selected.betaRequestId ? (
                        <button
                          type="button"
                          className="esi-careers-hero-grid__cta"
                          disabled={busy}
                          onClick={() => void acceptSelected()}
                        >
                          {busy ? "Sending…" : "Approve & email beta code"}
                        </button>
                      ) : null}
                      {(selected.status === "pending" ||
                        selected.status === "agreement_sent" ||
                        selected.status === "signed") &&
                      selected.betaRequestId ? (
                        <button
                          type="button"
                          className="esi-admin__refresh"
                          disabled={busy}
                          onClick={() => setRejectOpen((v) => !v)}
                        >
                          Decline
                        </button>
                      ) : null}
                    </div>
                  ) : null}
                  {selected.kind === "head_lead" && selected.headLeadApplicationId ? (
                    <div className="esi-admin-mail__actions">
                      {(selected.status === "pending" ||
                        selected.status === "reviewing" ||
                        selected.status === "agreement_sent" ||
                        selected.status === "signed") && (
                        <label className="esi-careers-field" style={{ minWidth: "12rem" }}>
                          <span className="esi-careers-field__label">
                            Pay $ / managed tester / mo
                          </span>
                          <input
                            className="esi-careers-field__input"
                            type="number"
                            min={0.01}
                            step={0.01}
                            value={headLeadPayDollars}
                            onChange={(e) => setHeadLeadPayDollars(e.target.value)}
                            placeholder="e.g. 5 → $50 for 10"
                          />
                        </label>
                      )}
                      <button
                        type="button"
                        className="esi-admin__refresh"
                        disabled={busy}
                        onClick={() => void headLeadAction("resend_onboarding")}
                      >
                        {busy ? "Sending…" : "Resend thank-you + Zoom"}
                      </button>
                      {selected.status === "pending" ? (
                        <button
                          type="button"
                          className="esi-admin__refresh"
                          disabled={busy}
                          onClick={() => void headLeadAction("mark_reviewing")}
                        >
                          Mark reviewing
                        </button>
                      ) : null}
                      {(selected.status === "pending" ||
                        selected.status === "reviewing" ||
                        selected.status === "agreement_sent") && (
                        <button
                          type="button"
                          className="esi-careers-hero-grid__cta"
                          disabled={busy}
                          onClick={() =>
                            void headLeadAction(
                              selected.status === "agreement_sent"
                                ? "resend_agreement"
                                : "send_agreement",
                            )
                          }
                        >
                          {busy
                            ? "Sending…"
                            : selected.status === "agreement_sent"
                              ? "Resend payment agreement"
                              : "Send payment agreement"}
                        </button>
                      )}
                      {selected.status === "signed" ? (
                        <button
                          type="button"
                          className="esi-careers-hero-grid__cta"
                          disabled={busy}
                          onClick={() => void headLeadAction("accept")}
                        >
                          {busy ? "Provisioning…" : "Accept · provision"}
                        </button>
                      ) : null}
                      {(selected.status === "pending" ||
                        selected.status === "reviewing" ||
                        selected.status === "agreement_sent" ||
                        selected.status === "signed") && (
                        <button
                          type="button"
                          className="esi-admin__refresh"
                          disabled={busy}
                          onClick={() => setHeadLeadDeclineOpen((v) => !v)}
                        >
                          Decline
                        </button>
                      )}
                      {selected.status === "accepted" ? (
                        <>
                          <button
                            type="button"
                            className="esi-admin__refresh"
                            disabled={busy}
                            onClick={() => void headLeadAction("resend_agreement")}
                          >
                            Resend agreement
                          </button>
                          <button
                            type="button"
                            className="esi-admin__refresh"
                            disabled={busy}
                            onClick={() => void headLeadAction("resend_codes")}
                          >
                            Email full code list (rare)
                          </button>
                          <button
                            type="button"
                            className="esi-admin__refresh"
                            disabled={busy}
                            onClick={() => void headLeadAction("revoke_unused_codes")}
                          >
                            Revoke unused codes
                          </button>
                        </>
                      ) : null}
                    </div>
                  ) : null}
                  {selected.kind === "sales" && selected.salesInquiryId ? (
                    <div className="esi-admin-mail__actions">
                      {selected.status !== "booked" &&
                      selected.status !== "declined" &&
                      selected.status !== "closed" ? (
                        <button
                          type="button"
                          className="esi-careers-hero-grid__cta"
                          disabled={busy}
                          onClick={() => void salesAction("send_slots")}
                        >
                          {busy ? "Sending…" : "Send / refresh slots"}
                        </button>
                      ) : null}
                      <button
                        type="button"
                        className="esi-admin__refresh"
                        disabled={busy}
                        onClick={() =>
                          void salesAction("priority", {
                            priority: selected.salesPriority === "high" ? "normal" : "high",
                          })
                        }
                      >
                        {selected.salesPriority === "high"
                          ? "Clear high priority"
                          : "Mark high priority"}
                      </button>
                      {selected.status !== "declined" && selected.status !== "closed" ? (
                        <>
                          <button
                            type="button"
                            className="esi-admin__refresh"
                            disabled={busy}
                            onClick={() => void salesAction("decline")}
                          >
                            Decline
                          </button>
                          <button
                            type="button"
                            className="esi-admin__refresh"
                            disabled={busy}
                            onClick={() => void salesAction("close")}
                          >
                            Close
                          </button>
                        </>
                      ) : null}
                    </div>
                  ) : null}
                  {selected.kind === "careers" && selected.careersApplicationId ? (
                    <div className="esi-admin-mail__actions">
                      {selected.status !== "declined" &&
                      selected.status !== "hired" &&
                      selected.status !== "interview_booked" &&
                      selected.careersPipelineStage !== "rejected" &&
                      selected.careersPipelineStage !== "hired" &&
                      selected.careersPipelineStage !== "offer" ? (
                        <>
                          <button
                            type="button"
                            className="esi-careers-hero-grid__cta"
                            disabled={busy}
                            onClick={() => void openCareersSlotPicker()}
                          >
                            {slotPickerOpen ? "Refresh calendar slots" : "Book from calendar"}
                          </button>
                          <button
                            type="button"
                            className="esi-admin__refresh"
                            disabled={busy}
                            onClick={() => void careersAction("send_interview_slots")}
                          >
                            {busy ? "Sending…" : "Email candidate self-book link"}
                          </button>
                        </>
                      ) : null}
                      {selected.status === "interview_booked" ? (
                        <>
                          <button
                            type="button"
                            className="esi-admin__refresh"
                            disabled={busy}
                            onClick={() => void careersAction("mark_completed")}
                          >
                            Mark interview completed
                          </button>
                          <button
                            type="button"
                            className="esi-admin__refresh"
                            disabled={busy}
                            onClick={() => void careersAction("resend_interview")}
                          >
                            Resend calendar invite
                          </button>
                        </>
                      ) : null}
                      {(selected.careersNeedsDecision ||
                        selected.status === "interview_completed" ||
                        selected.status === "interview_booked") &&
                      selected.status !== "declined" &&
                      selected.status !== "hired" &&
                      selected.careersPipelineStage !== "offer" ? (
                        <>
                          <button
                            type="button"
                            className="esi-admin__refresh"
                            disabled={busy}
                            onClick={() =>
                              void careersAction("decide", { decision: "next_interview" })
                            }
                          >
                            Next interview
                          </button>
                          <button
                            type="button"
                            className="esi-careers-hero-grid__cta"
                            disabled={busy}
                            onClick={() =>
                              void careersAction("decide", { decision: "advance" })
                            }
                          >
                            Move forward
                          </button>
                          <button
                            type="button"
                            className="esi-admin__refresh"
                            disabled={busy}
                            onClick={() =>
                              void careersAction("decide", { decision: "reject" })
                            }
                          >
                            Reject
                          </button>
                        </>
                      ) : null}
                      {selected.careersCanHire ? (
                        <button
                          type="button"
                          className="esi-careers-hero-grid__cta"
                          disabled={busy}
                          onClick={() => void careersAction("hire")}
                        >
                          Mark hired
                        </button>
                      ) : null}
                      {selected.careersCanIssueBeta ? (
                        <button
                          type="button"
                          className="esi-careers-hero-grid__cta"
                          disabled={busy}
                          onClick={() => void careersAction("issue_beta")}
                        >
                          Issue beta invite code
                        </button>
                      ) : null}
                      {selected.status !== "declined" &&
                      selected.status !== "hired" &&
                      selected.careersPipelineStage !== "rejected" ? (
                        <button
                          type="button"
                          className="esi-admin__refresh"
                          disabled={busy}
                          onClick={() => void careersAction("decline")}
                        >
                          Decline
                        </button>
                      ) : null}
                    </div>
                  ) : null}
                  {selected.kind === "careers" &&
                  selected.careersApplicationId &&
                  slotPickerOpen ? (
                    <div className="esi-admin-mail__slot-picker" aria-live="polite">
                      <div className="esi-admin-mail__slot-picker-head">
                        <p className="esi-admin-mail__slot-picker-title">
                          In-house calendar
                          {slotDurationMinutes ? ` · ${slotDurationMinutes} min` : ""}
                          {selected.careersCurrentRound
                            ? ` · round ${Math.max(1, selected.careersCurrentRound)}`
                            : " · round 1"}
                        </p>
                        <button
                          type="button"
                          className="esi-admin__refresh"
                          disabled={busy || slotsLoading}
                          onClick={() => {
                            setSlotPickerOpen(false);
                            setCalendarSlots([]);
                            setTakenSlotStarts([]);
                            setChoosingSlotStart(null);
                          }}
                        >
                          Close
                        </button>
                      </div>
                      <p className="esi-admin__lede">
                        Pick an open host time. Booking creates the interview and emails the
                        candidate a calendar invite with Zoom.
                      </p>
                      {slotsLoading ? <p className="esi-admin__lede">Loading open times…</p> : null}
                      {!slotsLoading && !calendarSlots.length ? (
                        <p className="esi-admin__lede">
                          No open slots in the next two weeks. Free host time on the shared
                          calendar, then refresh.
                        </p>
                      ) : null}
                      <ul className="esi-admin-mail__slot-list">
                        {calendarSlots.map((slot) => {
                          const taken = takenSlotStarts.includes(slot.startsAt);
                          const choosing = choosingSlotStart === slot.startsAt;
                          return (
                            <li key={slot.startsAt}>
                              <button
                                type="button"
                                className={`esi-admin-mail__slot-btn${taken ? " is-taken" : ""}${choosing ? " is-choosing" : ""}`}
                                disabled={busy || taken}
                                onClick={() => void bookCareersSlot(slot)}
                              >
                                <span>{slot.label} ET</span>
                                {taken ? (
                                  <span className="esi-admin-mail__slot-host">
                                    {choosing ? "Booking…" : "Taken"}
                                  </span>
                                ) : slot.hostName ? (
                                  <span className="esi-admin-mail__slot-host">{slot.hostName}</span>
                                ) : null}
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  ) : null}
                  {rejectOpen && selected.kind === "beta_code" && selected.betaRequestId ? (
                    <div className="esi-admin-mail__reject">
                      <label className="esi-careers-field">
                        <span className="esi-careers-field__label">Reason</span>
                        <select
                          className="esi-careers-field__input"
                          value={rejectReason}
                          onChange={(e) =>
                            setRejectReason(e.target.value as BetaRejectionReasonId | "")
                          }
                        >
                          <option value="">Pick a reason</option>
                          {BETA_REJECTION_REASONS.map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="esi-careers-field">
                        <span className="esi-careers-field__label">Notes (optional)</span>
                        <textarea
                          className="esi-careers-field__input esi-careers-field__textarea"
                          rows={3}
                          value={rejectNotes}
                          onChange={(e) => setRejectNotes(e.target.value)}
                        />
                      </label>
                      <button
                        type="button"
                        className="esi-careers-submit"
                        disabled={busy || !rejectReason}
                        onClick={() => void rejectSelected()}
                      >
                        Send decline email
                      </button>
                    </div>
                  ) : null}
                  {headLeadDeclineOpen &&
                  selected.kind === "head_lead" &&
                  selected.headLeadApplicationId ? (
                    <div className="esi-admin-mail__reject">
                      <label className="esi-careers-field">
                        <span className="esi-careers-field__label">Note (optional, included in email)</span>
                        <textarea
                          className="esi-careers-field__input esi-careers-field__textarea"
                          rows={3}
                          value={headLeadDeclineNote}
                          onChange={(e) => setHeadLeadDeclineNote(e.target.value)}
                        />
                      </label>
                      <button
                        type="button"
                        className="esi-careers-submit"
                        disabled={busy}
                        onClick={() =>
                          void headLeadAction("decline", { note: headLeadDeclineNote })
                        }
                      >
                        Send decline email
                      </button>
                    </div>
                  ) : null}
                </>
              )}
            </article>
          </div>
        )}
      </div>
    </div>
  );
}
