/**
 * DO rises, U slides in, then D lands so the line reads DO U Doud got you.
 * The lighter "oud got you" exits. Bold DO U D stays.
 */
export function DoudGotYouHeadline({ className = "esi-gotyou__title" }: { className?: string }) {
  return (
    <h1 className={className} aria-label="DO U D">
      <span className="esi-gotyou__do">DO</span>
      <span className="esi-gotyou__u">U</span>
      <span className="esi-gotyou__d">D</span>
      <span className="esi-gotyou__rest">oud got you</span>
    </h1>
  );
}
