"use client";

import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import { BetaToolsFields } from "@/components/beta/BetaToolsFields";
import { PhoneCountryInput } from "@/components/beta/PhoneCountryInput";
import { TestHoursPicker } from "@/components/beta/TestHoursPicker";
import {
  BetaIntroScheduler,
  type IntroBooking,
} from "@/components/pricing/BetaIntroScheduler";
import type { BetaCadSoftwareId, BetaVersioningToolId } from "@/lib/beta/design-tools";
import type { TestWindow } from "@/lib/beta/join-beta-program";
import { readApiJson } from "@/lib/api/read-api-json";
import { composeE164, isValidPhoneParts } from "@/lib/phone/country-codes";
import { betaProgramCopy } from "@/lib/pricing/beta-program";
import { buildCheckoutPath } from "@/lib/pricing/tiers";

type Props = {
  userEmail?: string | null;
  schedulerConfigured?: boolean;
  skipHref?: string | null;
};

type InviteChoice = "yes" | "no" | null;

function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

export function BetaProgramJoin({ userEmail, schedulerConfigured = true, skipHref }: Props) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState(userEmail ?? "");
  const [phoneCountry, setPhoneCountry] = useState("US");
  const [phoneNational, setPhoneNational] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [booking, setBooking] = useState<IntroBooking | null>(null);
  const [cadSoftwares, setCadSoftwares] = useState<BetaCadSoftwareId[]>([]);
  const [versioningTools, setVersioningTools] = useState<BetaVersioningToolId[]>([]);
  const [toolsOther, setToolsOther] = useState("");
  const [inviteChoice, setInviteChoice] = useState<InviteChoice>(null);
  const [inviteCode, setInviteCode] = useState("");
  const [testWindows, setTestWindows] = useState<TestWindow[]>([]);

  const nameValid = name.trim().length > 0;
  const emailValid = isValidEmail(email);
  const phoneValid = isValidPhoneParts(phoneCountry, phoneNational);
  const phoneE164 = composeE164(phoneCountry, phoneNational);
  const contactReady = nameValid && emailValid && phoneValid;
  const callBooked = Boolean(booking);
  const toolsReady = cadSoftwares.length > 0 && versioningTools.length > 0;
  const testHoursReady = testWindows.length >= 1;
  const inviteCodeReady = inviteCode.trim().length >= 4;
  const canRequestCode =
    contactReady &&
    callBooked &&
    toolsReady &&
    testHoursReady &&
    inviteChoice === "no" &&
    schedulerConfigured &&
    !loading &&
    !submitted;
  const canCheckoutWithCode =
    inviteChoice === "yes" && inviteCodeReady && !loading && !submitted;

  const checkoutHref = useMemo(
    () => buildCheckoutPath({ invite: inviteCode.trim() || undefined }),
    [inviteCode],
  );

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

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!canRequestCode || !booking || !phoneE164) return;

    setError(null);
    setLoading(true);

    const payload = {
      name: name.trim(),
      email: email.trim(),
      phone: phoneE164,
      bookingId: booking.id || undefined,
      startsAt: booking.startsAt,
      cadSoftwares,
      versioningTools,
      toolsOther: toolsOther.trim() || undefined,
      testWindows,
    };

    async function postOnce(): Promise<Response> {
      return fetch("/api/beta/request-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
    }

    try {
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
        await new Promise((r) => setTimeout(r, 600));
        res = await postOnce();
      }

      const parsed = await readApiJson<{
        error?: string;
        message?: string;
        code?: string;
      }>(res);
      if (!parsed.ok) {
        if (parsed.status === 409 || parsed.code === "slot_unavailable") {
          setError(
            parsed.error ||
              "That intro time was just taken. Pick another open slot and submit again.",
          );
          setBooking(null);
          return;
        }
        setError(parsed.error || "Could not submit application");
        return;
      }
      setSubmitted(true);
    } catch {
      setError(
        "Could not reach the server. Check your connection and try again. Your application may already be saved.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="esi-beta-program">
      <div className="esi-careers-hero-grid">
        <div className="esi-careers-hero-grid__copy">
          <p className="esi-beta-program__kicker">{betaProgramCopy.kicker}</p>
          <h1 className="esi-careers-hero-grid__line">{betaProgramCopy.title}</h1>
          <p className="esi-careers-hero-grid__body">{betaProgramCopy.lede}</p>
          <p className="esi-careers-hero-grid__body">{betaProgramCopy.betaDiscountNote}</p>
          {!submitted ? (
            <a href="#apply" className="esi-careers-hero-grid__cta">
              {betaProgramCopy.applyCta}
              <span aria-hidden> →</span>
            </a>
          ) : null}
        </div>
        <div className="esi-careers-hero-grid__visual" aria-hidden>
          <div className="esi-careers-hero-grid__visual-frame">
            <p className="esi-careers-hero-grid__visual-caption">{betaProgramCopy.visualCaption}</p>
          </div>
        </div>
      </div>

      {submitted ? (
        <div className="esi-beta-program__success" role="status">
          <h2 className="esi-careers-roles__title">Application received</h2>
          <p className="esi-careers-hero-grid__body">{betaProgramCopy.emailSuccess}</p>
        </div>
      ) : (
        <section
          id="apply"
          className="esi-beta-program__apply"
          aria-labelledby="beta-apply-heading"
        >
          <h2 id="beta-apply-heading" className="esi-careers-roles__title">
            Application
          </h2>

          <form onSubmit={submit} className="esi-beta-program__form">
            <section
              className={`esi-beta-program__step${contactReady ? " is-complete" : " is-active"}`}
              aria-labelledby="beta-email-heading"
            >
              <div className="esi-beta-program__step-head">
                <span className="esi-beta-program__step-num" aria-hidden>
                  {contactReady ? "✓" : "1"}
                </span>
                <h3 id="beta-email-heading" className="esi-beta-program__step-title">
                  Your contact
                </h3>
              </div>
              <div className="esi-beta-program__step-body">
                <label className="esi-careers-field">
                  <span className="esi-careers-field__label">{betaProgramCopy.nameLabel}</span>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ada Lovelace"
                    className="esi-careers-field__input"
                    autoComplete="name"
                    required
                  />
                </label>
                <p className="esi-beta-program__hint">{betaProgramCopy.nameHint}</p>
                <label className="esi-careers-field">
                  <span className="esi-careers-field__label">{betaProgramCopy.emailLabel}</span>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => void handleEmailChange(e.target.value)}
                    placeholder="you@studio.com"
                    className="esi-careers-field__input"
                    autoComplete="email"
                    required
                  />
                </label>
                <p className="esi-beta-program__hint">{betaProgramCopy.emailHint}</p>
                <PhoneCountryInput
                  countryCode={phoneCountry}
                  nationalNumber={phoneNational}
                  onCountryChange={setPhoneCountry}
                  onNationalChange={setPhoneNational}
                  label={betaProgramCopy.phoneLabel}
                  hint={betaProgramCopy.phoneHint}
                  id="beta-phone"
                />
              </div>
            </section>

            <section
              className={`esi-beta-program__step${
                callBooked ? " is-complete" : contactReady ? " is-active" : " is-pending"
              }`}
              aria-labelledby="beta-calendar-heading"
            >
              <div className="esi-beta-program__step-head">
                <span className="esi-beta-program__step-num" aria-hidden>
                  {callBooked ? "✓" : "2"}
                </span>
                <h3 id="beta-calendar-heading" className="esi-beta-program__step-title">
                  {betaProgramCopy.calendarTitle}
                </h3>
              </div>
              <div className="esi-beta-program__step-body">
                <p className="esi-beta-program__step-lede">{betaProgramCopy.calendarLede}</p>

                {!schedulerConfigured ? (
                  <p className="esi-beta-program__alert">{betaProgramCopy.calendarMissing}</p>
                ) : !contactReady ? (
                  <p className="esi-beta-program__hint">
                    {!nameValid
                      ? "Enter your name above."
                      : !emailValid
                        ? betaProgramCopy.calendarNeedEmail
                        : betaProgramCopy.contactNeedPhone}
                  </p>
                ) : (
                  <BetaIntroScheduler
                    email={email.trim().toLowerCase()}
                    booking={booking}
                    onBooked={onBooked}
                    onClear={onClearBooking}
                  />
                )}
              </div>
            </section>

            <section
              className={`esi-beta-program__step${
                toolsReady ? " is-complete" : callBooked ? " is-active" : " is-pending"
              }`}
              aria-labelledby="beta-tools-heading"
            >
              <div className="esi-beta-program__step-head">
                <span className="esi-beta-program__step-num" aria-hidden>
                  {toolsReady ? "✓" : "3"}
                </span>
                <h3 id="beta-tools-heading" className="esi-beta-program__step-title">
                  {betaProgramCopy.toolsTitle}
                </h3>
              </div>
              <div className="esi-beta-program__step-body">
                <BetaToolsFields
                  cadSoftwares={cadSoftwares}
                  versioningTools={versioningTools}
                  toolsOther={toolsOther}
                  onCadChange={setCadSoftwares}
                  onVersioningChange={setVersioningTools}
                  onToolsOtherChange={setToolsOther}
                  disabled={!callBooked}
                />
              </div>
            </section>

            <section
              className={`esi-beta-program__step${
                testHoursReady
                  ? " is-complete"
                  : toolsReady
                    ? " is-active"
                    : " is-pending"
              }`}
              aria-labelledby="beta-test-hours-heading"
            >
              <div className="esi-beta-program__step-head">
                <span className="esi-beta-program__step-num" aria-hidden>
                  {testHoursReady ? "✓" : "4"}
                </span>
                <h3 id="beta-test-hours-heading" className="esi-beta-program__step-title">
                  {betaProgramCopy.testHoursTitle}
                </h3>
              </div>
              <div className="esi-beta-program__step-body">
                <p className="esi-beta-program__step-lede">{betaProgramCopy.testHoursLede}</p>
                {toolsReady ? (
                  <TestHoursPicker value={testWindows} onChange={setTestWindows} />
                ) : (
                  <p className="esi-beta-program__hint">Select your design tools first.</p>
                )}
              </div>
            </section>

            <section
              className={`esi-beta-program__step${
                inviteChoice
                  ? " is-complete"
                  : testHoursReady
                    ? " is-active"
                    : " is-pending"
              }`}
              aria-labelledby="beta-invite-heading"
            >
              <div className="esi-beta-program__step-head">
                <span className="esi-beta-program__step-num" aria-hidden>
                  {inviteChoice ? "✓" : "5"}
                </span>
                <h3 id="beta-invite-heading" className="esi-beta-program__step-title">
                  {betaProgramCopy.inviteTitle}
                </h3>
              </div>
              <div className="esi-beta-program__step-body">
                <p className="esi-beta-program__step-lede">{betaProgramCopy.inviteLede}</p>
                <div
                  className="esi-beta-program__choice-row"
                  role="group"
                  aria-label={betaProgramCopy.inviteTitle}
                >
                  <button
                    type="button"
                    className={`esi-beta-program__choice${
                      inviteChoice === "yes" ? " is-selected" : ""
                    }`}
                    aria-pressed={inviteChoice === "yes"}
                    disabled={!testHoursReady}
                    onClick={() => setInviteChoice("yes")}
                  >
                    {betaProgramCopy.inviteHaveYes}
                  </button>
                  <button
                    type="button"
                    className={`esi-beta-program__choice${
                      inviteChoice === "no" ? " is-selected" : ""
                    }`}
                    aria-pressed={inviteChoice === "no"}
                    disabled={!testHoursReady}
                    onClick={() => setInviteChoice("no")}
                  >
                    {betaProgramCopy.inviteHaveNo}
                  </button>
                </div>

                {inviteChoice === "yes" ? (
                  <div className="esi-beta-program__invite-code">
                    <label className="esi-careers-field">
                      <span className="esi-careers-field__label">
                        {betaProgramCopy.inviteCodeLabel}
                      </span>
                      <input
                        type="text"
                        value={inviteCode}
                        onChange={(e) => setInviteCode(e.target.value)}
                        placeholder={betaProgramCopy.inviteCodePlaceholder}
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
                      {betaProgramCopy.inviteCheckoutCta}
                      <span aria-hidden> →</span>
                    </Link>
                  </div>
                ) : null}
              </div>
            </section>

            {inviteChoice === "no" ? (
              <div className="esi-beta-program__submit-wrap">
                <button
                  type="submit"
                  className="esi-careers-submit"
                  disabled={!canRequestCode}
                  aria-describedby="beta-submit-hint"
                >
                  {loading ? "Sending…" : betaProgramCopy.emailCta}
                </button>
                <p
                  id="beta-submit-hint"
                  className="esi-beta-program__hint esi-beta-program__submit-hint"
                >
                  {!nameValid
                    ? "Enter your name."
                    : !emailValid
                      ? betaProgramCopy.submitNeedEmail
                      : !phoneValid
                        ? betaProgramCopy.contactNeedPhone
                        : !callBooked
                          ? betaProgramCopy.submitNeedCall
                          : !cadSoftwares.length
                            ? betaProgramCopy.toolsNeedCad
                            : !versioningTools.length
                              ? betaProgramCopy.toolsNeedVersioning
                              : !testHoursReady
                                ? betaProgramCopy.testHoursNeed
                                : "Application ready. Send to request your invite code."}
                </p>
                {error ? <p className="esi-careers-apply__error">{error}</p> : null}
              </div>
            ) : inviteChoice === "yes" && !inviteCodeReady ? (
              <p className="esi-beta-program__hint esi-beta-program__submit-hint">
                {betaProgramCopy.inviteNeedCode}
              </p>
            ) : !inviteChoice && testHoursReady ? (
              <p className="esi-beta-program__hint esi-beta-program__submit-hint">
                {betaProgramCopy.inviteNeedChoice}
              </p>
            ) : null}
          </form>
        </section>
      )}

      <p className="esi-beta-program__footer">
        {betaProgramCopy.haveCodeLabel}{" "}
        <Link href={betaProgramCopy.checkoutHref} className="esi-beta-program__footer-link">
          {betaProgramCopy.haveCodeCta}
          <span aria-hidden> →</span>
        </Link>
      </p>

      {skipHref ? (
        <p className="esi-beta-program__skip">
          Prefer Free for now?{" "}
          <Link href={skipHref} className="esi-beta-program__footer-link">
            Continue to your dashboard
            <span aria-hidden> →</span>
          </Link>
        </p>
      ) : null}
    </div>
  );
}
