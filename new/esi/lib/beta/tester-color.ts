/** Stable pastel color for a tester identity (email). Admin UI only. */

export function testerColorFromEmail(email: string): {
  bg: string;
  fg: string;
  border: string;
  hue: number;
} {
  const key = email.trim().toLowerCase();
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  // Skip muddy yellows; keep readable on dark admin chrome.
  const hue = hash % 360;
  const sat = 58 + (hash % 18);
  const light = 42 + (hash % 12);
  const bg = `hsl(${hue} ${sat}% ${light}%)`;
  const fg = light > 48 ? "#0c0c0c" : "#f5f5f7";
  const border = `hsl(${hue} ${sat}% ${Math.max(28, light - 14)}%)`;
  return { bg, fg, border, hue };
}

export function testerInitials(name: string | null | undefined, email: string): string {
  const n = (name || "").trim();
  if (n) {
    const parts = n.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
    }
    return n.slice(0, 2).toUpperCase();
  }
  const local = email.split("@")[0] || "?";
  return local.slice(0, 2).toUpperCase();
}
