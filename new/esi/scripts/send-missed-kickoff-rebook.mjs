/**
 * One-off: email missed-kickoff rebook with curated this-week slots.
 * Independent send per recipient; CCs first ESI_ADMIN_EMAILS address.
 * Records warm outreach so cron keeps reminding until they book.
 *
 * Usage:
 *   node --env-file=.env.local scripts/send-missed-kickoff-rebook.mjs
 *   node --env-file=.env.local scripts/send-missed-kickoff-rebook.mjs --dry-run
 */

const DRY_RUN = process.argv.includes("--dry-run");
const SITE = "https://tryesi.com";
const BOOK_URL = `${SITE}/beta`;
const SLOTS_URL = `${SITE}/api/beta/intro-slots?startOffsetDays=0&horizonDays=7`;
const TZ = "America/New_York";

/**
 * Curated ET hours for week of 2026-07-20 (Mon–Sun).
 * Monday removed (past). Tuesday kept only if still open at send time.
 * @typedef {{ email: string; name: string; schedule: Record<string, number[]> }} Recipient
 */

/** @type {Recipient[]} */
const RECIPIENTS = [
  {
    email: "hundeafomia@gmail.com",
    name: "Afomia",
    schedule: {
      "2026-07-21": [13, 19], // Tue 1pm, 7pm
      "2026-07-22": [20], // Wed 8pm
      "2026-07-23": [14, 16], // Thu 2pm, 4pm
      "2026-07-24": [12, 19], // Fri 12pm, 7pm
      "2026-07-25": [10, 12, 17], // Sat 10am, 12pm, 5pm
      "2026-07-26": [18], // Sun 6pm
    },
  },
  {
    email: "james_musasizi@gsd.harvard.edu",
    name: "James Musasizi",
    schedule: {
      "2026-07-21": [18], // Tue 6pm only (11am past / unavailable)
      "2026-07-22": [14, 19], // Wed 2pm, 7pm
      "2026-07-23": [12, 20], // Thu 12pm, 8pm
      "2026-07-24": [15, 18], // Fri 3pm, 6pm
      "2026-07-25": [11, 14, 18], // Sat 11am, 2pm, 6pm
      "2026-07-26": [13, 19], // Sun 1pm, 7pm
    },
  },
];

const apiKey = process.env.ESI_RESEND_API_KEY?.trim();
const from = process.env.ESI_EMAIL_FROM?.trim();
const adminRaw = process.env.ESI_ADMIN_EMAILS?.trim() || "";
const supabaseUrl =
  process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ||
  process.env.ESI_SUPABASE_URL?.trim() ||
  "";
const supabaseKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
  process.env.ESI_SUPABASE_SERVICE_ROLE_KEY?.trim() ||
  "";

if (!DRY_RUN && (!apiKey || !from)) {
  console.error("Missing ESI_RESEND_API_KEY or ESI_EMAIL_FROM");
  process.exit(1);
}

const admins = adminRaw
  .split(",")
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

function etParts(iso) {
  const d = new Date(iso);
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: TZ,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const parts = Object.fromEntries(
    fmt.formatToParts(d).filter((p) => p.type !== "literal").map((p) => [p.type, p.value]),
  );
  return {
    weekday: parts.weekday,
    hour: Number.parseInt(parts.hour, 10),
    minute: Number.parseInt(parts.minute, 10),
    year: parts.year,
    month: parts.month,
    day: parts.day,
  };
}

function formatSlotLabel(iso) {
  return new Date(iso).toLocaleString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: TZ,
  });
}

/** Match curated ET date+hour against open intro slots; skip if already past / taken. */
function pickScheduledSlots(openSlots, schedule) {
  const byKey = new Map();
  for (const s of openSlots) {
    const p = etParts(s.startsAt);
    const hour = p.hour === 24 ? 0 : p.hour;
    const key = `${p.year}-${p.month}-${p.day}|${hour}`;
    if (!byKey.has(key)) byKey.set(key, s);
  }

  const minStart = Date.now() + 30 * 60 * 1000; // drop anything starting in <30m
  const picked = [];
  const missing = [];
  for (const day of Object.keys(schedule).sort()) {
    for (const hour of schedule[day]) {
      const key = `${day}|${hour}`;
      const slot = byKey.get(key);
      if (!slot) {
        missing.push(key);
        continue;
      }
      if (new Date(slot.startsAt).getTime() < minStart) {
        missing.push(`${key} (past)`);
        continue;
      }
      picked.push(slot);
    }
  }
  return { picked, missing };
}

function greetName(name, email) {
  const first =
    name?.split(/\s+/).filter(Boolean)[0] ||
    email.split("@")[0]?.split(/[._+-]+/)[0] ||
    "there";
  return first.charAt(0).toUpperCase() + first.slice(1);
}

function groupSlotsByDay(slots) {
  const groups = new Map();
  for (const s of slots) {
    const p = etParts(s.startsAt);
    const key = `${p.year}-${p.month}-${p.day}`;
    const dayLabel = new Date(s.startsAt).toLocaleDateString("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
      timeZone: TZ,
    });
    if (!groups.has(key)) groups.set(key, { dayLabel, slots: [] });
    groups.get(key).slots.push(s);
  }
  return [...groups.values()];
}

function buildEmail({ name, email, slots }) {
  const greet = greetName(name, email);
  const grouped = groupSlotsByDay(slots);
  const slotsText = grouped.length
    ? grouped
        .map((g) => {
          const times = g.slots
            .map((s) =>
              new Date(s.startsAt).toLocaleTimeString("en-US", {
                hour: "numeric",
                minute: "2-digit",
                timeZone: TZ,
              }),
            )
            .join(" or ");
          return `- ${g.dayLabel}: ${times} ET`;
        })
        .join("\n")
    : "- Reply to this email and we will find a time that works";
  const slotsHtml = grouped.length
    ? `<ul style="margin:0 0 16px;padding-left:20px;">${grouped
        .map((g) => {
          const times = g.slots
            .map((s) =>
              new Date(s.startsAt).toLocaleTimeString("en-US", {
                hour: "numeric",
                minute: "2-digit",
                timeZone: TZ,
              }),
            )
            .join(" or ");
          return `<li style="margin:0 0 6px;"><strong>${g.dayLabel}:</strong> ${times} ET</li>`;
        })
        .join("")}</ul>`
    : `<p style="margin:0 0 16px;">Reply to this email and we will find a time that works.</p>`;

  const subject = "We missed you · pick a new Esi kickoff time";
  const text = `Hi ${greet},

We missed you at kickoff last week and would still love to get you set up with Esi.

A few times still open this week if one of these works:
${slotsText}

We're keeping the calendar light this week, so grabbing one of these soon helps us lock you in.

Book here:
${BOOK_URL}

Reply anytime if none of these fit.

Esi

-
Follow @esi.ii.i · Subscribe to Time travel through thoughts · YouTube @tryesi
https://www.instagram.com/esi.ii.i/
https://tryesi.com/time-travel
https://www.youtube.com/@tryesi
`;

  const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8" /><title>${subject}</title></head>
<body style="margin:0;padding:0;background:#0c0c0c;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#0c0c0c;">
    <tr><td align="center" style="padding:40px 20px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto;">
        <tr><td style="padding:0 0 20px;border-bottom:2px solid #ff5722;">
          <p style="margin:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;font-size:11px;letter-spacing:0.14em;text-transform:uppercase;color:#9a9a9a;">Esi · Kickoff</p>
        </td></tr>
        <tr><td style="padding:28px 0 0;font-family:Georgia,'Times New Roman',serif;color:#f2f2f2;line-height:1.65;">
          <h1 style="margin:0 0 20px;font-size:28px;font-weight:500;line-height:1.25;color:#ffffff;">We missed you last week</h1>
          <p style="margin:0 0 16px;font-size:16px;">Hi ${greet},</p>
          <p style="margin:0 0 16px;font-size:16px;">We missed you at kickoff last week and would still love to get you set up with Esi.</p>
          <p style="margin:0 0 8px;font-size:16px;"><strong>A few times still open this week</strong> if one of these works:</p>
          ${slotsHtml}
          <p style="margin:0 0 16px;font-size:14px;color:#9a9a9a;">We're keeping the calendar light this week, so grabbing one of these soon helps us lock you in.</p>
          <p style="margin:0 0 16px;"><a href="${BOOK_URL}" style="display:inline-block;background:#2a2a2a;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:999px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;font-size:14px;">Book a kickoff →</a></p>
          <p style="margin:0;font-size:14px;color:#9a9a9a;">Reply anytime if none of these fit.</p>
          <p style="margin:28px 0 0;font-size:16px;color:#ffffff;">Esi</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;

  return { subject, text, html };
}

async function fetchOpenSlots() {
  const res = await fetch(SLOTS_URL);
  if (!res.ok) {
    throw new Error(`intro-slots ${res.status}: ${(await res.text()).slice(0, 200)}`);
  }
  const body = await res.json();
  const slots = body?.slots ?? body?.data?.slots ?? [];
  if (!Array.isArray(slots) || !slots.length) {
    throw new Error("No open intro slots returned from tryesi.com");
  }
  return slots.map((s) => ({
    startsAt: s.startsAt || s.starts_at,
    endsAt: s.endsAt || s.ends_at,
  }));
}

async function sendOne({ email, name, slots }) {
  const cc = admins[0] && admins[0] !== email.toLowerCase() ? [admins[0]] : [];
  const { subject, text, html } = buildEmail({ name, email, slots });

  if (DRY_RUN) {
    console.log("[dry-run] would send", {
      to: email,
      cc: cc[0] || null,
      subject,
      slots: slots.map((s) => formatSlotLabel(s.startsAt)),
    });
    return { ok: true, id: "dry-run" };
  }

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [email],
      ...(cc.length ? { cc } : {}),
      subject,
      html,
      text,
      reply_to: "admin@tryesi.com",
    }),
  });

  const body = await res.text();
  if (!res.ok) {
    console.error("Resend failed", email, res.status, body.slice(0, 500));
    return { ok: false, detail: body.slice(0, 300) };
  }
  const parsed = JSON.parse(body);
  console.log("Sent missed-kickoff rebook", {
    to: email,
    cc: cc[0] || null,
    slots: slots.map((s) => formatSlotLabel(s.startsAt)),
    resendId: parsed.id,
  });
  return { ok: true, id: parsed.id };
}

async function recordOutreach(email, name, resendId) {
  if (!supabaseUrl || !supabaseKey || DRY_RUN) {
    if (!DRY_RUN) console.warn("Skip outreach record (no Supabase service role)");
    return;
  }
  const reminderDue = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString();
  const headers = {
    apikey: supabaseKey,
    Authorization: `Bearer ${supabaseKey}`,
    "Content-Type": "application/json",
    Prefer: "return=minimal",
  };

  await fetch(
    `${supabaseUrl}/rest/v1/beta_warm_outreach?email=eq.${encodeURIComponent(email)}&joined_at=is.null`,
    { method: "DELETE", headers },
  );

  const insert = await fetch(`${supabaseUrl}/rest/v1/beta_warm_outreach`, {
    method: "POST",
    headers: { ...headers, Prefer: "return=representation" },
    body: JSON.stringify({
      email,
      name,
      join_url: BOOK_URL,
      invite_sent_at: new Date().toISOString(),
      invite_resend_id: resendId ?? null,
      reminder_due_at: reminderDue,
      reminder_count: 0,
    }),
  });
  if (!insert.ok) {
    const retry = await fetch(`${supabaseUrl}/rest/v1/beta_warm_outreach`, {
      method: "POST",
      headers: { ...headers, Prefer: "return=representation" },
      body: JSON.stringify({
        email,
        name,
        join_url: BOOK_URL,
        invite_sent_at: new Date().toISOString(),
        invite_resend_id: resendId ?? null,
        reminder_due_at: reminderDue,
      }),
    });
    if (!retry.ok) {
      console.warn("outreach record failed", email, (await retry.text()).slice(0, 200));
      return;
    }
  }
  console.log("Recorded chase outreach", { email, reminderDue });
}

const allSlots = await fetchOpenSlots();
console.log(`Loaded ${allSlots.length} open slots this week`);

let failed = 0;
for (const r of RECIPIENTS) {
  const { picked, missing } = pickScheduledSlots(allSlots, r.schedule);
  if (missing.length) {
    console.warn(`Skipped for ${r.name}:`, missing);
  }
  if (!picked.length) {
    console.error(`No open curated slots for ${r.email}`);
    failed += 1;
    continue;
  }
  const sent = await sendOne({ email: r.email, name: r.name, slots: picked });
  if (!sent.ok) {
    failed += 1;
    continue;
  }
  await recordOutreach(r.email, r.name, sent.id);
}

if (failed) {
  console.error(`Done with ${failed} failure(s)`);
  process.exit(1);
}
console.log("Done");
