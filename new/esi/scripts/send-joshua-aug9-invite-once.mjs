/**
 * One-off: email Joshua Lwaniko Aug 9 meeting invite (Zoom + ICS) from Esi.
 * Calendar booking already created: 449823fa-7514-4729-86de-b3cafe10db30
 *
 * Usage (CI with Vercel/Resend secrets):
 *   node scripts/send-joshua-aug9-invite-once.mjs
 */
import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");

function loadEnvFile(filePath) {
  if (!existsSync(filePath)) return false;
  const text = readFileSync(filePath, "utf8");
  let loaded = 0;
  for (const line of text.split(/\r?\n/)) {
    if (!line || line.startsWith("#") || !line.includes("=")) continue;
    const i = line.indexOf("=");
    const key = line.slice(0, i).trim();
    let v = line.slice(i + 1).trim();
    if (
      (v.startsWith('"') && v.endsWith('"')) ||
      (v.startsWith("'") && v.endsWith("'"))
    ) {
      v = v.slice(1, -1);
    }
    // Vercel may write empty placeholders for sensitive keys; skip those.
    if (!v) continue;
    if (!process.env[key]) {
      process.env[key] = v;
      loaded += 1;
    }
  }
  if (loaded) console.log("loaded env file", filePath.replace(root, "."), "keys=", loaded);
  return loaded > 0;
}

loadEnvFile(join(root, ".env.vercel.pull"));
loadEnvFile(join(root, ".vercel", ".env.production.local"));
loadEnvFile(join(root, ".env.local"));

const TO = "joshlwaniko@gmail.com";
const NAME = "Joshua Lwaniko";
const FIRST = "Joshua";
const BOOKING_ID =
  process.env.BOOKING_ID?.trim() || "449823fa-7514-4729-86de-b3cafe10db30";
const STARTS_ISO = "2026-08-09T14:00:00.000Z";
const ENDS_ISO = "2026-08-09T16:00:00.000Z";
const DURATION_MIN = 120;

const ZOOM = {
  topic: "Meeting with Esi",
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
    console.error("list env failed", listRes.status, projectId.slice(0, 8));
    return null;
  }
  const envs = (await listRes.json()).envs ?? [];
  const row = envs.find((e) => e.key === keyName);
  if (!row?.id) {
    console.error("env key missing", keyName, "on", projectId.slice(0, 8));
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
  const listDec = await fetch(
    `https://api.vercel.com/v10/projects/${projectId}/env?teamId=${teamId}&decrypt=true`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  if (listDec.ok) {
    const list = (await listDec.json()).envs ?? [];
    const hit = list.find((e) => e.key === keyName);
    const value = hit?.value ?? "";
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  console.error(
    "env present but empty/undecryptable",
    keyName,
    "on",
    projectId.slice(0, 8),
    "type=",
    row.type || "?",
  );
  return null;
}

const token = process.env.VERCEL_TOKEN?.trim();
let metaMain = {};
let metaTest = {};
try {
  metaMain = JSON.parse(
    readFileSync(join(__dirname, "..", "vercel-esi-main.project.json"), "utf8"),
  );
} catch {
  /* ignore */
}
try {
  metaTest = JSON.parse(
    readFileSync(join(__dirname, "..", "vercel-esi-test.project.json"), "utf8"),
  );
} catch {
  /* ignore */
}
const mainProjectId =
  process.env.VERCEL_PROJECT_ID_ESI_MAIN?.trim() || metaMain.projectId;
const testProjectId =
  process.env.VERCEL_PROJECT_ID_ESI_TEST?.trim() || metaTest.projectId;
const teamId =
  process.env.VERCEL_ORG_ID?.trim() || metaMain.orgId || metaTest.orgId;

let apiKey =
  process.env.ESI_MAIN_ESI_RESEND_API_KEY?.trim() ||
  process.env.ESI_TEST_ESI_RESEND_API_KEY?.trim() ||
  process.env.ESI_RESEND_API_KEY?.trim() ||
  "";
let from =
  process.env.ESI_MAIN_ESI_EMAIL_FROM?.trim() ||
  process.env.ESI_TEST_ESI_EMAIL_FROM?.trim() ||
  process.env.ESI_EMAIL_FROM?.trim() ||
  "";

if (token && teamId) {
  // Sensitive vars often cannot be read from esi-main; try esi-test first.
  const projectIds = [testProjectId, mainProjectId].filter(Boolean);
  for (const projectId of projectIds) {
    if (!apiKey) {
      apiKey = (await decryptEnv(projectId, teamId, "ESI_RESEND_API_KEY", token)) || "";
      if (apiKey) console.log("resolved RESEND from project", projectId.slice(0, 8));
    }
    if (!from) {
      from = (await decryptEnv(projectId, teamId, "ESI_EMAIL_FROM", token)) || "";
    }
    if (apiKey && from) break;
  }
}
if (!from) from = "Esi <admin@tryesi.com>";

if (!apiKey) {
  console.error("could not resolve ESI_RESEND_API_KEY");
  process.exit(1);
}

const whenEt = zonedLabel(STARTS_ISO, "America/New_York");

const ics = [
  "BEGIN:VCALENDAR",
  "VERSION:2.0",
  "PRODID:-//Esi//Meeting Invite//EN",
  "CALSCALE:GREGORIAN",
  "METHOD:REQUEST",
  "BEGIN:VEVENT",
  `UID:${BOOKING_ID}@tryesi.com`,
  `DTSTAMP:${icsDate(new Date().toISOString())}`,
  `DTSTART:${icsDate(STARTS_ISO)}`,
  `DTEND:${icsDate(ENDS_ISO)}`,
  `SUMMARY:${icsEscape(ZOOM.topic)}`,
  `DESCRIPTION:${icsEscape(
    `Esi is inviting you to a scheduled Zoom meeting.\\n\\nTopic: ${ZOOM.topic}\\nJoin: ${ZOOM.joinUrl}\\nMeeting ID: ${ZOOM.meetingIdDisplay}`,
  )}`,
  `LOCATION:${icsEscape(ZOOM.joinUrl)}`,
  `URL:${ZOOM.joinUrl}`,
  "ORGANIZER;CN=Esi:mailto:calendar@tryesi.com",
  `ATTENDEE;CN=${icsEscape(NAME)};RSVP=TRUE:mailto:${TO}`,
  "STATUS:CONFIRMED",
  "SEQUENCE:0",
  "END:VEVENT",
  "END:VCALENDAR",
].join("\r\n");

const subject = `Meeting with Esi · Sunday, August 9 · 10:00 AM-12:00 PM ET`;
const text = `Hi ${FIRST},

You're invited to meet with Esi.

When: ${whenEt} (${DURATION_MIN} minutes)
Zoom: ${ZOOM.joinUrl}
Meeting ID: ${ZOOM.meetingIdDisplay}

A calendar invite (.ics) is attached. Open it to add this meeting.

Please reply if you need to reschedule.

See you then,
Esi`;

const html = `<p>Hi ${FIRST},</p>
<p>You're invited to meet with <strong>Esi</strong>.</p>
<p><strong>When:</strong> ${whenEt} (${DURATION_MIN} min)</p>
<p><a href="${ZOOM.joinUrl}" style="display:inline-block;padding:10px 16px;background:#111;color:#fff;text-decoration:none;border-radius:6px;">Join Zoom Meeting</a></p>
<p><strong>Meeting ID:</strong> ${ZOOM.meetingIdDisplay}</p>
<p style="color:#666;font-size:14px;">A calendar file is attached. Open it to add this meeting to your calendar.</p>
<p style="color:#666;font-size:14px;">Please reply if you need to reschedule.</p>
<p>See you then,<br/>Esi</p>`;

const res = await fetch("https://api.resend.com/emails", {
  method: "POST",
  headers: {
    Authorization: `Bearer ${apiKey}`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    from,
    to: [TO],
    reply_to: "admin@tryesi.com",
    subject,
    text,
    html,
    attachments: [
      {
        filename: "esi-meeting-aug9.ics",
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
      when_et: whenEt,
      resend_id: body.id ?? null,
      booking_id: BOOKING_ID,
      zoom: ZOOM.joinUrl,
    },
    null,
    2,
  ),
);
