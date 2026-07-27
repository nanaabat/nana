/**
 * Send Lucas Wednesday 4:30 PT kickoff confirmation (booking already in DB).
 * Resolves ESI_RESEND_* via Vercel API using VERCEL_TOKEN.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));

const TO = "lucasavalmassy@gmail.com";
const NAME = "Lucas Almassy";
const BOOKING_ID = "f817c92f-8616-4811-8ed9-6113a52d2946";
const STARTS_ISO = "2026-07-29T23:30:00.000Z";
const ENDS_ISO = "2026-07-30T00:00:00.000Z";
const DURATION_MIN = 30;

const ZOOM = {
  topic: "ESI BETA PROGRAM",
  joinUrl: "https://mtholyoke.zoom.us/j/91483797497",
  meetingIdDisplay: "914 8379 7497",
};

function zonedLabel(iso, timeZone) {
  return new Date(iso).toLocaleString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone,
    timeZoneName: "short",
  });
}

function icsDate(iso) {
  return new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

function icsEscape(value) {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

async function decryptEnv(projectId, teamId, keyName, token) {
  const listUrl = `https://api.vercel.com/v9/projects/${projectId}/env?teamId=${teamId}`;
  const listRes = await fetch(listUrl, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!listRes.ok) {
    console.error("list env failed", listRes.status);
    return null;
  }
  const envs = (await listRes.json()).envs ?? [];
  const row = envs.find((e) => e.key === keyName);
  if (!row?.id) {
    console.error("env key missing", keyName);
    return null;
  }
  const urls = [
    `https://api.vercel.com/v1/projects/${projectId}/env/${row.id}?teamId=${teamId}`,
    `https://api.vercel.com/v9/projects/${projectId}/env/${row.id}?teamId=${teamId}&decrypt=true`,
    `https://api.vercel.com/v10/projects/${projectId}/env/${row.id}?teamId=${teamId}&decrypt=true`,
  ];
  for (const url of urls) {
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) continue;
    const j = await res.json();
    const value = j.value ?? j.decryptedValue ?? "";
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return null;
}

const token = process.env.VERCEL_TOKEN?.trim();
let meta = {};
try {
  meta = JSON.parse(
    readFileSync(join(__dirname, "..", "vercel-esi-main.project.json"), "utf8"),
  );
} catch {
  /* ignore */
}
const projectId =
  process.env.VERCEL_PROJECT_ID_ESI_MAIN?.trim() || meta.projectId;
const teamId = process.env.VERCEL_ORG_ID?.trim() || meta.orgId;

let apiKey =
  process.env.ESI_MAIN_ESI_RESEND_API_KEY?.trim() ||
  process.env.ESI_RESEND_API_KEY?.trim() ||
  "";
let from =
  process.env.ESI_MAIN_ESI_EMAIL_FROM?.trim() ||
  process.env.ESI_EMAIL_FROM?.trim() ||
  "";

if (token && projectId && teamId) {
  if (!apiKey) {
    apiKey = (await decryptEnv(projectId, teamId, "ESI_RESEND_API_KEY", token)) || "";
  }
  if (!from) {
    from =
      (await decryptEnv(projectId, teamId, "ESI_EMAIL_FROM", token)) ||
      "Esi <admin@tryesi.com>";
  }
}
if (!from) from = "Esi <admin@tryesi.com>";

if (!apiKey) {
  console.error("could not resolve ESI_RESEND_API_KEY");
  process.exit(1);
}

const whenPt = zonedLabel(STARTS_ISO, "America/Los_Angeles");
const whenEt = zonedLabel(STARTS_ISO, "America/New_York");
const firstName = "Lucas";

const ics = [
  "BEGIN:VCALENDAR",
  "VERSION:2.0",
  "PRODID:-//Esi//Beta Kickoff//EN",
  "CALSCALE:GREGORIAN",
  "METHOD:REQUEST",
  "BEGIN:VEVENT",
  `UID:${BOOKING_ID}@tryesi.com`,
  `DTSTAMP:${icsDate(new Date().toISOString())}`,
  `DTSTART:${icsDate(STARTS_ISO)}`,
  `DTEND:${icsDate(ENDS_ISO)}`,
  `SUMMARY:${icsEscape(ZOOM.topic)}`,
  `DESCRIPTION:${icsEscape(
    `Esi is inviting you to your scheduled Zoom kickoff.\\n\\nTopic: ${ZOOM.topic}\\nJoin: ${ZOOM.joinUrl}\\nMeeting ID: ${ZOOM.meetingIdDisplay}`,
  )}`,
  `LOCATION:${icsEscape(ZOOM.joinUrl)}`,
  `URL:${ZOOM.joinUrl}`,
  "ORGANIZER;CN=Esi:mailto:calendar@tryesi.com",
  `ATTENDEE;CN=${icsEscape(NAME)};RSVP=TRUE:mailto:${TO}`,
  "STATUS:CONFIRMED",
  "SEQUENCE:1",
  "END:VEVENT",
  "END:VCALENDAR",
].join("\r\n");

const subject = `Confirmed: Esi beta kickoff · ${whenPt}`;
const text = `Hi ${firstName},

Your Esi beta kickoff is confirmed.

When: ${whenPt} (${DURATION_MIN} minutes)
Also: ${whenEt}

Join Zoom: ${ZOOM.joinUrl}
Meeting ID: ${ZOOM.meetingIdDisplay}

A calendar invite (.ics) is attached. Open it to add this kickoff.

See you Wednesday,
Esi`;

const html = `<p>Hi ${firstName},</p>
<p>Your <strong>Esi beta kickoff</strong> is confirmed.</p>
<p><strong>When:</strong> ${whenPt} (${DURATION_MIN} min)<br/>
<span style="color:#666">(${whenEt})</span></p>
<p><a href="${ZOOM.joinUrl}" style="display:inline-block;padding:10px 16px;background:#111;color:#fff;text-decoration:none;border-radius:6px;">Join Zoom Meeting</a></p>
<p><strong>Meeting ID:</strong> ${ZOOM.meetingIdDisplay}</p>
<p style="color:#666;font-size:14px;">A calendar file is attached. Open it to add this kickoff.</p>
<p>See you Wednesday,<br/>Esi</p>`;

const res = await fetch("https://api.resend.com/emails", {
  method: "POST",
  headers: {
    Authorization: `Bearer ${apiKey}`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    from,
    to: [TO],
    subject,
    text,
    html,
    attachments: [
      {
        filename: "esi-beta-kickoff.ics",
        content: Buffer.from(ics, "utf8").toString("base64"),
      },
    ],
  }),
});

const body = await res.json().catch(() => ({}));
if (!res.ok) {
  console.error("resend failed", res.status, body);
  process.exit(1);
}

console.log(
  JSON.stringify(
    {
      ok: true,
      to: TO,
      when_pt: whenPt,
      resend_id: body.id ?? null,
      booking_id: BOOKING_ID,
    },
    null,
    2,
  ),
);

// Best-effort: mark zoom invite sent on the beta request.
try {
  const { createClient } = await import("@supabase/supabase-js");
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (url && key) {
    const sb = createClient(url, key, { auth: { persistSession: false } });
    await sb
      .from("beta_code_requests")
      .update({ zoom_invite_sent_at: new Date().toISOString() })
      .eq("email", TO);
    console.log("marked zoom_invite_sent_at");
  }
} catch (e) {
  console.log("skip db mark", e instanceof Error ? e.message : String(e));
}
