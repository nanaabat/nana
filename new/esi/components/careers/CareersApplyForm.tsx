"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { readApiJson } from "@/lib/api/read-api-json";
import type { CareersRole } from "@/lib/careers/careers-content";
import { formatRoleMeta } from "@/lib/careers/careers";

type Props = {
  role: CareersRole;
};

type InterviewSlot = {
  startsAt: string;
  endsAt: string;
  label: string;
};

type HeldSlot = InterviewSlot & { id: string };

function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

function readQueryParam(key: string): string | null {
  if (typeof window === "undefined") return null;
  return new URLSearchParams(window.location.search).get(key);
}

export function CareersApplyForm({ role }: Props) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [linkedin, setLinkedin] = useState("");
  const [github, setGithub] = useState("");
  const [projectNote, setProjectNote] = useState("");
  const [visa, setVisa] = useState<"" | "yes" | "no">("");
  const [referral, setReferral] = useState("");
  const [gender, setGender] = useState("");
  const [veteran, setVeteran] = useState("");
  const [resume, setResume] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [applicationId, setApplicationId] = useState<string | null>(null);
  const [bookToken, setBookToken] = useState<string | null>(null);
  const [slots, setSlots] = useState<InterviewSlot[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [bookingBusy, setBookingBusy] = useState(false);
  const [held, setHeld] = useState<HeldSlot | null>(null);
  const [bookedLabel, setBookedLabel] = useState<string | null>(null);
  const [durationMinutes, setDurationMinutes] = useState(120);
  const [takenStarts, setTakenStarts] = useState<string[]>([]);

  const canSubmit =
    name.trim().length > 0 &&
    isValidEmail(email) &&
    projectNote.trim().length > 0 &&
    (visa === "yes" || visa === "no") &&
    resume !== null &&
    !loading &&
    !submitted;

  const loadSlots = useCallback(async () => {
    setSlotsLoading(true);
    try {
      const res = await fetch("/api/careers/interview-slots");
      const data = await res.json();
      if (res.ok) {
        const next = (data.slots as InterviewSlot[]) ?? [];
        setSlots(next);
        setTakenStarts((prev) => prev.filter((s) => next.some((slot) => slot.startsAt === s)));
        if (typeof data.durationMinutes === "number") {
          setDurationMinutes(data.durationMinutes);
        }
      }
    } catch {
      /* best-effort */
    } finally {
      setSlotsLoading(false);
    }
  }, []);

  useEffect(() => {
    const qId = readQueryParam("applicationId");
    const qEmail = readQueryParam("email");
    const qToken = readQueryParam("bookToken");
    if (qId && qEmail) {
      setApplicationId(qId);
      setEmail(qEmail);
      if (qToken) setBookToken(qToken);
      setSubmitted(true);
      void loadSlots();
    }
  }, [loadSlots]);

  useEffect(() => {
    if (submitted && applicationId && !bookedLabel) void loadSlots();
  }, [submitted, applicationId, bookedLabel, loadSlots]);

  // Drop taken times while the candidate is still choosing.
  useEffect(() => {
    if (!submitted || bookedLabel || held) return;
    const id = window.setInterval(() => {
      void loadSlots();
    }, 25_000);
    return () => window.clearInterval(id);
  }, [submitted, bookedLabel, held, loadSlots]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;

    setError(null);
    setLoading(true);

    try {
      const body = new FormData();
      body.set("roleSlug", role.slug);
      body.set("roleTitle", role.title);
      body.set("name", name.trim());
      body.set("email", email.trim().toLowerCase());
      body.set("linkedin", linkedin.trim());
      body.set("github", github.trim());
      body.set("projectNote", projectNote.trim());
      body.set("visa", visa);
      body.set("referral", referral.trim());
      body.set("gender", gender);
      body.set("veteran", veteran);
      if (resume) body.set("resume", resume);

      const res = await fetch("/api/careers/apply", { method: "POST", body });
      const parsed = await readApiJson<{
        error?: string;
        message?: string;
        applicationId?: string;
        bookToken?: string;
        earliestSlots?: InterviewSlot[];
      }>(res);
      if (!parsed.ok) {
        setError(parsed.error || "Could not submit application");
        return;
      }
      setApplicationId(
        typeof parsed.data.applicationId === "string" ? parsed.data.applicationId : null,
      );
      if (typeof parsed.data.bookToken === "string" && parsed.data.bookToken) {
        setBookToken(parsed.data.bookToken);
      }
      if (Array.isArray(parsed.data.earliestSlots) && parsed.data.earliestSlots.length) {
        setSlots(parsed.data.earliestSlots);
      }
      setSubmitted(true);
    } catch {
      setError(
        "Could not reach the server. Check your connection and try again — your application may already be saved.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function holdSlot(slot: InterviewSlot) {
    if (!email.trim() || takenStarts.includes(slot.startsAt)) return;
    setBookingBusy(true);
    setError(null);
    setTakenStarts((prev) =>
      prev.includes(slot.startsAt) ? prev : [...prev, slot.startsAt],
    );
    try {
      const res = await fetch("/api/beta/intro-book", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          startsAt: slot.startsAt,
          previousHoldId: held?.id || undefined,
          bookingKind: "careers_interview",
          durationMinutes,
        }),
      });
      const parsed = await readApiJson<{
        booking?: { id?: string; startsAt?: string; endsAt?: string };
        error?: string;
        message?: string;
      }>(res);
      if (!parsed.ok) {
        setError(
          parsed.error ||
            (parsed.status === 409
              ? "That time was just taken. Pick another slot."
              : "Could not reserve that time."),
        );
        setHeld(null);
        if (parsed.status !== 409) {
          setTakenStarts((prev) => prev.filter((s) => s !== slot.startsAt));
        }
        void loadSlots();
        return;
      }
      setHeld({
        id: parsed.data.booking?.id ?? "",
        startsAt: parsed.data.booking?.startsAt ?? slot.startsAt,
        endsAt: parsed.data.booking?.endsAt ?? slot.endsAt,
        label: slot.label,
      });
      setSlots((prev) => prev.filter((s) => s.startsAt !== slot.startsAt));
    } catch {
      setError("Could not reserve that interview time. Try again.");
      setTakenStarts((prev) => prev.filter((s) => s !== slot.startsAt));
    } finally {
      setBookingBusy(false);
    }
  }

  async function clearHold() {
    if (held?.id && email.trim()) {
      await fetch("/api/beta/intro-book", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookingId: held.id,
          email: email.trim().toLowerCase(),
        }),
      }).catch(() => undefined);
    }
    const released = held?.startsAt;
    setHeld(null);
    if (released) {
      setTakenStarts((prev) => prev.filter((s) => s !== released));
    }
    void loadSlots();
  }

  async function confirmHeldSlot() {
    if (!applicationId || !email.trim() || !held) return;
    setBookingBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/careers/interview-book", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          applicationId,
          email: email.trim().toLowerCase(),
          startsAt: held.startsAt,
          bookingId: held.id || undefined,
          bookToken: bookToken || undefined,
        }),
      });
      const parsed = await readApiJson<{ error?: string; message?: string }>(res);
      if (!parsed.ok) {
        setError(
          parsed.error ||
            (parsed.status === 409
              ? "That time was just taken. Pick another slot."
              : "Could not book that time. Try another."),
        );
        setHeld(null);
        void loadSlots();
        return;
      }
      setBookedLabel(held.label);
      setHeld(null);
      setSlots([]);
      setTakenStarts([]);
    } catch {
      setError("Could not book that interview. Try again.");
    } finally {
      setBookingBusy(false);
    }
  }

  const earliestHint = useMemo(() => slots.slice(0, 8), [slots]);

  if (submitted) {
    return (
      <div className="esi-careers-apply__success" role="status">
        <h1 className="esi-careers-apply__title">Thank you for your application</h1>
        <p>
          Thanks, {name.trim() || "there"}. We received your application for {role.title}. Check
          your email for a thank-you note with the earliest interview times.
        </p>

        <section id="schedule" className="esi-careers-apply__schedule" aria-labelledby="schedule-heading">
          <h2 id="schedule-heading" className="esi-careers-voluntary__title">
            Book your first interview (2 hours)
          </h2>
          {bookedLabel ? (
            <p>
              Booked for <strong>{bookedLabel} ET</strong>. A calendar invite with the Zoom link is
              on its way to your inbox.
            </p>
          ) : held ? (
            <>
              <p>
                Held for <strong>{held.label} ET</strong>. Confirm to lock it on our calendar, or
                choose a different time.
              </p>
              <div className="esi-careers-apply__slot-list">
                <button
                  type="button"
                  className="esi-careers-submit"
                  disabled={bookingBusy}
                  onClick={() => void confirmHeldSlot()}
                >
                  {bookingBusy ? "Confirming…" : "Confirm interview"}
                </button>
                <button
                  type="button"
                  className="esi-careers-role__apply-btn"
                  disabled={bookingBusy}
                  onClick={() => void clearHold()}
                >
                  Choose a different time
                </button>
              </div>
            </>
          ) : (
            <>
              <p>
                Pick a time to reserve it across our calendar, then confirm. If it expires or is
                taken, you will choose another.
              </p>
              {slotsLoading ? <p>Loading open times…</p> : null}
              {!slotsLoading && !earliestHint.length ? (
                <p>No open slots right now. Reply to the thank-you email and we will find a time.</p>
              ) : null}
              <ul className="esi-careers-apply__slot-list">
                {earliestHint.map((slot) => {
                  const taken = takenStarts.includes(slot.startsAt);
                  return (
                    <li key={slot.startsAt}>
                      <button
                        type="button"
                        className={`esi-careers-submit${taken ? " is-taken" : ""}`}
                        disabled={bookingBusy || taken}
                        onClick={() => void holdSlot(slot)}
                      >
                        {taken ? `${slot.label} ET · Taken` : `${slot.label} ET`}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
          {error ? (
            <p className="esi-careers-apply__error" role="alert">
              {error}
            </p>
          ) : null}
        </section>

        <Link href="/careers" className="esi-careers-role__apply-btn">
          Back to careers
        </Link>
      </div>
    );
  }

  return (
    <div className="esi-careers-apply">
      <header className="esi-careers-apply__header">
        <p className="esi-careers-apply__kicker">{role.title}</p>
        <p className="esi-careers-apply__meta">{formatRoleMeta(role)}</p>
        <h1 className="esi-careers-apply__title">Apply for this role</h1>
      </header>

      <form onSubmit={submit} className="esi-careers-apply__form">
        <label className="esi-careers-field">
          <span className="esi-careers-field__label">
            Name <span className="esi-careers-field__req">*</span>
          </span>
          <input
            className="esi-careers-field__input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoComplete="name"
            required
          />
        </label>

        <label className="esi-careers-field">
          <span className="esi-careers-field__label">
            Email <span className="esi-careers-field__req">*</span>
          </span>
          <input
            className="esi-careers-field__input"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="hello@world.com"
            autoComplete="email"
            required
          />
        </label>

        <div className="esi-careers-field">
          <span className="esi-careers-field__label">
            Resume <span className="esi-careers-field__req">*</span>
          </span>
          <label className="esi-careers-upload">
            <input
              type="file"
              accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              className="esi-careers-upload__input"
              required
              onChange={(e) => setResume(e.target.files?.[0] ?? null)}
            />
            <span className="esi-careers-upload__btn">Upload file</span>
            {resume ? <span className="esi-careers-upload__name">{resume.name}</span> : null}
          </label>
          <p className="esi-careers-voluntary__note">PDF, DOC, or DOCX · max 5 MB</p>
        </div>

        <label className="esi-careers-field">
          <span className="esi-careers-field__label">LinkedIn URL</span>
          <input
            className="esi-careers-field__input"
            type="url"
            value={linkedin}
            onChange={(e) => setLinkedin(e.target.value)}
            placeholder="https://"
          />
        </label>

        <label className="esi-careers-field">
          <span className="esi-careers-field__label">GitHub profile</span>
          <input
            className="esi-careers-field__input"
            type="url"
            value={github}
            onChange={(e) => setGithub(e.target.value)}
            placeholder="https://"
          />
        </label>

        <label className="esi-careers-field">
          <span className="esi-careers-field__label">
            Please write a short note on a project you&apos;re proud of{" "}
            <span className="esi-careers-field__req">*</span>
          </span>
          <textarea
            className="esi-careers-field__textarea"
            value={projectNote}
            onChange={(e) => setProjectNote(e.target.value)}
            rows={6}
            required
          />
        </label>

        <fieldset className="esi-careers-fieldset">
          <legend className="esi-careers-field__label">
            Will you now or in the future require visa sponsorship to work in the country where this
            position is located? <span className="esi-careers-field__req">*</span>
          </legend>
          <label className="esi-careers-radio">
            <input
              type="radio"
              name="visa"
              value="yes"
              checked={visa === "yes"}
              onChange={() => setVisa("yes")}
            />
            Yes
          </label>
          <label className="esi-careers-radio">
            <input
              type="radio"
              name="visa"
              value="no"
              checked={visa === "no"}
              onChange={() => setVisa("no")}
            />
            No
          </label>
        </fieldset>

        <section className="esi-careers-voluntary">
          <h2 className="esi-careers-voluntary__title">
            U.S. equal employment opportunity information
          </h2>
          <p className="esi-careers-voluntary__note">
            Completion is voluntary and will not subject you to adverse treatment.
          </p>
          <fieldset className="esi-careers-fieldset">
            <legend className="esi-careers-field__label">Gender</legend>
            {["Male", "Female", "Decline to self-identify"].map((option) => (
              <label key={option} className="esi-careers-radio">
                <input
                  type="radio"
                  name="gender"
                  value={option}
                  checked={gender === option}
                  onChange={() => setGender(option)}
                />
                {option}
              </label>
            ))}
          </fieldset>
        </section>

        <section className="esi-careers-voluntary">
          <h2 className="esi-careers-voluntary__title">Self-identification of veteran status</h2>
          <p className="esi-careers-voluntary__note">
            Completion is voluntary and will not subject you to adverse treatment.
          </p>
          <fieldset className="esi-careers-fieldset">
            <legend className="esi-careers-field__label">Veteran status</legend>
            {[
              "I identify as one or more classifications of protected veteran",
              "I am not a protected veteran",
              "I decline to self-identify for protected veteran status",
            ].map((option) => (
              <label key={option} className="esi-careers-radio">
                <input
                  type="radio"
                  name="veteran"
                  value={option}
                  checked={veteran === option}
                  onChange={() => setVeteran(option)}
                />
                {option}
              </label>
            ))}
          </fieldset>
        </section>

        <label className="esi-careers-field">
          <span className="esi-careers-field__label">
            Has someone at Esi referred you for this role? If so, include their email here
          </span>
          <input
            className="esi-careers-field__input"
            type="email"
            value={referral}
            onChange={(e) => setReferral(e.target.value)}
            placeholder="hello@world.com"
          />
        </label>

        {error ? (
          <p className="esi-careers-apply__error" role="alert">
            {error}
          </p>
        ) : null}

        <button type="submit" className="esi-careers-submit" disabled={!canSubmit}>
          {loading ? "Submitting…" : "Submit application"}
          {!loading ? <span aria-hidden> →</span> : null}
        </button>
      </form>
    </div>
  );
}
