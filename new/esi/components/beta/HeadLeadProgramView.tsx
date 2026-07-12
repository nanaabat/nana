import Link from "next/link";
import { HeadLeadApplyForm } from "@/components/beta/HeadLeadApplyForm";
import {
  headLeadCommitment,
  headLeadProgram,
  headLeadSchedule,
} from "@/lib/beta/head-lead-program";

export function HeadLeadProgramView({
  schedulerConfigured = true,
}: {
  schedulerConfigured?: boolean;
}) {
  const c = headLeadCommitment;
  const s = headLeadSchedule;
  const p = headLeadProgram;

  return (
    <>
      <div className="esi-careers-hero-grid">
        <div className="esi-careers-hero-grid__copy">
          <p className="esi-head-lead__eyebrow">
            Head Beta Lead · {p.seats} seats
          </p>
          <h1 className="esi-careers-hero-grid__line">{p.heroLine}</h1>
          <p className="esi-careers-hero-grid__body">{p.body}</p>
          <p className="esi-careers-hero-grid__invite">{p.invite}</p>
          <a href="#apply" className="esi-careers-hero-grid__cta">
            Apply
            <span aria-hidden> →</span>
          </a>
        </div>
        <aside className="esi-head-lead__stat-panel" aria-label="The role">
          <header className="esi-head-lead__stat-head">
            <p className="esi-head-lead__stat-kicker">{p.rolePanel.kicker}</p>
            <p className="esi-head-lead__stat-big">{p.rolePanel.title}</p>
            <p className="esi-head-lead__stat-sub">{p.rolePanel.sub}</p>
          </header>
          <ul className="esi-head-lead__stat-list">
            {p.rolePanel.lines.map((line) => (
              <li key={line.label}>
                <span className="esi-head-lead__stat-label">{line.label}</span>
                <strong className="esi-head-lead__stat-value">{line.value}</strong>
              </li>
            ))}
          </ul>
        </aside>
      </div>

      <section className="esi-head-lead__section" aria-labelledby="how-heading">
        <h2 id="how-heading" className="esi-careers-roles__title">
          How it works
        </h2>
        <ol className="esi-head-lead__phases">
          <li>
            <h3>{s.phase0.title}</h3>
            <ul>
              {s.phase0.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </li>
          <li>
            <h3>{s.phase1.title}</h3>
            <ul>
              {s.phase1.days[0]?.agenda.map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ul>
          </li>
          <li>
            <h3>{s.phase2.title}</h3>
            <ul>
              {s.phase2.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </li>
        </ol>
        <ul className="esi-head-lead__rules">
          {c.rules.map((rule) => (
            <li key={rule}>{rule}</li>
          ))}
        </ul>
        <p className="esi-head-lead__legal-links">
          <Link href="/legal/terms">Terms</Link>
          {" · "}
          <Link href="/legal/head-lead-agreement">Head Lead contract</Link>
          {" · "}
          <Link href="/beta">Join paid beta</Link>
        </p>
      </section>

      <section className="esi-head-lead__section esi-head-lead__close" aria-labelledby="apply-heading">
        <h2 id="apply-heading" className="esi-careers-roles__title">
          Apply
        </h2>
        <p className="esi-head-lead__lede">
          Book a screening slot, tell us who you can reach, and submit. We send the payment
          agreement after screening — you sign before we provision.
        </p>
        <HeadLeadApplyForm schedulerConfigured={schedulerConfigured} />
      </section>
    </>
  );
}
