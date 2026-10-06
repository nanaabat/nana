"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { LegalSheet } from "@/components/legal/LegalSheet";
import type { CustomerTeamView } from "@/lib/db/customer-teams";
import { teamChainInboxHref } from "@/lib/projects/line";
import "@/app/legal-sheet.css";

type Company = {
  id: string;
  name: string;
  emailDomain: string;
  ssoIssuer: string | null;
  ssoClientId: string | null;
  seatCount: number;
  directoryToken: string | null;
  role: "billing" | "admin";
};

type Paid = { plan: string; seats: number } | null;

type Allowance = {
  doud: boolean;
  seats: number;
  storageBytes: number;
  storageUsed: number;
  geometryBuilds: number;
  geometryUsed: number;
  overagePendingCents?: number;
};

type Ready = {
  team: CustomerTeamView | null;
  teams: CustomerTeamView[];
  enterprise: Company | null;
  paid: Paid;
  allowance: Allowance | null;
};

type Load = { state: "loading" } | ({ state: "ready" } & Ready) | { state: "error"; message: string };

async function readAccount(): Promise<Ready> {
  const res = await fetch("/api/account/team", { cache: "no-store" });
  const data = (await res.json()) as Ready & { error?: string };
  if (!res.ok) throw new Error(data.error || "Could not load the team.");
  return {
    team: data.team ?? null,
    teams: data.teams ?? (data.team ? [data.team] : []),
    enterprise: data.enterprise ?? null,
    paid: data.paid ?? null,
    allowance: data.allowance ?? null,
  };
}

export function TeamOnboarding({ privacy }: { privacy: ReactNode }) {
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [name, setName] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [domain, setDomain] = useState("");
  const [invite, setInvite] = useState("");
  const [subline, setSubline] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sheet, setSheet] = useState<"person" | "company" | null>(null);
  const [privacyRead, setPrivacyRead] = useState(false);
  const closeSheet = useCallback(() => setSheet(null), []);
  const markPrivacyRead = useCallback(() => setPrivacyRead(true), []);

  useEffect(() => {
    let dead = false;
    void (async () => {
      try {
        const ready = await readAccount();
        if (!dead) setLoad({ state: "ready", ...ready });
      } catch (err) {
        if (!dead) setLoad({ state: "error", message: err instanceof Error ? err.message : "Could not load the team." });
      }
    })();
    return () => {
      dead = true;
    };
  }, []);

  async function reload() {
    setLoad({ state: "ready", ...(await readAccount()) });
  }

  async function openSubline(name: string) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/messages", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ kind: "studio", name }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Could not open a subline.");
      setSubline("");
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not open a subline.");
    } finally {
      setBusy(false);
    }
  }

  async function runMemoryConsent(grant: boolean) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/account/memory", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ consent: grant ? "grant" : "revoke" }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Could not save training consent.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save training consent.");
    } finally {
      setBusy(false);
    }
  }

  async function run(body: Record<string, unknown>) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/account/team", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Could not update the team.");
      setInvite("");
      setSubline("");
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update the team.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="esi-dash">
      <header className="esi-dash__head">
        <h1 className="esi-dash__title">Team</h1>
        <p className="esi-dash__lede">
          Seats come from the invoice. A company can hold several teams on that same invoice, and a person can sit on more than one of them.
        </p>
      </header>

      {load.state === "ready" && load.allowance && load.allowance.seats > 0 ? (
        <section className="esi-dash__card">
          <h2 className="esi-dash__card-title">Included with each seat</h2>
          <p className="esi-dash__card-body">
            Doud, {Math.round(load.allowance.storageBytes / 1024 / 1024 / 1024)} GB of storage, and {load.allowance.geometryBuilds} geometry builds this month.
            Used storage includes files already in team vaults: {Math.round(load.allowance.storageUsed / 1024 / 1024)} MB. Geometry builds {load.allowance.geometryUsed}.
            Past that pool, extra storage is $0.20 per GiB and each extra geometry build is $0.10, added to the invoice. The write still goes through.
            {load.allowance.overagePendingCents
              ? ` Overage waiting on the invoice: $${(load.allowance.overagePendingCents / 100).toFixed(2)}.`
              : ""}
            Vault, II.I, and Doud record the action only. Line text stays encrypted and is not copied into memory or training.
          </p>
          <p className="esi-dash__card-body">
            A copy of the shape is made only after you say yes. If you are on a company seat, the company must say yes too.
            {privacyRead ? " Privacy read." : " Open the policy and scroll to the end first."}
          </p>
          <button className="esi-dash__btn" type="button" onClick={() => setSheet("person")}>
            Read the privacy policy
          </button>
          <button
            className="esi-dash__btn"
            type="button"
            disabled={busy || !privacyRead}
            onClick={() => void runMemoryConsent(true)}
          >
            Allow training on my work
          </button>
          <button className="esi-dash__btn" type="button" disabled={busy} onClick={() => void runMemoryConsent(false)}>
            Stop training on my work
          </button>
          {load.enterprise || load.team?.role === "owner" ? (
            <>
              <button
                className="esi-dash__btn"
                type="button"
                disabled={busy || !privacyRead}
                onClick={() => void run({ action: "org-training", allow: true })}
              >
                Allow shape copies for this company
              </button>
              <button
                className="esi-dash__btn"
                type="button"
                disabled={busy}
                onClick={() => void run({ action: "org-training", allow: false })}
              >
                Stop shape copies for this company
              </button>
            </>
          ) : null}
        </section>
      ) : null}

      {load.state === "loading" ? <p className="esi-dash__lede">Loading the team.</p> : null}
      {load.state === "error" ? <p className="esi-dash__lede">{load.message}</p> : null}
      {error ? <p className="esi-dash__lede">{error}</p> : null}

      {load.state === "ready" && !load.paid && !load.team ? (
        <section className="esi-dash__card">
          <h2 className="esi-dash__card-title">Paid team plan</h2>
          <p className="esi-dash__card-body">
            The invoice sets the seat count. Open a team plan before creating the team.
          </p>
          <a className="esi-dash__link" href="/account/plan">Open plan</a>
        </section>
      ) : null}

      {load.state === "ready" && load.paid && !load.enterprise ? (
        <section className="esi-dash__card">
          <h2 className="esi-dash__card-title">Open a company</h2>
          <p className="esi-dash__card-body">
            One invoice for several teams. People on the company can sit on more than one team. The billing admin does not have to own each team.
          </p>
          <form
            className="esi-team-form"
            onSubmit={(event) => {
              event.preventDefault();
              void run({ action: "company", name: companyName, domain });
            }}
          >
            <label>
              Company name
              <input value={companyName} onChange={(event) => setCompanyName(event.target.value)} required />
            </label>
            <label>
              Email domain
              <input value={domain} placeholder="fomrfamr.com" onChange={(event) => setDomain(event.target.value)} required />
            </label>
            <button className="esi-dash__btn esi-dash__btn--accent" type="submit" disabled={busy}>
              Open company
            </button>
          </form>
        </section>
      ) : null}

      {load.state === "ready" && load.paid && !load.team ? (
        <section className="esi-dash__card">
          <h2 className="esi-dash__card-title">Open the team</h2>
          <p className="esi-dash__card-body">The invoice covers {load.paid.seats} seats. Vaults are not billed.</p>
          <form
            className="esi-team-form"
            onSubmit={(event) => {
              event.preventDefault();
              void run({ action: "create", name, enterprise: Boolean(load.enterprise) });
            }}
          >
            <label>
              Team name
              <input value={name} placeholder="FomrFamr" onChange={(event) => setName(event.target.value)} required />
            </label>
            <button className="esi-dash__btn esi-dash__btn--accent" type="submit" disabled={busy}>
              Create team
            </button>
          </form>
        </section>
      ) : null}

      {load.state === "ready" && load.team ? (
        <TeamHome
          team={load.team}
          enterprise={load.enterprise}
          busy={busy}
          invite={invite}
          subline={subline}
          setInvite={setInvite}
          setSubline={setSubline}
          run={run}
          openSubline={openSubline}
        />
      ) : null}
      <LegalSheet title="Privacy Policy" open={sheet === "person"} onClose={closeSheet} onRead={markPrivacyRead}>
        {privacy}
      </LegalSheet>
    </div>
  );
}

function TeamHome({
  team,
  enterprise,
  busy,
  invite,
  subline,
  setInvite,
  setSubline,
  run,
  openSubline,
}: {
  team: CustomerTeamView;
  enterprise: Company | null;
  busy: boolean;
  invite: string;
  subline: string;
  setInvite: (value: string) => void;
  setSubline: (value: string) => void;
  run: (body: Record<string, unknown>) => Promise<void>;
  openSubline: (name: string) => Promise<void>;
}) {
  const invited = team.youStatus === "invited";
  const canManage = team.role === "owner" || Boolean(enterprise);
  const used = team.members.filter((member) => member.status === "active" || member.status === "invited").length;
  const [seatDraft, setSeatDraft] = useState(String(team.seatCount));
  const [issuer, setIssuer] = useState(enterprise?.ssoIssuer || "");
  const [clientId, setClientId] = useState(enterprise?.ssoClientId || "");
  const [clientSecret, setClientSecret] = useState("");
  const [roster, setRoster] = useState("");
  const [nextTeam, setNextTeam] = useState("");
  const [companySeats, setCompanySeats] = useState(String(enterprise?.seatCount || team.seatCount));

  useEffect(() => {
    setSeatDraft(String(team.seatCount));
  }, [team.seatCount]);

  return (
    <div className="esi-dash__grid">
      <section className="esi-dash__card">
        <p className="esi-dash__card-kicker">{invited ? "Seat waiting" : `${used} of ${team.seatCount} seats`}</p>
        <h2 className="esi-dash__card-title">{team.name}</h2>
        <ul className="esi-team-people">
          {team.members.map((member) => (
            <li key={member.id}>
              <span>{member.email}</span>
              <span>
                {member.role === "owner" ? "Owner" : "Seat"}, {member.status === "active" ? "in" : "invited"}
                {canManage && member.role !== "owner" ? (
                  <>
                    {" "}
                    <button type="button" className="esi-dash__btn" disabled={busy} onClick={() => void run({ action: "remove", email: member.email, teamId: team.id })}>
                      Remove
                    </button>
                    {member.status === "active" ? (
                      <button type="button" className="esi-dash__btn" disabled={busy} onClick={() => void run({ action: "transfer", email: member.email, teamId: team.id })}>
                        Hand off
                      </button>
                    ) : null}
                  </>
                ) : null}
              </span>
            </li>
          ))}
        </ul>
        {invited ? (
          <button className="esi-dash__btn esi-dash__btn--accent" type="button" disabled={busy} onClick={() => void run({ action: "accept" })}>
            Take this seat
          </button>
        ) : null}
        {team.role !== "owner" && !invited ? (
          <button className="esi-dash__btn" type="button" disabled={busy} onClick={() => void run({ action: "leave", teamId: team.id })}>
            Leave team
          </button>
        ) : null}
        {canManage ? (
          <form
            className="esi-team-form"
            onSubmit={(event) => {
              event.preventDefault();
              void run({ action: "seats", seatCount: Number(seatDraft), teamId: team.id });
            }}
          >
            <label>
              Seats on the bill
              <input
                type="number"
                min={used}
                max={200}
                value={seatDraft}
                onChange={(event) => setSeatDraft(event.target.value)}
                required
              />
            </label>
            <button className="esi-dash__btn" type="submit" disabled={busy}>
              Save seats
            </button>
          </form>
        ) : null}
        {canManage ? (
          <form
            className="esi-team-form"
            onSubmit={(event) => {
              event.preventDefault();
              void run({ action: "invite", email: invite, teamId: team.id });
            }}
          >
            <label>
              Invite by email
              <input type="email" value={invite} onChange={(event) => setInvite(event.target.value)} required />
            </label>
            <button className="esi-dash__btn" type="submit" disabled={busy}>
              Invite
            </button>
          </form>
        ) : null}
      </section>

      {invited ? null : (
      <section className="esi-dash__card">
        <h2 className="esi-dash__card-title">Vaults</h2>
        <p className="esi-dash__card-body">Unlimited. Attach one you own, then share it with the seats.</p>
        <ul className="esi-team-people">
          {team.vaults.map((vault) => (
            <li key={vault.id}>
              <span>{vault.title}</span>
              {team.role === "owner" ? (
                <span className="esi-team-vault-actions">
                  {vault.teamId === team.id ? (
                    <button type="button" className="esi-dash__btn" disabled={busy} onClick={() => void run({ action: "share", projectId: vault.id })}>
                      Share seats
                    </button>
                  ) : (
                    <button type="button" className="esi-dash__btn" disabled={busy} onClick={() => void run({ action: "attach", projectId: vault.id })}>
                      Attach
                    </button>
                  )}
                </span>
              ) : (
                <span>{vault.teamId === team.id ? "On the team" : "Yours"}</span>
              )}
            </li>
          ))}
        </ul>
      </section>
      )}

      <section className="esi-dash__card esi-dash__card--wide esi-team-line-card">
        <h2 className="esi-dash__card-title">Team Line</h2>
        <p className="esi-dash__card-body">
          One line, many sublines. They open in Line, in Chains, on the same thread API as every other room.
        </p>
        {invited ? (
          <p className="esi-dash__card-body">Accept the seat before opening Team Line.</p>
        ) : (
          <ul className="esi-team-people">
            {team.lines.map((line) => (
              <li key={line.id}>
                <span>{line.name}</span>
                <a className="esi-dash__link" href={teamChainInboxHref(line.threadId)}>
                  Open
                </a>
              </li>
            ))}
          </ul>
        )}
        {canManage ? (
          <form
            className="esi-team-form"
            onSubmit={(event) => {
              event.preventDefault();
              void openSubline(subline);
            }}
          >
            <label>
              New subline
              <input value={subline} onChange={(event) => setSubline(event.target.value)} required />
            </label>
            <button className="esi-dash__btn" type="submit" disabled={busy}>
              Open subline
            </button>
          </form>
        ) : null}
      </section>

      {enterprise ? (
        <section className="esi-dash__card esi-team-line-card">
          <h2 className="esi-dash__card-title">{enterprise.name}</h2>
          <p className="esi-dash__card-body">
            Company invoice, {enterprise.seatCount} seats, @{enterprise.emailDomain}. Billing admin can manage teams without owning each one.
          </p>
          <form
            className="esi-team-form"
            onSubmit={(event) => {
              event.preventDefault();
              void run({ action: "company-seats", seatCount: Number(companySeats) });
            }}
          >
            <label>
              Seats on the company invoice
              <input
                type="number"
                min={1}
                max={200}
                value={companySeats}
                onChange={(event) => setCompanySeats(event.target.value)}
                required
              />
            </label>
            <button className="esi-dash__btn" type="submit" disabled={busy}>
              Update invoice
            </button>
          </form>
          {!team.enterpriseId ? (
            <button className="esi-dash__btn" type="button" disabled={busy} onClick={() => void run({ action: "adopt", teamId: team.id })}>
              Bring this team into the company
            </button>
          ) : null}
          <form
            className="esi-team-form"
            onSubmit={(event) => {
              event.preventDefault();
              void run({ action: "create", name: nextTeam, enterprise: true, seatCount: enterprise.seatCount });
            }}
          >
            <label>
              Another team
              <input value={nextTeam} onChange={(event) => setNextTeam(event.target.value)} required />
            </label>
            <button className="esi-dash__btn" type="submit" disabled={busy}>Open team</button>
          </form>
          <form
            className="esi-team-form"
            onSubmit={(event) => {
              event.preventDefault();
              void run({ action: "signin", ssoIssuer: issuer, ssoClientId: clientId, ssoClientSecret: clientSecret });
            }}
          >
            <label>
              Company sign-in issuer
              <input value={issuer} placeholder="https://login.example.com" onChange={(event) => setIssuer(event.target.value)} />
            </label>
            <label>
              Client id
              <input value={clientId} onChange={(event) => setClientId(event.target.value)} />
            </label>
            <label>
              Client secret
              <input
                type="password"
                value={clientSecret}
                placeholder="Leave blank to keep the saved secret"
                onChange={(event) => setClientSecret(event.target.value)}
                autoComplete="off"
              />
            </label>
            <button className="esi-dash__btn" type="submit" disabled={busy}>Save sign-in</button>
          </form>
          {enterprise.ssoIssuer && enterprise.ssoClientId ? (
            <a className="esi-dash__link" href="/api/account/enterprise/sso/start">Sign in with the company</a>
          ) : null}
          <p className="esi-dash__card-body">
            Directory groups, managers, and licenses sync at /api/account/enterprise/scim/Groups and /api/account/enterprise/scim/Users with the directory token.
          </p>
          <form
            className="esi-team-form"
            onSubmit={(event) => {
              event.preventDefault();
              void run({ action: "directory", teamId: team.id, emails: roster });
            }}
          >
            <label>
              Directory roster
              <textarea value={roster} placeholder="one email per line" onChange={(event) => setRoster(event.target.value)} rows={4} />
            </label>
            <button className="esi-dash__btn" type="submit" disabled={busy}>Sync roster</button>
          </form>
          {enterprise.directoryToken ? (
            <p className="esi-dash__card-body">Directory token: {enterprise.directoryToken}</p>
          ) : null}
          <a className="esi-dash__link" href="/api/account/enterprise/audit">Download audit</a>
        </section>
      ) : null}
    </div>
  );
}
