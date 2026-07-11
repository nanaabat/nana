"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BetaToolsFields } from "@/components/beta/BetaToolsFields";
import { PhoneCountryInput } from "@/components/beta/PhoneCountryInput";
import {
  BetaIntroScheduler,
  type IntroBooking,
} from "@/components/pricing/BetaIntroScheduler";
import type { BetaCadSoftwareId, BetaVersioningToolId } from "@/lib/beta/design-tools";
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
import { readApiJson } from "@/lib/api/read-api-json";
import { composeE164, isValidPhoneParts } from "@/lib/phone/country-codes";
import { betaProgramCopy } from "@/lib/pricing/beta-program";
import { buildCheckoutPath } from "@/lib/pricing/tiers";

type Props = {
  userEmail?: string | null;
  schedulerConfigured?: boolean;
};

type InviteChoice = "yes" | "no" | null;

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
  const [previewRole, setPreviewRole] = useState<JoinBetaRole | null>(null);
  const [cadSoftwares, setCadSoftwares] = useState<BetaCadSoftwareId[]>([]);
  const [versioningTools, setVersioningTools] = useState<BetaVersioningToolId[]>([]);
  const [toolsOther, setToolsOther] = useState("");
  const [inviteChoice, setInviteChoice] = useState<InviteChoice>(null);
  const [inviteCode, setInviteCode] = useState("");
  const [testWindows, setTestWindows] = useState<TestWindow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const hoverClearTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const slotsUrl = useMemo(() => joinBetaSlotsUrl(), []);
  const testOptions = useMemo(() => buildTestWindowOptions(), []);
  const selectedKeys = useMemo(
    () => new Set(testWindows.map(windowKey)),
    [testWindows],
  );

  useEffect(() => {
    return () => {
      if (hoverClearTimer.current) clearTimeout(hoverClearTimer.current);
    };
  }, []);

  const emailValid = isValidEmail(email);
  const nameValid = name.trim().length > 0;
  const phoneValid = isValidPhoneParts(phoneCountry, phoneNational);
  const phoneE164 = composeE164(phoneCountry, phoneNational);
  const contactReady = nameValid && emailValid && phoneValid;
  const kickoffReady = contactReady && Boolean(booking);
  const roleReady = kickoffReady && role != null;
  const toolsReady = cadSoftwares.length > 0 && versioningTools.length > 0;
  const inviteReady =
    role === "head_lead" || inviteChoice === "no" || (inviteChoice === "yes" && inviteCode.trim().length >= 4);
  const betaScheduleReady = role !== "beta" || testWindows.length >= 1;
  const canConfirm =
    roleReady &&
    toolsReady &&
    inviteChoice !== "yes" &&
    (role === "head_lead" || inviteChoice === "no") &&
    betaScheduleReady &&
    schedulerConfigured &&
    !loading &&
    !submitted;

  const checkoutHref = useMemo(
    () => buildCheckoutPath({ invite: inviteCode.trim() || undefined }),
    [inviteCode],
  );
  const canCheckoutWithCode =
    inviteChoice === "yes" && inviteCode.trim().length >= 4 && !loading && !submitted;

  const detailRole = previewRole ?? role;
  const detail = detailRole ? joinBetaRoleDetails[detailRole] : null;

  function showRolePreview(next: JoinBetaRole) {
    if (hoverClearTimer.current) {
      clearTimeout(hoverClearTimer.current);
      hoverClearTimer.current = null;
    }
    setPreviewRole(next);
  }

  function scheduleClearPreview() {
    if (hoverClearTimer.current) clearTimeout(hoverClearTimer.current);
    hoverClearTimer.current = setTimeout(() => {
      setPreviewRole(null);
      hoverClearTimer.current = null;
    }, 160);
  }

  const onBooked = useCallback((next: IntroBooking) => {
    setBooking(next);
    setError(null);
  }, []);

  const onClearBooking = useCallback(() => {
    setBooking(null);
  }, []);

  async function handleEmailChange(next: string) {
    if (booking?.id && isValidEmail(email)) {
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

  function selectRole(next: JoinBetaRole) {
    setRole(next);
    setPreviewRole(next);
    if (next === "head_lead") {
      setTestWindows([]);
      setInviteChoice(null);
      setInviteCode("");
    }
  }

  async function confirm(e: React.FormEvent) {
    e.preventDefault();
    if (!canConfirm || !booking || !role || !phoneE164) return;
    setError(null);
    setLoading(true);

    const payload = {
      name: name.trim(),
      email: email.trim().toLowerCase(),
      phone: phoneE164,
      role,
      bookingId: booking.id || undefined,
      startsAt: booking.startsAt,
      testWindows: role === "beta" ? testWindows : [],
      cadSoftwares,
      versioningTools,
      toolsOther: toolsOther.trim() || undefined,
    };

    async function postOnce(): Promise<Response> {
      return fetch("/api/beta/join-warm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
    }

    try {
      // Refresh slot hold TTL before submit so a long form fill does not lose the seat.
      if (booking.startsAt && email.trim()) {
        await fetch("/api/beta/intro-book", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: email.trim().toLowerCase(),
            startsAt: booking.startsAt,
            previousHoldId: booking.id || undefined,
          }),
        }).catch(() => undefined);
      }

      let res: Response;
      try {
        res = await postOnce();
      } catch {
        // One automatic retry for transient connection drops.
        await new Promise((r) => setTimeout(r, 600));
        res = await postOnce();
      }

      const parsed = await readApiJson<{ error?: string; code?: string; message?: string }>(res);
      if (!parsed.ok) {
        if (parsed.status === 409 || parsed.code === "slot_unavailable") {
          setError(
            parsed.error ||
              "That kickoff time was just taken. Pick another open slot and submit again.",
          );
          setBooking(null);
          return;
        }
        setError(parsed.error || "Could not submit your application");
        return;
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

  const commitment = role === "head_lead" ? headLeadJoinCommitment : betaMemberCommitment;

  function stepNum(n: number, done: boolean) {
    return done ? "✓" : String(n);
  }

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
        <aside className="esi-story-card esi-story-card--quote" aria-label="Founder quote">
          <blockquote className="esi-story-card__quote">{copy.storyCard.quote}</blockquote>
          <p className="esi-story-card__attr">{copy.storyCard.attr}</p>
        </aside>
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
            <div className={`esi-beta-program__step ${contactReady ? "is-complete" : "is-active"}`}>
              <div className="esi-beta-program__step-head">
                <span className="esi-beta-program__step-num">{stepNum(1, contactReady)}</span>
                <p className="esi-beta-program__step-title">Who you are</p>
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
                <span className="esi-beta-program__step-num">{stepNum(2, kickoffReady)}</span>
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
                    bookingKind={role === "head_lead" ? "head_lead_screen" : "intro"}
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
                <span className="esi-beta-program__step-num">{stepNum(3, roleReady)}</span>
                <div>
                  <p className="esi-beta-program__step-title">{copy.roleTitle}</p>
                  <p className="esi-beta-program__step-lede">{copy.roleLede}</p>
                </div>
              </div>
              <div className="esi-beta-program__step-body">
                {kickoffReady ? (
                  <div
                    className="esi-join-beta__role-layout"
                    onMouseLeave={scheduleClearPreview}
                  >
                    <div className="esi-join-beta__roles" role="radiogroup" aria-label="Path">
                      <button
                        type="button"
                        className={`esi-join-beta__role ${role === "beta" ? "is-selected" : ""} ${
                          detailRole === "beta" ? "is-preview" : ""
                        }`}
                        onClick={() => selectRole("beta")}
                        onMouseEnter={() => showRolePreview("beta")}
                        onFocus={() => showRolePreview("beta")}
                        aria-pressed={role === "beta"}
                      >
                        <strong>{copy.betaRoleTitle}</strong>
                        <span>{copy.betaRoleBody}</span>
                      </button>
                      <button
                        type="button"
                        className={`esi-join-beta__role ${
                          role === "head_lead" ? "is-selected" : ""
                        } ${detailRole === "head_lead" ? "is-preview" : ""}`}
                        onClick={() => selectRole("head_lead")}
                        onMouseEnter={() => showRolePreview("head_lead")}
                        onFocus={() => showRolePreview("head_lead")}
                        aria-pressed={role === "head_lead"}
                      >
                        <strong>{copy.headLeadRoleTitle}</strong>
                        <span>{copy.headLeadRoleBody}</span>
                      </button>
                    </div>
                    <aside
                      className="esi-join-beta__role-detail is-visible"
                      aria-live="polite"
                      onMouseEnter={() => {
                        if (detailRole) showRolePreview(detailRole);
                      }}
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

            <div
              className={`esi-beta-program__step ${
                !roleReady ? "is-pending" : toolsReady ? "is-complete" : "is-active"
              }`}
            >
              <div className="esi-beta-program__step-head">
                <span className="esi-beta-program__step-num">{stepNum(4, toolsReady)}</span>
                <p className="esi-beta-program__step-title">{betaProgramCopy.toolsTitle}</p>
              </div>
              <div className="esi-beta-program__step-body">
                {roleReady ? (
                  <BetaToolsFields
                    cadSoftwares={cadSoftwares}
                    versioningTools={versioningTools}
                    toolsOther={toolsOther}
                    onCadChange={setCadSoftwares}
                    onVersioningChange={setVersioningTools}
                    onToolsOtherChange={setToolsOther}
                  />
                ) : (
                  <p className="esi-beta-program__hint">Choose a path first.</p>
                )}
              </div>
            </div>

            {role === "beta" ? (
              <div
                className={`esi-beta-program__step ${
                  !toolsReady ? "is-pending" : inviteChoice ? "is-complete" : "is-active"
                }`}
              >
                <div className="esi-beta-program__step-head">
                  <span className="esi-beta-program__step-num">
                    {stepNum(5, Boolean(inviteChoice))}
                  </span>
                  <p className="esi-beta-program__step-title">{copy.inviteTitle}</p>
                </div>
                <div className="esi-beta-program__step-body">
                  <p className="esi-beta-program__step-lede">{copy.inviteLede}</p>
                  <div
                    className="esi-beta-program__choice-row"
                    role="group"
                    aria-label={copy.inviteTitle}
                  >
                    <button
                      type="button"
                      className={`esi-beta-program__choice${
                        inviteChoice === "yes" ? " is-selected" : ""
                      }`}
                      aria-pressed={inviteChoice === "yes"}
                      disabled={!toolsReady}
                      onClick={() => setInviteChoice("yes")}
                    >
                      {copy.inviteHaveYes}
                    </button>
                    <button
                      type="button"
                      className={`esi-beta-program__choice${
                        inviteChoice === "no" ? " is-selected" : ""
                      }`}
                      aria-pressed={inviteChoice === "no"}
                      disabled={!toolsReady}
                      onClick={() => setInviteChoice("no")}
                    >
                      {copy.inviteHaveNo}
                    </button>
                  </div>
                  {inviteChoice === "yes" ? (
                    <div className="esi-beta-program__invite-code">
                      <label className="esi-careers-field">
                        <span className="esi-careers-field__label">
                          {copy.inviteCodeLabel}
                        </span>
                        <input
                          type="text"
                          value={inviteCode}
                          onChange={(e) => setInviteCode(e.target.value)}
                          placeholder={copy.inviteCodePlaceholder}
                          className="esi-careers-field__input"
                          autoComplete="off"
                          spellCheck={false}
                        />
                      </label>
                      <Link
                        href={checkoutHref}
                        className={`esi-careers-submit esi-beta-program__checkout-link${
                          canCheckoutWithCode ? "" : " is-disabled"
                        }`}
                        aria-disabled={!canCheckoutWithCode}
                        onClick={(e) => {
                          if (!canCheckoutWithCode) e.preventDefault();
                        }}
                      >
                        {copy.inviteCheckoutCta}
                        <span aria-hidden> →</span>
                      </Link>
                    </div>
                  ) : null}
                  {inviteChoice === "no" ? (
                    <p className="esi-beta-program__hint">{copy.inviteRequestNote}</p>
                  ) : null}
                </div>
              </div>
            ) : null}

            {role === "beta" && inviteChoice === "no" ? (
              <div
                className={`esi-beta-program__step ${
                  betaScheduleReady ? "is-complete" : "is-active"
                }`}
              >
                <div className="esi-beta-program__step-head">
                  <span className="esi-beta-program__step-num">
                    {stepNum(6, betaScheduleReady)}
                  </span>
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

            {roleReady && toolsReady && inviteReady && inviteChoice !== "yes" && betaScheduleReady ? (
              <div className="esi-beta-program__step is-active">
                <div className="esi-beta-program__step-head">
                  <span className="esi-beta-program__step-num">
                    {role === "beta" ? "7" : "5"}
                  </span>
                  <p className="esi-beta-program__step-title">{copy.confirmTitle}</p>
                </div>
                <div className="esi-beta-program__step-body">
                  <div className="esi-join-beta__commitment">
                    <h3>{commitment.title}</h3>
                    <p>{commitment.summary}</p>
                    <ul>
                      {commitment.pledges.map((p) => (
                        <li key={p}>
                          {p.includes("/legal/usage-limits") ? (
                            <>
                              Follow fair use and the product limits at{" "}
                              <Link href="/legal/usage-limits">/legal/usage-limits</Link>.
                            </>
                          ) : (
                            p
                          )}
                        </li>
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
                      className="esi-careers-submit"
                      disabled={!canConfirm}
                      aria-describedby="join-beta-submit-hint"
                    >
                      {loading ? "Submitting…" : copy.confirmCta}
                    </button>
                    <p
                      id="join-beta-submit-hint"
                      className="esi-beta-program__hint esi-beta-program__submit-hint"
                    >
                      {role === "beta" ? copy.submitHintBeta : copy.submitHintHeadLead}
                    </p>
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
