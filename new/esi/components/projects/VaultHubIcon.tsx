import type { VaultHubTab } from "@/lib/projects/vault-hub";

const paths: Record<VaultHubTab, string> = {
  chronicle: "M12 3a9 9 0 1 1-9 9 M3 3v6h6 M12 7v5l3 2",
  pinups: "M8 3h8l-1 6 4 4H5l4-4-1-6 M12 13v8",
  sheets: "M7 3h10a2 2 0 0 1 2 2v14H7z M4 7v14h11",
  line: "M4 4h16v12H9l-5 4z M8 8h8 M8 12h5",
  people: "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M2 21v-2a7 7 0 0 1 14 0v2 M17 4a4 4 0 0 1 0 8 M19 15a6 6 0 0 1 3 6",
  office_hours: "M4 6h16v15H4z M8 3v6 M16 3v6 M4 11h16",
  checks: "M4 4h16v16H4z M8 12l3 3 5-6",
  crit: "M4 4h16v13H9l-5 4z M12 8v4 M12 14h.01",
  settings: "M4 6h16 M4 12h16 M4 18h16 M8 3v6 M16 9v6 M10 15v6",
};
export function VaultHubIcon({ name }: { name: VaultHubTab }) {
  return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>;
}
