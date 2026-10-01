"use client";

import { useMemo, useState } from "react";
import {
  placementMismatches,
  signalLabel,
  type CampusProgramMonth,
} from "@/lib/doud-campus/placement";
import { groupCampusRoster, type CampusRosterPerson } from "@/lib/doud-campus/roster";
import type { CampusCohortRecord, CampusLearningNoteRecord } from "@/lib/db/doud-campus-cohorts";
import styles from "./AdminDoudCampusGroups.module.css";

function signedUpLabel(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

export function AdminDoudCampusRoster({
  people,
  cohorts,
  notes,
  month,
  busy,
  onPlace,
  onNote,
}: {
  people: CampusRosterPerson[];
  cohorts: CampusCohortRecord[];
  notes: CampusLearningNoteRecord[];
  month: CampusProgramMonth;
  busy: boolean;
  onPlace: (signupId: string, month: CampusProgramMonth, cohortId: string) => Promise<void>;
  onNote: (signupId: string, signal: string, body: string) => Promise<void>;
}) {
  const [timeKey, setTimeKey] = useState("");
  const [unassignedOnly, setUnassignedOnly] = useState(false);
  const [drafts, setDrafts] = useState<Record<string, { signal: string; body: string }>>({});

  const monthCohorts = useMemo(
    () => cohorts.filter((cohort) => cohort.programMonth === month),
    [cohorts, month],
  );
  const placedInMonth = useMemo(() => {
    const map = new Map<string, string>();
    for (const cohort of monthCohorts) {
      for (const member of cohort.members) map.set(member.signupId, cohort.id);
    }
    return map;
  }, [monthCohorts]);
  const noteBySignup = useMemo(() => {
    const map = new Map<string, CampusLearningNoteRecord>();
    for (const note of notes) map.set(note.signupId, note);
    return map;
  }, [notes]);

  const visiblePeople = useMemo(() => {
    if (!unassignedOnly) return people;
    return people.filter((person) => !placedInMonth.has(person.id));
  }, [people, unassignedOnly, placedInMonth]);
  const timeOptions = useMemo(() => groupCampusRoster(visiblePeople).times, [visiblePeople]);
  const safeTime = timeOptions.some((option) => option.key === timeKey) ? timeKey : "";
  const view = useMemo(
    () => groupCampusRoster(visiblePeople, safeTime || null),
    [visiblePeople, safeTime],
  );

  function choicesFor(_person: CampusRosterPerson, programMonth: CampusProgramMonth, currentId: string) {
    return cohorts.filter((cohort) => {
      if (cohort.programMonth !== programMonth) return false;
      if (cohort.id === currentId) return true;
      if (cohort.status === "locked" || cohort.placed >= 20) return false;
      return true;
    });
  }

  function placedId(signupId: string, programMonth: CampusProgramMonth): string {
    return (
      cohorts.find(
        (cohort) =>
          cohort.programMonth === programMonth && cohort.members.some((member) => member.signupId === signupId),
      )?.id ?? ""
    );
  }

  return (
    <section className={styles.desk} aria-labelledby="campus-roster-title">
      <h3 id="campus-roster-title">Campus signups</h3>
      <p>
        {people.length} joined, grouped by school and then by the meeting time they picked. Shuffle
        builds the rooms. The three menus next to a name are the manual move, for month 1, month 2,
        and month 3, when a shuffle puts someone in the wrong room.
      </p>
      <div className={styles.filters}>
        <label>
          Meeting time
          <select value={safeTime} onChange={(event) => setTimeKey(event.target.value)}>
            <option value="">All times ({visiblePeople.length})</option>
            {timeOptions.map((option) => (
              <option key={option.key} value={option.key}>
                {option.label} ({option.count})
              </option>
            ))}
          </select>
        </label>
        <label className={styles.check}>
          <input
            type="checkbox"
            checked={unassignedOnly}
            onChange={(event) => setUnassignedOnly(event.target.checked)}
          />
          Unplaced this month
        </label>
      </div>
      {people.length === 0 ? <p>No one has joined Doud Campus yet.</p> : null}
      {people.length > 0 && view.towns.length === 0 ? <p>No signups match this filter.</p> : null}
      {view.towns.map((town) => (
        <div key={town.id} className={styles.town}>
          <h3>
            {town.label} ({town.count})
          </h3>
          {town.schools.map((school) => (
            <div key={school.schoolId} className={styles.school}>
              <h4>
                {school.schoolName} ({school.count})
              </h4>
              {school.clusters.map((cluster) => {
                const fitting = monthCohorts.filter(
                  (cohort) =>
                    cohort.timeKeys.includes(cluster.key) &&
                    cohort.status !== "locked" &&
                    cohort.placed < 20 &&
                    (month !== 1 || cohort.townId === town.id),
                );
                return (
                  <div key={cluster.key} className={styles.cluster}>
                    <div className={styles.clusterHead}>
                      <strong>
                        {cluster.label} ({cluster.people.length})
                      </strong>
                      <label>
                        <span className="sr-only">
                          Cohort for {school.schoolName}, {cluster.label}
                        </span>
                        <select
                          defaultValue=""
                          disabled={busy || fitting.length === 0}
                          onChange={(event) => {
                            const next = event.target.value;
                            event.currentTarget.value = "";
                            if (!next) return;
                            const cohort = monthCohorts.find((item) => item.id === next);
                            const room = cohort ? Math.max(0, 20 - cohort.placed) : 0;
                            const batch = cluster.people
                              .filter(
                                (person) =>
                                  !placedInMonth.has(person.id) &&
                                  cohort &&
                                  placementMismatches(cohort, person).length === 0,
                              )
                              .slice(0, room);
                            if (!batch.length || !cohort) return;
                            if (
                              !window.confirm(
                                `Place ${batch.length} in ${cohort.name}? The cohort has ${cohort.placed} people now.`,
                              )
                            ) {
                              return;
                            }
                            void (async () => {
                              for (const person of batch) await onPlace(person.id, month, next);
                            })();
                          }}
                        >
                          <option value="">
                            {fitting.length ? "Place this time in a cohort" : "No open cohort for this time"}
                          </option>
                          {fitting.map((cohort) => (
                            <option key={cohort.id} value={cohort.id}>
                              {cohort.name} ({cohort.fillLabel})
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                    {cluster.people.map((person) => {
                      const when = signedUpLabel(person.signedUp);
                      const note = noteBySignup.get(person.id);
                      const draft = drafts[person.id] ?? {
                        signal: note?.signal ?? "showing_up",
                        body: "",
                      };
                      return (
                        <article key={person.id} className={styles.person}>
                          <div className={styles.personHead}>
                            <strong>{person.name}</strong>
                            <div className={styles.monthPicks}>
                              {([1, 2, 3] as const).map((programMonth) => {
                                const currentId = placedId(person.id, programMonth);
                                const choices = choicesFor(person, programMonth, currentId);
                                return (
                                  <label key={programMonth}>
                                    Month {programMonth}
                                    <select
                                      aria-label={`Month ${programMonth} cohort for ${person.name}`}
                                      value={currentId}
                                      disabled={busy}
                                      onChange={(event) => void onPlace(person.id, programMonth, event.target.value)}
                                    >
                                      <option value="">Unplaced</option>
                                      {choices.map((cohort) => {
                                        const mismatch = placementMismatches(cohort, person)[0];
                                        return (
                                          <option key={cohort.id} value={cohort.id}>
                                            {cohort.name} ({cohort.fillLabel})
                                            {mismatch ? ` · ${mismatch}` : ""}
                                          </option>
                                        );
                                      })}
                                    </select>
                                  </label>
                                );
                              })}
                            </div>
                          </div>
                          <p className={styles.meta}>
                            {person.schoolName} · {person.levelLabel}
                            {person.major ? ` · ${person.major}` : ""}
                          </p>
                          <p className={styles.meta}>{person.primaryLabel}</p>
                          {person.rankLabels.length ? (
                            <p className={styles.ranks}>Also ranked: {person.rankLabels.join("; ")}</p>
                          ) : null}
                          <ul className={styles.facts}>
                            <li>{person.email}</li>
                            {person.googleEmail && person.googleEmail !== person.email ? (
                              <li>Google {person.googleEmail}</li>
                            ) : null}
                            {person.phone ? <li>{person.phone}</li> : null}
                            <li>{person.signedIn ? "Signed in" : "Not signed in yet"}</li>
                            <li>{person.firstMonth}</li>
                            {when ? <li>Joined {when}</li> : null}
                            {note ? (
                              <li>
                                {signalLabel(note.signal)}
                                {note.body ? `: ${note.body}` : ""}
                              </li>
                            ) : null}
                          </ul>
                          {person.tools.length ? <p className={styles.meta}>{person.tools.join(" · ")}</p> : null}
                          {person.handles.length ? (
                            <p className={styles.meta}>{person.handles.join(" · ")}</p>
                          ) : null}
                          <form
                            className={styles.row}
                            onSubmit={(event) => {
                              event.preventDefault();
                              void onNote(person.id, draft.signal, draft.body);
                            }}
                          >
                            <label>
                              <span className="sr-only">Signal for {person.name}</span>
                              <select
                                value={draft.signal}
                                onChange={(event) =>
                                  setDrafts((prev) => ({
                                    ...prev,
                                    [person.id]: { ...draft, signal: event.target.value },
                                  }))
                                }
                              >
                                <option value="showing_up">Showing up</option>
                                <option value="making">Making</option>
                                <option value="stuck">Stuck</option>
                                <option value="quiet">Quiet</option>
                                <option value="note">Note</option>
                              </select>
                            </label>
                            <label>
                              <span className="sr-only">Note for {person.name}</span>
                              <input
                                value={draft.body}
                                maxLength={500}
                                placeholder="What to remember for the next month"
                                onChange={(event) =>
                                  setDrafts((prev) => ({
                                    ...prev,
                                    [person.id]: { ...draft, body: event.target.value },
                                  }))
                                }
                              />
                            </label>
                            <button type="submit" disabled={busy}>
                              Save
                            </button>
                          </form>
                        </article>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      ))}
    </section>
  );
}
