import { Suspense } from "react";
import { CompetitivePlay } from "@/components/time-machine-game/CompetitivePlay";

export const metadata = { title: "Time Travel", robots: { index: false, follow: false } };

export default function TimeTravelRunPage() {
  return (
    <Suspense fallback={<p className="esi-tm-game">Opening the dial.</p>}>
      <CompetitivePlay />
    </Suspense>
  );
}
