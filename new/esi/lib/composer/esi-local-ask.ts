/**
 * Esi Desktop **Ask** — bundled help only (no AI, no external services).
 * Matches the user’s question to short, deterministic “where to click” steps.
 *
 * **Electron:** the same copy ships in `new/desktop/src/renderer/desktop-help.js` (offline).
 * Update both files when changing topics.
 */

export type DesktopHelpInput = {
  userMessage: string;
  /** Vault display name (from API). */
  projectTitle: string;
  projectId: string;
  /** Composer OOO model pill value (echo / auto / none) — informational only. */
  oooVersionLabel: string;
};

function norm(s: string): string {
  return s.toLowerCase().replace(/\s+/g, " ").trim();
}

function hasAny(haystack: string, needles: string[]): boolean {
  const h = haystack.toLowerCase();
  return needles.some((n) => h.includes(n));
}

/**
 * Writing style rules (Ask + commit surfaces):
 * - sentence case, compact steps
 * - avoid heavy markdown emphasis
 * - no decorative separator lines
 */
function softenHelpMarkdown(md: string): string {
  return String(md || "")
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/^—\s*$/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Ordered: first match wins for “primary” topic; we may append extras below. */
const DESKTOP_HELP_TOPICS: {
  keys: string[];
  title: string;
  lines: string[];
}[] = [
  {
    keys: ["sign in", "sign-in", "login", "auth", "connect", "account"],
    title: "Sign in",
    lines: [
      "Open the **Account** sidebar (profile area on the left).",
      "Choose **Sign in** — the app opens the browser to the same Esi site as the API.",
      "After the web session exists, use **Finish connecting** in the desktop if prompted.",
    ],
  },
  {
    keys: ["vault", "project", "pick", "choose", "switch", "time machine", "which vault"],
    title: "Pick a vault",
    lines: [
      "Open **Time machine** in the left sidebar.",
      "Under **VAULTS**, click the project you want — the center area switches to that vault.",
      "Use the search box above the list if you have many vaults.",
    ],
  },
  {
    keys: ["folder", "link", "bind", "path", "directory", "import folder"],
    title: "Link a folder on this PC",
    lines: [
      "You need a linked folder so commits can attach real files.",
      "Click **Link a folder…** / the folder line in the **info strip** (above the status bar) or use **Folder** in the status bar.",
      "Pick the root of your design folder — the app remembers it per vault.",
    ],
  },
  {
    keys: ["commit", "push", "record", "save", "checkpoint", "upload"],
    title: "Record a commit",
    lines: [
      "In the composer, set the pill to **Commit** (not Ask).",
      "Write a short note, choose **lane** (model / drawings / presentation / other).",
      "Attach a **primary** file; add **preview** if you want. Then **Ctrl+Enter** (or **Cmd+Enter**) or the **↑** button.",
      "If you linked a folder, the app can suggest a recently changed file when none is picked.",
    ],
  },
  {
    keys: ["ask", "help", "question", "how do i", "where is"],
    title: "This Ask box",
    lines: [
      "Leave the composer on **Ask** and type a question — you get **built-in desktop help** (this feature), not chat AI.",
      "Switch to **Commit** when you want to push a real state to Chronicle.",
    ],
  },
  {
    keys: ["compare", "comparison", "diff", "past", "present", "before", "after", "two version"],
    title: "Compare past vs present (desktop)",
    lines: [
      "Open **Time machine**, pick your vault, then stay on **Design**.",
      "In **Vault map**, click any file row. The right panel titled **Selection** is the inspector.",
      "Inside that panel, scroll to **OOO Chronicle compare**. You’ll see Past, Present, and Difference when Chronicle has two commits for that path with image previews.",
      "For full web compare (PDF, more views), use **Chronicle & compare (web)** or open the project on the web.",
    ],
  },
  {
    keys: ["map", "tree", "inspector", "file list", "vault map"],
    title: "Vault map & inspector",
    lines: [
      "With a vault open, use the **Map** (or vault) tab to see files by lane.",
      "Click a file or folder row — the **Inspector** shows metadata, local preview, and links.",
      "Use the lane filter and search in the map toolbar if the list is long.",
    ],
  },
  {
    keys: ["explorer", "outline", "timeline", "sidebar", "chronicle list"],
    title: "Explorer sidebar",
    lines: [
      "Toggle **Explorer** from the layout (if your build shows it) to see **No folder**, **Outline**, and **Chronicle** hints.",
      "**Refresh** pulls latest vault/state info from the web when signed in.",
      "Commands like **Set lane** or **Compare** may set status text or open the browser — read the line at the bottom.",
    ],
  },
  {
    keys: ["lane", "model", "drawings", "presentation", "3d", "2d"],
    title: "Lanes & OOO pill",
    lines: [
      "Pick **lane** in the commit composer so commits sort correctly (model / drawings / presentation / other).",
      "The **OOO-ECHO-1** / **Auto** pill is a product label for the bundle — it is sent with the commit; it is not a separate AI model.",
    ],
  },
  {
    keys: ["web", "browser", "chronicle", "online", "download state"],
    title: "Open the vault on the web",
    lines: [
      "Use **Open vault on web**, **Chronicle & compare (web)**, or the **Activity** link in **Contents → About** when available.",
      "Chronicle on the web lists every state, downloads, and richer compare than the desktop shell.",
    ],
  },
  {
    keys: ["pairing", "code", "claim"],
    title: "Pairing",
    lines: [
      "If you have a pairing code from the web project, enter it where the app asks to attach this desktop to a vault.",
      "After pairing, pick the vault from **Time machine** as usual.",
    ],
  },
  {
    keys: ["preview", "pdf", "png", "image"],
    title: "Local preview",
    lines: [
      "The inspector can preview common **images** and **PDF** from the linked folder.",
      "CAD / 3D binaries are not rendered inside the shell — use the web after commit for previews when available.",
    ],
  },
];

const DEFAULT_HELP = [
  "Quick tour: Time machine (left) lists vaults; center holds Home, New commit, and vault tabs.",
  "Composer at bottom: Commit records a state; Ask shows this help.",
  "Link a folder from the info strip, then commit with a lane and primary file.",
  "Vault Map + Inspector for desktop compare hints; use the web for full Chronicle.",
];

export function buildDesktopHelpReply(input: DesktopHelpInput): string {
  const q = norm(input.userMessage);
  if (!q) {
    return [
      "Type a question about using this desktop app — for example: sign in, link a folder, commit, compare, or map.",
      "",
      ...DEFAULT_HELP.map((l) => `• ${l}`),
    ].join("\n");
  }

  const matched = DESKTOP_HELP_TOPICS.filter((t) => hasAny(q, t.keys));
  const parts: string[] = [];

  parts.push(`**${input.projectTitle}** · Desktop help (vault id \`${input.projectId.slice(0, 8)}…\`)`);
  parts.push("");
  parts.push(`**You asked:** ${input.userMessage.trim()}`);
  parts.push("");

  if (matched.length) {
    for (const m of matched.slice(0, 4)) {
      parts.push(`**${m.title}**`);
      m.lines.forEach((line, i) => parts.push(`${i + 1}. ${line}`));
      parts.push("");
    }
  } else {
    parts.push("**Suggested steps**");
    DEFAULT_HELP.forEach((line, i) => parts.push(`${i + 1}. ${line}`));
    parts.push("");
  }

  parts.push("—");
  parts.push(
    "_Bundled help text only — no AI. For account or billing, use the Esi website._"
  );

  return softenHelpMarkdown(parts.join("\n"));
}

/** @deprecated Use `buildDesktopHelpReply`; kept for callers that passed extra fields. */
export function buildEsiLocalComposerReply(
  input: DesktopHelpInput & { recentCommitLines?: string[]; clientContext?: unknown }
): string {
  return buildDesktopHelpReply(input);
}
