/** Left icon for model detail tool accordion rows (Cursor-style). */

export function DocsModelToolIcon({ toolName }: { toolName: string }) {
  const n = toolName.toLowerCase();
  if (n.includes("semantic")) return <IcoSearch />;
  if (n.includes("folders")) return <IcoFolder />;
  if (n.includes("web")) return <IcoGlobe />;
  if (n.includes("read files")) return <IcoFileRead />;
  if (n.includes("edit files")) return <IcoFileEdit />;
  if (n.includes("shell")) return <IcoTerminal />;
  if (n.includes("browser")) return <IcoBrowser />;
  if (n.includes("image")) return <IcoImage />;
  if (n.includes("ask questions")) return <IcoChat />;
  if (n.includes("fetch rules")) return <IcoRules />;
  return <IcoSpark />;
}

function IcoSearch() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="M15 15l6 6" strokeLinecap="round" />
    </svg>
  );
}
function IcoFolder() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden>
      <path d="M4 8h5l2 2h9v10H4z" strokeLinejoin="round" />
    </svg>
  );
}
function IcoGlobe() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3a15 15 0 000 18" />
    </svg>
  );
}
function IcoFileRead() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden>
      <path d="M6 4h8l4 4v14H6z" strokeLinejoin="round" />
      <path d="M9 12h6M9 16h4" strokeLinecap="round" />
    </svg>
  );
}
function IcoFileEdit() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden>
      <path d="M4 20h16M6 4h8l4 4v12H6z" strokeLinejoin="round" />
      <path d="M9 9h4" strokeLinecap="round" />
    </svg>
  );
}
function IcoTerminal() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M7 10l2 2-2 2M11 14h5" strokeLinecap="round" />
    </svg>
  );
}
function IcoBrowser() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M3 9h18" />
      <circle cx="6" cy="6.5" r="0.5" fill="currentColor" />
    </svg>
  );
}
function IcoImage() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <circle cx="8.5" cy="10" r="1.5" />
      <path d="M21 15l-5-5-6 7" strokeLinecap="round" />
    </svg>
  );
}
function IcoChat() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden>
      <path d="M4 6h16v10H9l-4 4v-4H4z" strokeLinejoin="round" />
    </svg>
  );
}
function IcoRules() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden>
      <path d="M8 4h12v16H8z" />
      <path d="M4 8h4M4 12h4M4 16h4" strokeLinecap="round" />
    </svg>
  );
}
function IcoSpark() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden>
      <path d="M12 2l1 4 4 1-4 1-1 4-1-4-4-1 4-1 1-4z" strokeLinejoin="round" />
    </svg>
  );
}
