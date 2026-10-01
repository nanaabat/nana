"use client";

import { useCallback, useEffect, useState } from "react";
import { AdminDoudCampusRoster } from "@/components/admin/AdminDoudCampusRoster";
import type { CampusCohortRecord, CampusLearningNoteRecord } from "@/lib/db/doud-campus-cohorts";
import {
  CAMPUS_COHORT_MONTHS,
  type CampusProgramMonth,
} from "@/lib/doud-campus/placement";
import { DOUD_CAMPUS_DAY_PAIRS, DOUD_CAMPUS_TIMES } from "@/lib/doud-campus/program";
import { DOUD_CAMPUS_TOWNS } from "@/lib/doud-campus/schools";
import type { CampusRosterPerson } from "@/lib/doud-campus/roster";
import styles from "./AdminDoudCampusGroups.module.css";

type DeskPayload = {
  missing?: boolean;
  cohorts?: CampusCohortRecord[];
  notes?: CampusLearningNoteRecord[];
  message?: string;
  error?: string;
};

export function AdminDoudCampusDesk({ people }: { people: CampusRosterPerson[] }) {
  const [cohorts, setCohorts] = useState<CampusCohortRecord[]>([]);
  const [notes, setNotes] = useState<CampusLearningNoteRecord[]>([]);
  const [missing, setMissing] = useState(false);
  const [month, setMonth] = useState<CampusProgramMonth>(1);
  const [name, setName] = useState("");
  const [townId, setTownId] = useState("boston");
  const [dayPair, setDayPair] = useState("tue_thu");
  const [timeOfDay, setTimeOfDay] = useState("h1800");
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/doud-campus/cohorts", { credentials: "include" });
    const data = (await res.json().catch(() => ({}))) as DeskPayload;
    if (!res.ok) {
      setStatus(data.message || data.error || "Could not load cohorts");
      return;
    }
    setMissing(Boolean(data.missing));
    setCohorts(data.cohorts ?? []);
    setNotes(data.notes ?? []);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function post(body: Record<string, unknown>, okText?: string): Promise<boolean> {
    setBusy(true);
    setStatus(null);
    try {
      const res = await fetch("/api/admin/doud-campus/cohorts", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = (await res.json().catch(() => ({}))) as DeskPayload;
      if (!res.ok) throw new Error(data.message || data.error || "Could not update cohort");
      if (okText) setStatus(okText);
      await load();
      return true;
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not update cohort");
      return false;
    } finally {
      setBusy(false);
    }
  }

  const visible = cohorts.filter((cohort) => cohort.programMonth === month);

  return (
    <>
      <section className={styles.desk} aria-labelledby="campus-cohorts-title">
        <h3 id="campus-cohorts-title">Cohorts</h3>
        <p>
          Month 1 stays in one city. Month 2 mixes cities. Month 3 follows the signals you saved on
          each person: showing up, making, stuck, or quiet. Lock a cohort when the room is set. The
          program pauses the week of Oct 12, Nov 23, and Dec 7.
        </p>
        {missing ? (
          <p className={styles.status}>
            Cohort tables are not on this database yet. Apply migration 20261001184500_doud_campus_cohorts.sql.
          </p>
        ) : null}
        <div className={styles.filters}>
          {CAMPUS_COHORT_MONTHS.map((item) => (
            <button
              key={`shuffle-${item.month}`}
              type="button"
              disabled={busy}
              onClick={() => {
                if (
                  !window.confirm(
                    `Shuffle ${item.label}? Locked cohorts stay put. Everyone else is placed again. Use the menus next to a name if someone lands in the wrong room.`,
                  )
                ) {
                  return;
                }
                void post(
                  { action: "shuffle", programMonth: item.month },
                  `${item.label} shuffled.`,
                );
              }}
            >
              Shuffle {item.label}
            </button>
          ))}
        </div>
        <div className={styles.filters}>
          {CAMPUS_COHORT_MONTHS.map((item) => (
            <button
              key={item.month}
              type="button"
              className={styles.ghost}
              aria-pressed={month === item.month}
              onClick={() => setMonth(item.month)}
            >
              {item.label}
            </button>
          ))}
        </div>
        <form
          className={styles.row}
          onSubmit={(event) => {
            event.preventDefault();
            void post(
              {
                action: "create",
                name,
                programMonth: month,
                townId: month === 1 ? townId : null,
                dayPair,
                timeOfDay,
              },
              "Cohort added. Its lounge chain is ready.",
            ).then((ok) => {
              if (ok) setName("");
            });
          }}
        >
          <label>
            <span className="sr-only">Cohort name</span>
            <input
              value={name}
              maxLength={80}
              placeholder="Cohort name"
              onChange={(event) => setName(event.target.value)}
            />
          </label>
          {month === 1 ? (
            <label>
              <span className="sr-only">City</span>
              <select value={townId} onChange={(event) => setTownId(event.target.value)}>
                {DOUD_CAMPUS_TOWNS.map((town) => (
                  <option key={town.id} value={town.id}>
                    {town.label}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          <label>
            <span className="sr-only">Days</span>
            <select value={dayPair} onChange={(event) => setDayPair(event.target.value)}>
              {DOUD_CAMPUS_DAY_PAIRS.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="sr-only">Hour</span>
            <select value={timeOfDay} onChange={(event) => setTimeOfDay(event.target.value)}>
              {DOUD_CAMPUS_TIMES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.band}, {item.label}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" disabled={busy || name.trim().length < 2}>
            Add cohort
          </button>
        </form>
        {status ? <p className={styles.status}>{status}</p> : null}
        {visible.length === 0 ? <p>No cohorts for this month yet.</p> : null}
        <ul className={styles.list}>
          {visible.map((cohort) => (
            <li key={cohort.id} className={styles.card}>
              <strong>
                {cohort.name} <span className={styles.nameNote}>{cohort.fillLabel}</span>
              </strong>
              <p className={styles.meta}>
                {cohort.timeLabel}
                {cohort.mix === "same_town" ? ` · ${cohort.townLabel}` : " · cities can mix"}
                {cohort.status === "locked" ? " · locked" : ""}
              </p>
              {cohort.townSummary ? <p className={styles.meta}>{cohort.townSummary}</p> : null}
              <ul className={styles.members}>
                {cohort.members.map((member) => (
                  <li key={member.signupId}>
                    <span>
                      {member.name} <span className={styles.memberEmail}>{member.schoolName}</span>
                    </span>
                    <button
                      type="button"
                      className={styles.ghost}
                      disabled={busy}
                      onClick={() =>
                        void post({ action: "unplace", cohortId: cohort.id, signupId: member.signupId })
                      }
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                className={styles.ghost}
                disabled={busy}
                onClick={() =>
                  void post({
                    action: "lock",
                    cohortId: cohort.id,
                    status: cohort.status === "locked" ? "forming" : "locked",
                  })
                }
              >
                {cohort.status === "locked" ? "Unlock" : "Lock cohort"}
              </button>
            </li>
          ))}
        </ul>
      </section>
      <AdminDoudCampusRoster
        people={people}
        cohorts={cohorts}
        notes={notes}
        month={month}
        busy={busy}
        onPlace={async (signupId, programMonth, cohortId) => {
          const current = cohorts.find(
            (cohort) =>
              cohort.programMonth === programMonth &&
              cohort.members.some((member) => member.signupId === signupId),
          );
          if (!cohortId) {
            if (!current) return;
            await post({ action: "unplace", cohortId: current.id, signupId });
            return;
          }
          await post({ action: "place", cohortId, signupId, force: true });
        }}
        onNote={async (signupId, signal, body) => {
          await post({ action: "note", signupId, signal, body }, "Saved.");
        }}
      />
    </>
  );
}
