/** One headline. Heavy "DO U D", regular "oud got you", same size. */
export function DoudGotYouHeadline({ className = "esi-gotyou__title" }: { className?: string }) {
  return (
    <h1 className={className}>
      <span className="esi-gotyou__strong">DO U D</span>
      <span className="esi-gotyou__rest">oud got you</span>
    </h1>
  );
}
