const PREFIX = "esi_beta_lounge_draft_";

export function readBetaDraft(feedKey: string): string {
  if (typeof window === "undefined") return "";
  try {
    return localStorage.getItem(`${PREFIX}${feedKey}`) ?? "";
  } catch {
    return "";
  }
}

export function writeBetaDraft(feedKey: string, text: string): void {
  try {
    const key = `${PREFIX}${feedKey}`;
    if (!text.trim()) localStorage.removeItem(key);
    else localStorage.setItem(key, text);
  } catch {
    /* ignore */
  }
}

export function listBetaDrafts(): { feedKey: string; preview: string }[] {
  if (typeof window === "undefined") return [];
  const out: { feedKey: string; preview: string }[] = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key?.startsWith(PREFIX)) continue;
      const feedKey = key.slice(PREFIX.length);
      const preview = localStorage.getItem(key)?.trim() ?? "";
      if (preview) out.push({ feedKey, preview: preview.slice(0, 80) });
    }
  } catch {
    return [];
  }
  return out;
}
