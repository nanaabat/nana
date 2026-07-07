export function draftStorageKey(feedKey: string): string {
  return `esi_team_chat_draft_${feedKey}`;
}

export function readDraft(feedKey: string): string {
  if (typeof window === "undefined") return "";
  try {
    return localStorage.getItem(draftStorageKey(feedKey)) ?? "";
  } catch {
    return "";
  }
}

export function writeDraft(feedKey: string, text: string): void {
  try {
    if (!text.trim()) {
      localStorage.removeItem(draftStorageKey(feedKey));
    } else {
      localStorage.setItem(draftStorageKey(feedKey), text);
    }
  } catch {
    /* ignore */
  }
}

export function listDraftKeys(): { feedKey: string; preview: string }[] {
  if (typeof window === "undefined") return [];
  const out: { feedKey: string; preview: string }[] = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key?.startsWith("esi_team_chat_draft_")) continue;
      const feedKey = key.slice("esi_team_chat_draft_".length);
      const preview = localStorage.getItem(key)?.trim() ?? "";
      if (preview) out.push({ feedKey, preview: preview.slice(0, 80) });
    }
  } catch {
    return [];
  }
  return out.sort((a, b) => a.feedKey.localeCompare(b.feedKey));
}
