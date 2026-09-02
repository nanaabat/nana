/**
 * Desk bundled Ask / help text (offline, no API).
 * Keep copy in sync with `lib/composer/esi-local-ask.ts` (buildDesktopHelpReply).
 */
(function () {
  function norm(s) {
    return String(s || "")
      .toLowerCase()
      .replace(/\s+/g, " ")
      .trim();
  }

  function hasAny(haystack, needles) {
    const h = haystack.toLowerCase();
    return needles.some(function (n) {
      return h.includes(n);
    });
  }

  /**
   * Writing style rules (Ask + commit surfaces):
   * - sentence case, compact steps
   * - avoid heavy markdown emphasis
   * - no decorative separator lines
   */
  function softenHelpMarkdown(md) {
    return String(md || "")
      .replace(/\*\*(.*?)\*\*/g, "$1")
      .replace(/^\s*$/gm, "")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  }

  var DESKTOP_HELP_TOPICS = [
    {
      keys: ["sign in", "sign-in", "login", "auth", "connect", "account"],
      title: "Sign in",
      lines: [
        "Open the **Account** sidebar (profile area on the left).",
        "Choose **Sign in** the app opens the browser to the same Esi site as the API.",
        "If the browser tab closed early, use **Open connect page again** in the desktop.",
      ],
    },
    {
      keys: ["vault", "project", "pick", "choose", "switch", "chronicle", "time machine", "which vault"],
      title: "Pick a vault",
      lines: [
        "Open **Chronicle** (vault list) in the left sidebar.",
        "Under **Vaults**, click the project you want · the center area switches to that vault.",
        "Use the search box above the list if you have many vaults.",
      ],
    },
    {
      keys: ["folder", "link", "bind", "path", "directory", "import folder", "clone", "open vault folder", "pull vault", "connect folder", "from folder", "gos init"],
      title: "Clone, Connect, or Open a vault folder",
      lines: [
        "**Clone vault…** picks an empty folder, downloads tip sheets, and writes `.tv/vault.json` plus `.gos` (ESI + Core ids).",
        "**Connect folder…** (gos init) attaches a folder that already has your files: writes anchors, keeps files, optional Pull / Seal dirty.",
        "**Open vault folder…** points Desk at a folder you already cloned for this vault.",
        "**New vault from folder…** creates a vault named like the folder, then Connects it.",
        "**Import folder** publishes a local tree into Chronicle (opposite of Pull). There is no Bind step.",
      ],
    },
    {
      keys: ["commit", "seal", "push", "record", "save", "checkpoint", "upload", "seal dirty"],
      title: "Record a Seal",
      lines: [
        "In the composer, set the pill to **Seal** (not Ask).",
        "Write a short note, choose **lane** (model / drawings / presentation / other).",
        "Attach a **primary** file; add **preview** if you want (or paste an image). Then **Enter**, **Ctrl+Enter** / **Cmd+Enter**, or the **↑** button. **Shift+Enter** adds a new line.",
        "Seal uploads and stamps Chronicle. It does not Land or rebuild geometry.",
        "**Seal dirty** batch-publishes only new or changed sheets vs the last Pull snapshot.",
      ],
    },
    {
      keys: ["ask", "help", "question", "how do i", "where is"],
      title: "This Ask box",
      lines: [
        "Leave the composer on **Ask** and type a question you get **built-in desktop help** (this feature), not chat AI.",
        "Switch to **Seal** when you want to publish a Landable tip to Chronicle.",
      ],
    },
    {
      keys: ["compare", "comparison", "diff", "past", "present", "before", "after", "two version"],
      title: "Compare past vs present (desktop)",
      lines: [
        "Open **Chronicle**, pick your vault, then stay on **Design**.",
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
        "Click a file or folder row the **Inspector** shows metadata, local preview, and links.",
        "Use the lane filter and search in the map toolbar if the list is long.",
      ],
    },
    {
      keys: ["explorer", "outline", "timeline", "sidebar", "chronicle list"],
      title: "Explorer sidebar",
      lines: [
        "Toggle **Explorer** from the layout (if your build shows it) to see **No folder**, **Outline**, and **Chronicle** hints.",
        "**Refresh** pulls latest vault/state info from the web when signed in.",
        "Commands like **Set lane** or **Compare** may set status text or open the browser read the line at the bottom.",
      ],
    },
    {
      keys: ["lane", "model", "drawings", "presentation", "3d", "2d"],
      title: "Lanes & OOO pill",
      lines: [
        "Pick **lane** in the Seal composer so tips sort correctly (model / drawings / presentation / other).",
        "The **OOO-ECHO-1** / **Auto** pill is a product label for the bundle sent with the Seal; it is not a separate AI model.",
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
        "After pairing, pick the vault from **Chronicle** as usual.",
      ],
    },
    {
      keys: ["preview", "pdf", "png", "image"],
      title: "Local preview",
      lines: [
        "The inspector can preview common **images** and **PDF** from the vault folder.",
        "CAD / 3D binaries are not rendered inside the shell; use Open Exact or the web for tip CAD.",
      ],
    },
  ];

  var DEFAULT_HELP = [
    "Quick tour: Chronicle (left) lists vaults; center holds Home, New Seal, and vault tabs.",
    "Composer at bottom: Seal records a Landable tip; Ask shows this help.",
    "Clone (empty + tips), Connect folder (gos init; keep files), or Open an existing clone.",
    "New vault from folder creates a vault named like the folder, then Connects it.",
  ];

  function getDesktopHelpReply(input) {
    var userMessage = input.userMessage || "";
    var projectTitle = input.projectTitle || "Desk";
    var projectId = input.projectId || "local";
    var q = norm(userMessage);

    if (!q) {
      return [
        "Type a question about using this desktop app for example: sign in, clone, pull, seal, compare, or map.",
        "",
      ]
        .concat(
          DEFAULT_HELP.map(function (l) {
            return "• " + l;
          })
        )
        .join("\n");
    }

    var matched = DESKTOP_HELP_TOPICS.filter(function (t) {
      return hasAny(q, t.keys);
    });
    var parts = [];

    parts.push("**" + projectTitle + "** · Desktop help (vault id `" + String(projectId).slice(0, 8) + "…`)");
    parts.push("");
    parts.push("**You asked:** " + userMessage.trim());
    parts.push("");

    if (matched.length) {
      for (var mi = 0; mi < Math.min(4, matched.length); mi++) {
        var m = matched[mi];
        parts.push("**" + m.title + "**");
        for (var li = 0; li < m.lines.length; li++) {
          parts.push(li + 1 + ". " + m.lines[li]);
        }
        parts.push("");
      }
    } else {
      parts.push("**Suggested steps**");
      for (var di = 0; di < DEFAULT_HELP.length; di++) {
        parts.push(di + 1 + ". " + DEFAULT_HELP[di]);
      }
      parts.push("");
    }

    parts.push("");
    parts.push("_Bundled help in the app no network. Same topics exist on the server for the web app._");

    return softenHelpMarkdown(parts.join("\n"));
  }

  window.getDesktopHelpReply = getDesktopHelpReply;
})();
