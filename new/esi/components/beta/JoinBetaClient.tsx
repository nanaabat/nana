"use client";

import { useCallback, useMemo, useState } from "react";
import {
  BetaIntroScheduler,
  type IntroBooking,
} from "@/components/pricing/BetaIntroScheduler";
import { PhoneCountryInput } from "@/components/beta/PhoneCountryInput";
import {
  betaMemberCommitment,
  buildTestWindowOptions,
  formatTestWindow,
  headLeadJoinCommitment,
  joinBetaProgram as copy,
  joinBetaRoleDetails,
  WEEKDAY_LABELS,
  type JoinBetaRole,
  type TestWindow,
} from "@/lib/beta/join-beta-program";
import { joinBetaSlotsUrl } from "@/lib/beta/join-beta-slots";
import { composeE164, isValidPhoneParts } from "@/lib/phone/country-codes";

type Props = {
  userEmail?: string | null;
  schedulerConfigured?: boolean;
};

function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

function windowKey(w: TestWindow): string {
  return `${w.weekday}-${w.hour}`;
}

export function JoinBetaClient({ userEmail, schedulerConfigured = true }: Props) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState(userEmail ?? "");
  const [phoneCountry, setPhoneCountry] = useState("US");
  const [phoneNational, setPhoneNational] = useState("");
  const [booking, setBooking] = useState<IntroBooking | null>(null);
  const [role, setRole] = useState<JoinBetaRole | null>(null);
  const [hoveredRole, setHoveredRole] = useState<JoinBetaRole | null>(null);
  const [testWindows, setTestWindows] = useState<TestWindow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const slotsUrl = useMemo(() => joinBetaSlotsUrl(), []);
  const testOptions = useMemo(() => buildTestWindowOptions(), []);
  const selectedKeys = useMemo(
    () => new Set(testWindows.map(windowKey)),
    [testWindows],
  );

  const emailValid = isValidEmail(email);
  const nameValid = name.trim().length > 0;
  const phoneValid = isValidPhoneParts(phoneCountry, phoneNational);
  const phoneE164 = composeE164(phoneCountry, phoneNational);
  const contactReady = nameValid && emailValid && phoneValid;
  const kickoffReady = contactReady && Boolean(booking);
  const roleReady = kickoffReady && role != null;
  const betaScheduleReady =
    role !== "beta" || testWindows.length >= 1;
  const canConfirm =
    roleReady &&
    betaScheduleReady &&
    schedulerConfigured &&
    !loading &&
    !submitted;

  const onBooked = useCallback((next: IntroBooking) => {
    setBooking(next);
    setError(null);
  }, []);

  const onClearBooking = useCallback(() => {
    setBooking(null);
  }, []);

  async function handleEmailChange(next: string) {
    if (booking && isValidEmail(email)) {
      await fetch("/api/beta/intro-book", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId: booking.id, email: email.trim().toLowerCase() }),
      }).catch(() => undefined);
    }
    setEmail(next);
    setBooking(null);
    setError(null);
  }

  function toggleWindow(w: TestWindow) {
    const key = windowKey(w);
    setTestWindows((prev) => {
      if (prev.some((p) => windowKey(p) === key)) {
        return prev.filter((p) => windowKey(p) !== key);
      }
      return [...prev, w].sort((a, b) => a.weekday - b.weekday || a.hour - b.hour);
    });
  }

  async function confirm(e: React.FormEvent) {
    e.preventDefault();
    if (!canConfirm || !booking || !role || !phoneE164) return;
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/beta/join-warm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim().toLowerCase(),
          phone: phoneE164,
          role,
          bookingId: booking.id,
          testWindows: role === "beta" ? testWindows : [],
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Could not save your commitment");
        return;
      }
      setSubmitted(true);
    } catch {
      setError("Network error. Try again.");
    } finally {
      setLoading(false);
    }
  }

  const commitment = role === "head_lead" ? headLeadJoinCommitment : betaMemberCommitment;
  const detailRole = hoveredRole ?? role;
  const detail = detailRole ? joinBetaRoleDetails[detailRole] : null;

  return (
    <div className="esi-beta-program esi-join-beta">
      <div className="esi-careers-hero-grid">
        <div className="esi-careers-hero-grid__copy">
          <p className="esi-beta-program__kicker">{copy.kicker}</p>
          <h1 className="esi-careers-hero-grid__line">{copy.title}</h1>
          <p className="esi-careers-hero-grid__body">{copy.lede}</p>
          {!submitted ? (
            <a href="#join" className="esi-careers-hero-grid__cta">
              {copy.applyCta}
              <span aria-hidden> →</span>
            </a>
          ) : null}
        </div>
        <div className="esi-careers-hero-grid__visual" aria-hidden>
          <div className="esi-careers-hero-grid__visual-frame">
            <p className="esi-careers-hero-grid__visual-caption">{copy.visualCaption}</p>
          </div>
        </div>
      </div>

      {submitted ? (
        <div className="esi-beta-program__success" role="status">
          <h2 className="esi-careers-roles__title">{copy.successTitle}</h2>
          <p className="esi-careers-hero-grid__body">
            {role === "beta"
              ? copy.successBodyBeta
              : role === "head_lead"
                ? copy.successBodyHeadLead
                : copy.successBody}
          </p>
        </div>
      ) : (
        <section id="join" className="esi-beta-program__apply" aria-labelledby="join-heading">
          <h2 id="join-heading" className="esi-careers-roles__title">
            Get started
          </h2>

          <form onSubmit={confirm} className="esi-beta-program__form">
            <div
              className={`esi-beta-program__step ${contactReady ? "is-complete" : "is-active"}`}
            >
              <div className="esi-beta-program__step-head">
                <span className="esi-beta-program__step-num">1</span>
                <div>
                  <p className="esi-beta-program__step-title">Who you are</p>
                </div>
              </div>
              <div className="esi-beta-program__step-body">
                <label className="esi-careers-field">
                  <span className="esi-careers-field__label">{copy.nameLabel}</span>
                  <input
                    className="esi-careers-field__input"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    autoComplete="name"
                    required
                  />
                </label>
                <label className="esi-careers-field">
                  <span className="esi-careers-field__label">{copy.emailLabel}</span>
                  <input
                    className="esi-careers-field__input"
                    type="email"
                    value={email}
                    onChange={(e) => void handleEmailChange(e.target.value)}
                    autoComplete="email"
                    required
                  />
                </label>
                <PhoneCountryInput
                  countryCode={phoneCountry}
                  nationalNumber={phoneNational}
                  onCountryChange={setPhoneCountry}
                  onNationalChange={setPhoneNational}
                  label={copy.phoneLabel}
                  hint={copy.phoneHint}
                  id="join-beta-phone"
                />
              </div>
            </div>

            <div
              className={`esi-beta-program__step ${
                !contactReady ? "is-pending" : kickoffReady ? "is-complete" : "is-active"
              }`}
            >
              <div className="esi-beta-program__step-head">
                <span className="esi-beta-program__step-num">2</span>
                <div>
                  <p className="esi-beta-program__step-title">{copy.kickoffTitle}</p>
                  <p className="esi-beta-program__step-lede">{copy.kickoffLede}</p>
                </div>
              </div>
              <div className="esi-beta-program__step-body">
                {!schedulerConfigured ? (
                  <p className="esi-beta-program__alert">
                    Scheduling is not set up on this environment yet.
                  </p>
                ) : !contactReady ? (
                  <p className="esi-beta-program__hint">
                    Enter your name, email, and mobile number first.
                  </p>
                ) : (
                  <BetaIntroScheduler
                    email={email.trim().toLowerCase()}
                    booking={booking}
                    onBooked={onBooked}
                    onClear={onClearBooking}
                    slotsUrl={slotsUrl}
                  />
                )}
              </div>
            </div>

            <div
              className={`esi-beta-program__step ${
                !kickoffReady ? "is-pending" : roleReady ? "is-complete" : "is-active"
              }`}
            >
              <div className="esi-beta-program__step-head">
                <span className="esi-beta-program__step-num">3</span>
                <div>
                  <p className="esi-beta-program__step-title">{copy.roleTitle}</p>
                  <p className="esi-beta-program__step-lede">{copy.roleLede}</p>
                </div>
              </div>
              <div className="esi-beta-program__step-body">
                {kickoffReady ? (
                  <div className="esi-join-beta__role-layout" onMouseLeave={() => setHoveredRole(null)}>
                    <div className="esi-join-beta__roles" role="radiogroup" aria-label="Path">
                      <button
                        type="button"
                        className={`esi-join-beta__role ${role === "beta" ? "is-selected" : ""}`}
                        onClick={() => setRole("beta")}
                        onMouseEnter={() => setHoveredRole("beta")}
                        onFocus={() => setHoveredRole("beta")}
                        aria-pressed={role === "beta"}
                      >
                        <strong>{copy.betaRoleTitle}</strong>
                        <span>{copy.betaRoleBody}</span>
                      </button>
                      <button
                        type="button"
                        className={`esi-join-beta__role ${role === "head_lead" ? "is-selected" : ""}`}
                        onClick={() => {
                          setRole("head_lead");
                          setTestWindows([]);
                        }}
                        onMouseEnter={() => setHoveredRole("head_lead")}
                        onFocus={() => setHoveredRole("head_lead")}
                        aria-pressed={role === "head_lead"}
                      >
                        <strong>{copy.headLeadRoleTitle}</strong>
                        <span>{copy.headLeadRoleBody}</span>
                      </button>
                    </div>
                    <aside
                      className={`esi-join-beta__role-detail ${detail ? "is-visible" : ""}`}
                      aria-live="polite"
                    >
                      {detail ? (
                        <>
                          <p className="esi-join-beta__role-detail-kicker">About this path</p>
                          <h3>{detail.title}</h3>
                          <ul>
                            {detail.points.map((point) => (
                              <li key={point}>{point}</li>
                            ))}
                          </ul>
                          <p className="esi-join-beta__role-detail-note">{detail.note}</p>
                        </>
                      ) : (
                        <p className="esi-join-beta__role-detail-empty">
                          Hover a path to see what you get, pay, and next steps.
                        </p>
                      )}
                    </aside>
                  </div>
                ) : (
                  <p className="esi-beta-program__hint">Book your kickoff hour first.</p>
                )}
              </div>
            </div>

            {role === "beta" ? (
              <div
                className={`esi-beta-program__step ${
                  !roleReady ? "is-pending" : betaScheduleReady ? "is-complete" : "is-active"
                }`}
              >
                <div className="esi-beta-program__step-head">
                  <span className="esi-beta-program__step-num">4</span>
                  <div>
                    <p className="esi-beta-program__step-title">{copy.betaTestTitle}</p>
                    <p className="esi-beta-program__step-lede">{copy.betaTestLede}</p>
                  </div>
                </div>
                <div className="esi-beta-program__step-body">
                  {[1, 2, 3, 4, 5].map((weekday) => (
                    <div key={weekday} className="esi-join-beta__day">
                      <p className="esi-beta-scheduler__day-label">{WEEKDAY_LABELS[weekday]}</p>
                      <ul className="esi-beta-scheduler__slots">
                        {testOptions
                          .filter((w) => w.weekday === weekday)
                          .map((w) => {
                            const selected = selectedKeys.has(windowKey(w));
                            const label = new Date(
                              Date.UTC(2020, 0, 1, w.hour, 0),
                            ).toLocaleTimeString("en-US", {
                              hour: "numeric",
                              minute: "2-digit",
                              timeZone: "UTC",
                            });
                            return (
                              <li key={windowKey(w)}>
                                <button
                                  type="button"
                                  className={`esi-beta-scheduler__slot esi-beta-scheduler__slot--time-only ${
                                    selected ? "is-selected" : ""
                                  }`}
                                  aria-pressed={selected}
                                  onClick={() => toggleWindow(w)}
                                >
                                  {label}
                                </button>
                              </li>
                            );
                          })}
                      </ul>
                    </div>
                  ))}
                  {testWindows.length > 0 ? (
                    <p className="esi-beta-program__hint">
                      Selected: {testWindows.map(formatTestWindow).join("; ")}
                    </p>
                  ) : null}
                </div>
              </div>
            ) : null}

            {roleReady && betaScheduleReady ? (
              <div className="esi-beta-program__step is-active">
                <div className="esi-beta-program__step-head">
                  <span className="esi-beta-program__step-num">
                    {role === "beta" ? "5" : "4"}
                  </span>
                  <div>
                    <p className="esi-beta-program__step-title">{copy.confirmTitle}</p>
                  </div>
                </div>
                <div className="esi-beta-program__step-body">
                  <div className="esi-join-beta__commitment">
                    <h3>{commitment.title}</h3>
                    <p>{commitment.summary}</p>
                    <ul>
                      {commitment.pledges.map((p) => (
                        <li key={p}>{p}</li>
                      ))}
                    </ul>
                    {"hoursNote" in commitment ? <p>{commitment.hoursNote}</p> : null}
                    {"priceNote" in commitment ? <p>{commitment.priceNote}</p> : null}
                    {"payNote" in commitment ? <p>{commitment.payNote}</p> : null}
                  </div>
                  {error ? (
                    <p className="esi-beta-program__error" role="alert">
                      {error}
                    </p>
                  ) : null}
                  <div className="esi-beta-program__submit-wrap">
                    <button
                      type="submit"
                      className="esi-careers-hero-grid__cta"
                      disabled={!canConfirm}
                    >
                      {loading
                        ? "Sending…"
                        : role === "beta"
                          ? copy.betaApplyCodeCta
                          : copy.confirmCta}
                      {!loading ? <span aria-hidden> →</span> : null}
                    </button>
                    {role === "beta" ? (
                      <p className="esi-beta-program__submit-hint">
                        This sends your commitment and applies for a beta code. After we accept you,
                        the code is emailed from admin@tryesi.com.
                      </p>
                    ) : null}
                  </div>
                </div>
              </div>
            ) : null}
          </form>
        </section>
      )}
    </div>
  );
}
