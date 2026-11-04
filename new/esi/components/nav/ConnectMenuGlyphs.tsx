/** Filled glyphs for the marketing menu Connect row (matches Instagram / X weight). */

export function InstagramConnectGlyph() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        fill="currentColor"
        d="M7.5 3h9A4.5 4.5 0 0 1 21 7.5v9a4.5 4.5 0 0 1-4.5 4.5h-9A4.5 4.5 0 0 1 3 16.5v-9A4.5 4.5 0 0 1 7.5 3Zm9 1.8h-9A2.7 2.7 0 0 0 4.8 7.5v9a2.7 2.7 0 0 0 2.7 2.7h9a2.7 2.7 0 0 0 2.7-2.7v-9a2.7 2.7 0 0 0-2.7-2.7ZM12 8.1A3.9 3.9 0 1 1 8.1 12 3.9 3.9 0 0 1 12 8.1Zm0 1.8A2.1 2.1 0 1 0 14.1 12 2.1 2.1 0 0 0 12 9.9Zm4.35-3.15a1.05 1.05 0 1 1-1.05 1.05 1.05 1.05 0 0 1 1.05-1.05Z"
      />
    </svg>
  );
}

export function XConnectGlyph() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        fill="currentColor"
        d="M14.7 10.35 21.85 2h-2.16l-6.2 7.08L8.55 2H2.2l7.5 10.95L2.2 22h2.16l6.55-7.48L15.45 22h6.35l-7.1-11.65Zm-2.32 2.66-.76-1.09-6.05-8.66h2.6l4.87 6.97.76 1.09 6.35 9.1h-2.6l-5.17-7.41Z"
      />
    </svg>
  );
}

/** Douding (II.I) mark for the Connect sheet. */
export function DoudingConnectGlyph() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        fill="currentColor"
        d="M4.5 5.25h2.75V18.5H4.5V5.25Zm6.25 0H13.5v13.25h-2.75V5.25Zm6.5 0h2.75v13.25h-2.75V5.25ZM11.15 10.1a1.35 1.35 0 1 1 0 2.7 1.35 1.35 0 0 1 0-2.7Z"
      />
    </svg>
  );
}

/** Douds (vault phone home) padlock for the Connect sheet. */
export function DoudsConnectGlyph() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        fill="currentColor"
        d="M8.25 10V8.5a3.75 3.75 0 0 1 7.5 0V10h1.1A1.65 1.65 0 0 1 18.5 11.65v8.7A1.65 1.65 0 0 1 16.85 22H7.15A1.65 1.65 0 0 1 5.5 20.35v-8.7A1.65 1.65 0 0 1 7.15 10h1.1Zm2.35 0h2.8V8.5a1.4 1.4 0 0 0-2.8 0V10Zm-.35 4.35a1.65 1.65 0 1 0 3.3 0 1.65 1.65 0 0 0-3.3 0Z"
      />
    </svg>
  );
}

export type ConnectMenuGlyphId = "instagram" | "x" | "douding" | "douds";

export function ConnectMenuGlyph({ id }: { id: ConnectMenuGlyphId }) {
  switch (id) {
    case "instagram":
      return <InstagramConnectGlyph />;
    case "x":
      return <XConnectGlyph />;
    case "douding":
      return <DoudingConnectGlyph />;
    case "douds":
      return <DoudsConnectGlyph />;
    default:
      return null;
  }
}
