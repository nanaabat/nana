/**
 * Optional Vault Thread when creating or binding a Sheet (Echo Knife, GOS Seal, web).
 * Thread is never required. A Sheet can exist without any Thread.
 */

export type ParsedSheetThreadInput =
  | { attach: false }
  | { attach: true; thread_id: string; thread_title?: null }
  | { attach: true; thread_id?: null; thread_title: string };

/** Parse Echo / API body for optional thread attachment. */
export function parseSheetThreadInput(body: Record<string, unknown>): ParsedSheetThreadInput {
  const explicitOff =
    body.attach_thread === false ||
    body.attach_thread === 0 ||
    String(body.attach_thread || "").toLowerCase() === "false" ||
    String(body.thread_mode || "").toLowerCase() === "none";

  if (explicitOff) return { attach: false };

  const threadId = String(body.thread_id || body.vault_thread_id || "").trim();
  const threadTitle = String(body.thread_title || body.thread_name || "").trim();

  if (threadId) return { attach: true, thread_id: threadId };
  if (threadTitle) return { attach: true, thread_title: threadTitle };

  return { attach: false };
}

export const ECHO_SHEET_THREAD_COPY = {
  optional:
    "Thread is optional when you create a Sheet. Leave thread empty to add the sheet to the vault only.",
  attachExisting: "Pass thread_id to add this sheet to an existing Vault Thread.",
  attachNew: "Pass thread_title to start a new Vault Thread with this sheet.",
  notLine:
    "Vault Thread connects Sheets around a line of work. Crit Line is separate (text time machine).",
} as const;

export function echoSheetBindPayload() {
  return {
    thread_optional: true,
    fields: {
      sheet_key: "required",
      thread_id: "optional uuid of existing vault_threads row",
      thread_title: "optional title for new thread when thread_id omitted",
      attach_thread: "optional false to skip thread even if title present",
    },
    copy: { ...ECHO_SHEET_THREAD_COPY },
  };
}
