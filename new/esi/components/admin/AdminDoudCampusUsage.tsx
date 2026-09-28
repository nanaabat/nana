import Link from "next/link";
import { cohortFunnel, cohortGaps, readDoud } from "@/lib/doud-campus/usage-reading";
import type { CountRow, DoudCampusDoudUsage, DoudCampusUsageSummary } from "@/lib/doud-campus/usage-view";
import "@/app/admin-analytics.css";

function Counts({ rows }: { rows: CountRow[] }) {
  if (!rows.length) return <span className="esi-admin-campus__empty">None yet</span>;
  return (
    <ul className="esi-admin-campus__counts">
      {rows.map((row) => (
        <li key={row.label}>
          <span>{row.label}</span>
          <span>{row.count}</span>
        </li>
      ))}
    </ul>
  );
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="esi-admin-campus__stat">
      <p className="esi-admin-campus__stat-value">{value}</p>
      <p className="esi-admin-campus__stat-label">{label}</p>
    </div>
  );
}

function PersonCard({ doud }: { doud: DoudCampusDoudUsage }) {
  const reading = readDoud(doud);
  return (
    <article className="esi-admin__panel">
      <p className="esi-admin__panel-title">{doud.label}</p>
      <p className="esi-admin__lede">
        Last activity {doud.lastActive ? doud.lastActive.slice(0, 16).replace("T", " ") : "none yet"}
      </p>
      <p className="esi-admin-campus__reading">{reading.why}</p>
      <p className="esi-admin-campus__reading">Gap: {reading.gap}</p>
      <p className="esi-admin__lede">{reading.practice}</p>
      <div className="esi-admin-campus__stats">
        <Stat label="Chronicle moments" value={doud.chronicle.moments} />
        <Stat label="Echo Seals" value={doud.chronicle.seals} />
        <Stat label="Lands" value={doud.chronicle.lands} />
        <Stat label="History opens" value={doud.chronicle.historyOpens} />
        <Stat label="Forks" value={doud.chronicle.forks} />
        <Stat label="Merges" value={doud.chronicle.merges} />
        <Stat label="Compares" value={doud.chronicle.compares} />
        <Stat label="Vaults" value={doud.vaults.owned} />
        <Stat label="Vault opens" value={doud.vaults.opens} />
        <Stat label="Doud wakes" value={doud.doud.wakes} />
        <Stat label="Doud actions" value={doud.doud.actions} />
        <Stat label="Doud lessons" value={doud.doud.lessons} />
        <Stat label="Mist" value={doud.mist} />
        <Stat label="Trace" value={doud.trace} />
        <Stat label="Desk" value={doud.desk} />
      </div>
      <div className="esi-admin-campus__grid">
        <div>
          <p className="esi-admin-campus__kicker">II.I</p>
          <Counts
            rows={[
              { label: "Posts", count: doud.ii1.posts },
              { label: "Likes", count: doud.ii1.likes },
              { label: "Saves", count: doud.ii1.saves },
              { label: "Impressions", count: doud.ii1.impressions },
              { label: "More", count: doud.ii1.more },
              { label: "Less", count: doud.ii1.less },
              { label: "Lines", count: doud.ii1.lines },
              { label: "Line loves", count: doud.ii1.lineLoves },
            ].filter((row) => row.count > 0)}
          />
        </div>
        <div>
          <p className="esi-admin-campus__kicker">Commands</p>
          <Counts rows={doud.topCommands} />
        </div>
        <div>
          <p className="esi-admin-campus__kicker">Esi surfaces</p>
          <Counts rows={doud.esiTopSurfaces} />
        </div>
        <div>
          <p className="esi-admin-campus__kicker">Hosts</p>
          <Counts rows={doud.hosts} />
        </div>
      </div>
    </article>
  );
}

export function AdminDoudCampusUsage({
  data,
  showExperienceLink = false,
}: {
  data: DoudCampusUsageSummary;
  showExperienceLink?: boolean;
}) {
  const funnel = cohortFunnel(data);
  const gaps = cohortGaps(data);
  return (
    <div className="esi-admin-campus">
      <section className="esi-admin__panel esi-admin-campus__intro">
        <p className="esi-admin__panel-title">Usage only</p>
        {showExperienceLink ? (
          <p className="esi-admin__lede">
            <Link href="/doudcampus" className="esi-admin-campus__experience">
              Campus experience
            </Link>
          </p>
        ) : null}
        <p className="esi-admin__lede">
          {data.linked} linked accounts, {data.unlinked} signed up with no session yet. Events and Esi
          pages are the last {data.windowDays} days. Chronicle, Vaults, II.I, and geometry are everything
          stored. No names, emails, schools, or handles.
        </p>
        <p className="esi-admin__lede">
          Campus terms cover this collection. Setup does not ask a separate yes. Geometry index stores
          hashes, counts, commands, and vault refs. Mesh bytes stay in the vault.
        </p>
        <p className="esi-admin-campus__actions">
          <a className="esi-admin__refresh" href="/api/admin/doud-campus/sheet">
            Download sheet
          </a>
        </p>
        <p className="esi-admin__lede">
          The sheet opens in Excel and Google Sheets. One row per account, then the cohort funnel and gaps.
        </p>
      </section>

      <section className="esi-admin__panel">
        <p className="esi-admin__panel-title">How far they get</p>
        <p className="esi-admin__lede">
          Linked, then any use, a vault, a Chronicle moment, a Seal, and a Land. Counts only.
        </p>
        <div className="esi-admin-campus__scroll">
          <table className="esi-admin-campus__table">
            <thead>
              <tr>
                <th>Step</th>
                <th>Count</th>
                <th>Share</th>
                <th>Why</th>
              </tr>
            </thead>
            <tbody>
              {funnel.map((step) => (
                <tr key={step.step}>
                  <td>{step.step}</td>
                  <td>{step.count}</td>
                  <td>{step.share}</td>
                  <td>{step.why}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {gaps.length ? (
          <ul className="esi-admin-campus__gaps">
            {gaps.map((gap) => (
              <li key={gap.gap}>
                <span className="esi-admin-campus__reading">{gap.gap}</span>
                <span className="esi-admin__lede">{gap.why}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="esi-admin__lede">No cohort gap in these counts.</p>
        )}
      </section>

      <section className="esi-admin__panel">
        <p className="esi-admin__panel-title">What they use most</p>
        <div className="esi-admin-campus__grid">
          <div>
            <p className="esi-admin-campus__kicker">Commands</p>
            <Counts rows={data.liked.commands} />
          </div>
          <div>
            <p className="esi-admin-campus__kicker">Esi surfaces</p>
            <Counts rows={data.liked.surfaces} />
          </div>
          <div>
            <p className="esi-admin-campus__kicker">Hosts</p>
            <Counts rows={data.liked.hosts} />
          </div>
          <div>
            <p className="esi-admin-campus__kicker">Events</p>
            <Counts rows={data.liked.events} />
          </div>
        </div>
        <p className="esi-admin__lede">
          II.I taste signals: {data.liked.ii1More} more, {data.liked.ii1Less} less.
        </p>
      </section>

      <section className="esi-admin__panel">
        <p className="esi-admin__panel-title">Meet Doud</p>
        <p className="esi-admin__lede">
          {data.meet.bookings} confirmed times from campus accounts. Hours only, not who booked.
        </p>
        <Counts rows={data.meet.byHour} />
      </section>

      <section className="esi-admin__panel">
        <p className="esi-admin__panel-title">Geometry index</p>
        <div className="esi-admin-campus__stats">
          <Stat label="Latest index rows" value={data.geometry.indexed} />
          <Stat label="Vault objects" value={data.geometry.casObjects} />
          <Stat label="Vault bytes" value={data.geometry.casBytes} />
          <Stat label="GOS moments" value={data.geometry.gosMoments} />
        </div>
        {data.geometry.recent.length ? (
          <div className="esi-admin-campus__scroll">
            <table className="esi-admin-campus__table">
              <thead>
                <tr>
                  <th>Account</th>
                  <th>Kind</th>
                  <th>Host</th>
                  <th>Command</th>
                  <th>Hash</th>
                  <th>Bytes</th>
                  <th>Vault ref</th>
                  <th>When</th>
                </tr>
              </thead>
              <tbody>
                {data.geometry.recent.map((row, index) => (
                  <tr key={`${row.label}-${row.at}-${index}`}>
                    <td>{row.label}</td>
                    <td>{row.kind}</td>
                    <td>{row.host || "-"}</td>
                    <td>{row.command || "-"}</td>
                    <td>{row.hash || "-"}</td>
                    <td>{row.bytes ?? "-"}</td>
                    <td>{row.vaultRef || "-"}</td>
                    <td>{row.at.slice(0, 16).replace("T", " ")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="esi-admin__lede">No geometry index rows yet.</p>
        )}
      </section>

      <section className="esi-admin-campus__people" aria-labelledby="campus-douds">
        <h2 id="campus-douds" className="esi-admin__panel-title">
          Douds
        </h2>
        {data.douds.length ? (
          data.douds.map((doud) => <PersonCard key={doud.label} doud={doud} />)
        ) : (
          <p className="esi-admin__lede">No linked campus usage yet.</p>
        )}
      </section>
    </div>
  );
}
