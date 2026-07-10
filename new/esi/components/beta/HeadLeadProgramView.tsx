import Link from "next/link";
import {
  headLeadAccountLimits,
  headLeadCommitment,
  headLeadProgram,
  headLeadSchedule,
} from "@/lib/beta/head-lead-program";

function applyMailto(): string {
  const subject = encodeURIComponent(headLeadProgram.applySubject);
  const body = encodeURIComponent(
    [
      "Name:",
      "Email:",
      "City / timezone:",
      "LinkedIn or portfolio:",
      "",
      "Why you (3–5 sentences):",
      "",
      "Networks you can reach (studios, schools, communities):",
      "",
      "Can you commit to the 6-month Head Lead program, including training week? (yes/no)",
      "",
      "I understand compensation is shared after commitment / contract. (yes/no)",
    ].join("\n"),
  );
  return `mailto:${headLeadProgram.applyEmail}?subject=${subject}&body=${body}`;
}

export function HeadLeadProgramView() {
  const c = headLeadCommitment;
  const s = headLeadSchedule;
  const p = headLeadProgram;

  return (
    <>
      <div className="esi-careers-hero-grid">
        <div className="esi-careers-hero-grid__copy">
          <p className="esi-head-lead__eyebrow">
            {p.duration} · {p.seats} seats · Head Beta Lead
          </p>
          <h1 className="esi-careers-hero-grid__line">{p.heroLine}</h1>
          <p className="esi-careers-hero-grid__body">{p.body}</p>
          <p className="esi-careers-hero-grid__body">{p.closing}</p>
          <p className="esi-careers-hero-grid__invite">{p.invite}</p>
          <a href={applyMailto()} className="esi-careers-hero-grid__cta">
            Apply as Head Beta Lead
            <span aria-hidden> →</span>
          </a>
        </div>
        <aside className="esi-head-lead__stat-panel" aria-label="Program at a glance">
          <p className="esi-head-lead__stat-kicker">The role</p>
          <p className="esi-head-lead__stat-big">{p.duration}</p>
          <p className="esi-head-lead__stat-sub">contractor program · {p.seats} leads</p>
          <ul className="esi-head-lead__stat-list">
            <li>
              <span>Your pod</span>
              <strong>up to {c.podSize}</strong>
            </li>
            <li>
              <span>Paid beta goal</span>
              <strong>1,000</strong>
            </li>
            <li>
              <span>Waitlist goal</span>
              <strong>1M</strong>
            </li>
            <li>
              <span>Compensation</span>
              <strong>after commit</strong>
            </li>
          </ul>
        </aside>
      </div>

      <section className="esi-head-lead__section" aria-labelledby="why-heading">
        <h2 id="why-heading" className="esi-careers-roles__title">
          Why this role
        </h2>
        <ul className="esi-careers-roles__list">
          {p.sellPoints.map((point) => (
            <li key={point.title}>
              <div className="esi-careers-role-row">
                <span className="esi-careers-role-row__copy">
                  <span className="esi-careers-role-row__title">{point.title}</span>
                  <span className="esi-careers-role-row__meta">{point.body}</span>
                </span>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="esi-head-lead__section" aria-labelledby="commitment-heading">
        <h2 id="commitment-heading" className="esi-careers-roles__title">
          What you are committing to
        </h2>
        <div className="esi-head-lead__hours-grid">
          <div className="esi-head-lead__hours-card">
            <h3>{c.hours.trainingWeek.label}</h3>
            <p className="esi-head-lead__hours-range">{c.hours.trainingWeek.range}</p>
            <p className="esi-head-lead__hours-total">{c.hours.trainingWeek.total}</p>
            <p>{c.hours.trainingWeek.note}</p>
          </div>
          <div className="esi-head-lead__hours-card">
            <h3>{c.hours.ongoing.label}</h3>
            <p className="esi-head-lead__hours-range">{c.hours.ongoing.range}</p>
            <p className="esi-head-lead__hours-total">{c.hours.ongoing.total}</p>
            <p>{c.hours.ongoing.note}</p>
          </div>
        </div>
        <ul className="esi-head-lead__rules">
          {c.rules.map((rule) => (
            <li key={rule}>{rule}</li>
          ))}
        </ul>
      </section>

      <section className="esi-head-lead__section" aria-labelledby="schedule-heading">
        <h2 id="schedule-heading" className="esi-careers-roles__title">
          How the six months start
        </h2>
        <ol className="esi-head-lead__phases">
          <li>
            <h3>{s.phase0.title}</h3>
            <p className="esi-head-lead__phase-meta">
              {s.phase0.who} · {s.phase0.goal}
            </p>
            <ul>
              {s.phase0.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </li>
          <li>
            <h3>{s.phase1.title}</h3>
            <p className="esi-head-lead__phase-meta">
              {s.phase1.who} · {s.phase1.goal}
            </p>
            <div className="esi-head-lead__train-days">
              {s.phase1.days.map((d) => (
                <div key={d.day} className="esi-head-lead__train-day">
                  <h4>
                    {d.day}{" "}
                    <span className="esi-head-lead__train-hours">{d.hours}</span>
                  </h4>
                  <ul>
                    {d.agenda.map((a) => (
                      <li key={a}>{a}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </li>
          <li>
            <h3>{s.phase2.title}</h3>
            <p className="esi-head-lead__phase-meta">
              {s.phase2.who} · {s.phase2.goal}
            </p>
            <ul>
              {s.phase2.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </li>
        </ol>
      </section>

      <section className="esi-head-lead__section" aria-labelledby="limits-heading">
        <h2 id="limits-heading" className="esi-careers-roles__title">
          What you tell members
        </h2>
        <ul className="esi-enterprise-pillars__list esi-head-lead__limits">
          {headLeadAccountLimits.map((item) => (
            <li key={item.title}>
              <div className="esi-enterprise-pillar-row">
                <span className="esi-careers-role-row__copy">
                  <span className="esi-careers-role-row__title">{item.title}</span>
                  <span className="esi-careers-role-row__meta">{item.body}</span>
                </span>
              </div>
            </li>
          ))}
        </ul>
        <p className="esi-head-lead__legal-links">
          <Link href="/legal/terms">Terms</Link>
          {" · "}
          <Link href="/legal/usage-limits">Usage limits</Link>
          {" · "}
          <Link href="/beta">Join paid beta</Link>
        </p>
      </section>

      <section className="esi-head-lead__section esi-head-lead__close" aria-labelledby="apply-heading">
        <h2 id="apply-heading" className="esi-careers-roles__title">
          Ready?
        </h2>
        <p className="esi-head-lead__lede">
          Apply now. We train in the first week. Compensation and contract terms come after you
          commit.
        </p>
        <a href={applyMailto()} className="esi-careers-hero-grid__cta">
          Email your application
          <span aria-hidden> →</span>
        </a>
      </section>
    </>
  );
}
