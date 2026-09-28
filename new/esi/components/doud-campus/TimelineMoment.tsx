import type { DoudCampusWelcomeMoment } from "@/lib/doud-campus/welcome-copy";

export function TimelineMoment({ moment }: { moment: DoudCampusWelcomeMoment }) {
  return (
    <li className="esi-doud-welcome__moment" title={moment.dateLabel || undefined}>
      <span className="esi-doud-welcome__dot" aria-hidden="true" />
      <p className="esi-doud-welcome__when">{moment.when}</p>
      <p className="esi-doud-welcome__what">{moment.title}</p>
      {moment.detail ? <p className="esi-doud-welcome__aside">{moment.detail}</p> : null}
      {moment.dateLabel ? <span className="sr-only">{moment.dateLabel}</span> : null}
    </li>
  );
}
