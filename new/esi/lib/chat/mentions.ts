import { displayNameFromEmail } from "@/lib/admin/team-chat-channels";

export const MAX_MENTIONS_PER_MESSAGE = 10;

const MENTION_PATTERN = /@([a-zA-Z0-9][a-zA-Z0-9._-]{1,47})/g;

export type MentionMember = {
  email: string;
  name: string;
};

export function parseMentionHandles(body: string): string[] {
  const handles = new Set<string>();
  for (const match of body.matchAll(MENTION_PATTERN)) {
    const handle = match[1]?.trim().toLowerCase();
    if (handle) handles.add(handle);
  }
  return [...handles];
}

export function handlesForMember(email: string, name?: string): string[] {
  const local = email.split("@")[0]?.trim().toLowerCase() ?? "";
  const display = (name ?? displayNameFromEmail(email)).trim().toLowerCase();
  const compact = display.replace(/[^a-z0-9._-]+/g, "");
  const out = new Set<string>();
  if (local) out.add(local);
  if (compact) out.add(compact);
  return [...out];
}

export function resolveMentionHandles(
  body: string,
  roster: MentionMember[]
): { email: string; handle: string }[] {
  const handles = parseMentionHandles(body);
  if (!handles.length) return [];

  const byHandle = new Map<string, string>();
  for (const member of roster) {
    for (const handle of handlesForMember(member.email, member.name)) {
      if (!byHandle.has(handle)) byHandle.set(handle, member.email.trim().toLowerCase());
    }
  }

  const resolved: { email: string; handle: string }[] = [];
  const seen = new Set<string>();
  for (const handle of handles) {
    const email = byHandle.get(handle);
    if (!email || seen.has(email)) continue;
    seen.add(email);
    resolved.push({ email, handle });
  }
  return resolved;
}

export type MessageSegment =
  | { type: "text"; value: string }
  | { type: "mention"; value: string; handle: string };

export function segmentMessageBody(body: string, knownHandles?: Set<string>): MessageSegment[] {
  const segments: MessageSegment[] = [];
  let lastIndex = 0;

  for (const match of body.matchAll(MENTION_PATTERN)) {
    const index = match.index ?? 0;
    if (index > lastIndex) {
      segments.push({ type: "text", value: body.slice(lastIndex, index) });
    }
    const handle = match[1] ?? "";
    const normalized = handle.toLowerCase();
    if (!knownHandles || knownHandles.has(normalized)) {
      segments.push({ type: "mention", value: match[0], handle });
    } else {
      segments.push({ type: "text", value: match[0] });
    }
    lastIndex = index + match[0].length;
  }

  if (lastIndex < body.length) {
    segments.push({ type: "text", value: body.slice(lastIndex) });
  }

  return segments.length ? segments : [{ type: "text", value: body }];
}
