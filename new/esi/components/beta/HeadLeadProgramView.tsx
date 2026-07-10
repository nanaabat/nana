import Link from "next/link";
import {
  headLeadAccountLimits,
  headLeadCommitment,
  headLeadPayTable,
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
      "Networks you can reach in July (studios, schools, communities):",
      "",
      "Can you commit to training week (4–6 hrs/day) then 6–8 hrs/day recruit sprint? (yes/no)",
      "",
      "I have read the pay ($2.50 / active recruit) and one-level rules. (yes/no)",
    ].join("\n"),
  );
  return `mailto:${headLeadProgram.applyEmail}?subject=${subject}&body=${body}`;
}

export function HeadLeadProgramView() {
  const c = headLeadCommitment;
  const s = headLeadSchedule;

  return (
    <>
      <div className="esi-careers-hero-grid">
        <div className="esi-careers-hero-grid__copy">
          <p className="esi-head-lead__eyebrow">
            {headLeadProgram.season} · {headLeadProgram.seats} seats · Contractor sprint
          </p>
          <h1 className="esi-careers-hero-grid__line">{headLeadProgram.heroLine}</h1>
          <p className="esi-careers-hero-grid__body">{headLeadProgram.body}</p>
          <p className="esi-careers-hero-grid__body">{headLeadProgram.closing}</p>
          <p className="esi-careers-hero-grid__invite">{headLeadProgram.invite}</p>
          <a href={applyMailto()} className="esi-careers-hero-grid__cta">
            Apply as Head Beta Lead
            <span aria-hidden> →</span>
          </a>
        </div>
        <aside className="esi-head-lead__stat-panel" aria-label="Pay at a glance">
          <p className="esi-head-lead__stat-kicker">Pay from the $20</p>
          <p className="esi-head-lead__stat-big">${c.payPerRecruit.toFixed(2)}</p>
          <p className="esi-head-lead__stat-sub">per active recruit / month</p>
          <ul className="esi-head-lead__stat-list">
            <li>
              <span>Member pays</span>
              <strong>${c.memberPrice}</strong>
            </li>
            <li>
              <span>Your cut</span>
              <strong>${c.payPerRecruit.toFixed(2)}</strong>
            </li>
            <li>
              <span>Esi keeps</span>
              <strong>${c.esiShare.toFixed(2)}</strong>
            </li>
            <li>
              <span>Full pod ({c.podSize})</span>
              <strong>${c.fullPodPay.toFixed(0)}/mo</strong>
            </li>
          </ul>
        </aside>
      </div>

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
            <h3>{c.hours.recruitSprint.label}</h3>
            <p className="esi-head-lead__hours-range">{c.hours.recruitSprint.range}</p>
            <p className="esi-head-lead__hours-total">{c.hours.recruitSprint.total}</p>
            <p>{c.hours.recruitSprint.note}</p>
          </div>
        </div>
        <ul className="esi-head-lead__rules">
          {c.rules.map((rule) => (
            <li key={rule}>{rule}</li>
          ))}
        </ul>
      </section>

      <section className="esi-head-lead__section" aria-labelledby="pay-heading">
        <h2 id="pay-heading" className="esi-careers-roles__title">
          Pay scale
        </h2>
        <p className="esi-head-lead__lede">
          Formula: <strong>active recruits × ${c.payPerRecruit.toFixed(2)}</strong>. Stops if they
          cancel. No stipend. No multi-level.
        </p>
        <ul className="esi-careers-roles__list">
          {headLeadPayTable.map((row) => (
            <li key={row.recruits}>
              <div className="esi-careers-role-row">
                <span className="esi-careers-role-row__copy">
                  <span className="esi-careers-role-row__title">{row.recruits} active recruits</span>
                  <span className="esi-careers-role-row__meta">Attributed to your invite code</span>
                </span>
                <span className="esi-careers-role-row__apply">${row.pay.toFixed(0)} / mo</span>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="esi-head-lead__section" aria-labelledby="schedule-heading">
        <h2 id="schedule-heading" className="esi-careers-roles__title">
          Hire → train → recruit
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
          Account limits (what you tell members)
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
          Reply in the next 48 hours. We train next week. You recruit the week after.
        </p>
        <a href={applyMailto()} className="esi-careers-hero-grid__cta">
          Email your application
          <span aria-hidden> →</span>
        </a>
      </section>
    </>
  );
}
