import type { DoudCampusWelcomeMoment } from "@/lib/doud-campus/welcome-copy";
import { TimelineMoment } from "@/components/doud-campus/TimelineMoment";

export function Timeline({ moments }: { moments: readonly DoudCampusWelcomeMoment[] }) {
  return (
    <ol className="esi-doud-welcome__track" aria-label="The next 3 months">
      {moments.map((moment) => (
        <TimelineMoment key={moment.id} moment={moment} />
      ))}
    </ol>
  );
}
