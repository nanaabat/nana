"use client";

import { useCallback, useState, type ReactNode } from "react";
import { LegalSheet } from "@/components/legal/LegalSheet";
import { BetaToolsFields } from "@/components/beta/BetaToolsFields";
import { PhoneCountryInput } from "@/components/beta/PhoneCountryInput";
import type { BetaCadSoftwareId, BetaVersioningToolId } from "@/lib/beta/design-tools";
import {
  DOUD_CAMPUS_AI_TOOLS,
  DOUD_CAMPUS_DAY_PAIRS,
  DOUD_CAMPUS_LEVELS,
  DOUD_CAMPUS_PRIVACY,
  DOUD_CAMPUS_TERMS,
  DOUD_CAMPUS_TIMES,
  finishEduEmail,
  type DoudCampusAiToolId,
} from "@/lib/doud-campus/program";
import { Timeline } from "@/components/doud-campus/Timeline";
import { DOUD_CAMPUS_TOWNS, schoolsInTown } from "@/lib/doud-campus/schools";
import {
  DOUD_CAMPUS_COHORTS,
  DOUD_CAMPUS_DEFAULT_COHORT,
  type DoudCampusCohortId,
} from "@/lib/doud-campus/cohort-terms";
import { DOUD_CAMPUS_PUBLIC_PRICE } from "@/lib/doud-campus/program";
import {
  DOUD_CAMPUS_WELCOME_MOMENTS,
  DOUD_CAMPUS_WELCOME_MONTHS_TITLE,
} from "@/lib/doud-campus/welcome-copy";
import { isValidPhoneParts } from "@/lib/phone/country-codes";

type CampusStep = "contact" | "school" | "tools" | "time" | "consent";
type MissingItem = { step: CampusStep; message: string };

const CAMPUS_STEP_LABELS: Record<CampusStep, string> = {
  contact: "Your contact",
  school: "Your school",
  tools: "Your design tools",
  time: "When you can meet",
  consent: "Terms and age",
};

function toggle<T extends string>(list: T[], id: T): T[] {
  return list.includes(id) ? list.filter((item) => item !== id) : [...list, id];
}

/** Keep the typed address. The .edu suffix is shown beside the field. */
function emailBody(raw: string): string {
  return raw.replace(/\.edu\s*$/i, "").replace(/\s+$/g, "");
}

export function JoinDoudCampusForm({
  signedInEmail,
  terms,
  privacy,
}: {
  signedInEmail?: string | null;
  terms: ReactNode;
  privacy: ReactNode;
}) {
  const seeded = signedInEmail?.toLowerCase().endsWith(".edu")
    ? signedInEmail.toLowerCase().replace(/\.edu$/, "")
    : "";
  const [name, setName] = useState("");
  const [email, setEmail] = useState(seeded);
  const [phoneCountry, setPhoneCountry] = useState("US");
  const [phoneNational, setPhoneNational] = useState("");
  const [level, setLevel] = useState("");
  const [schoolId, setSchoolId] = useState("");
  const [major, setMajor] = useState("");
  const [cad, setCad] = useState<BetaCadSoftwareId[]>([]);
  const [ai, setAi] = useState<DoudCampusAiToolId[]>([]);
  const [versioning, setVersioning] = useState<BetaVersioningToolId[]>([]);
  const [toolsOther, setToolsOther] = useState("");
  const [termId, setTermId] = useState<DoudCampusCohortId>(DOUD_CAMPUS_DEFAULT_COHORT);
  const [dayPair, setDayPair] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [timeOfDay, setTimeOfDay] = useState("");
  const [sheet, setSheet] = useState<"terms" | "privacy" | null>(null);
  const [termsRead, setTermsRead] = useState(false);
  const [privacyRead, setPrivacyRead] = useState(false);
  const [instagram, setInstagram] = useState("");
  const [xHandle, setXHandle] = useState("");
  const [tiktok, setTiktok] = useState("");
  const [age18, setAge18] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [nudged, setNudged] = useState(false);

  const contactReady = name.trim().length > 0 && Boolean(finishEduEmail(email)) && isValidPhoneParts(phoneCountry, phoneNational);
  const schoolReady = Boolean(level && schoolId && major.trim());
  const toolsReady = cad.length > 0 && ai.length > 0 && versioning.length > 0;
  const timeReady = Boolean(dayPair && timeOfDay);
  const docsRead = termsRead && privacyRead;
  const closeSheet = useCallback(() => setSheet(null), []);
  const markTermsRead = useCallback(() => setTermsRead(true), []);
  const markPrivacyRead = useCallback(() => setPrivacyRead(true), []);

  const missing: MissingItem[] = [];
  if (!name.trim()) missing.push({ step: "contact", message: "Enter your name." });
  if (!finishEduEmail(email)) missing.push({ step: "contact", message: "Enter your school email. We add .edu." });
  if (!isValidPhoneParts(phoneCountry, phoneNational)) {
    missing.push({ step: "contact", message: "Enter a valid mobile number." });
  }
  if (!level) missing.push({ step: "school", message: "Choose undergraduate or graduate." });
  if (!schoolId) missing.push({ step: "school", message: "Choose your school." });
  if (!major.trim()) missing.push({ step: "school", message: "Enter your major." });
  if (!cad.length) missing.push({ step: "tools", message: "Choose the design software you use." });
  if (!versioning.length) missing.push({ step: "tools", message: "Choose how you version files, or None." });
  if (!ai.length) missing.push({ step: "tools", message: "Choose the AI tools you use, or None." });
  if (!dayPair) missing.push({ step: "time", message: "Choose Tue + Thu, or Mon + Wed." });
  if (!timeOfDay) missing.push({ step: "time", message: "Choose a meeting hour." });
  if (!docsRead) {
    missing.push({
      step: "consent",
      message: "Open the Terms and the Privacy Policy and scroll each one to the end.",
    });
  }
  if (!age18) missing.push({ step: "consent", message: "Confirm that you are 18 or older." });
  if (docsRead && !acceptedTerms) {
    missing.push({ step: "consent", message: "Tick the box to agree to the Terms and Privacy." });
  }
  const missingSteps = Array.from(new Set(missing.map((item) => item.step)));
  const shownError = nudged && missing[0] ? missing[0].message : error;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    const first = missing[0];
    if (first) {
      setNudged(true);
      document
        .getElementById(`campus-step-${first.step}`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    const finished = finishEduEmail(email);
    if (!finished) {
      setError("Enter your school email. We add .edu.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/doud-campus/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email: finished,
          phoneCountry,
          phoneNational,
          level,
          schoolId,
          major,
          cadSoftwares: cad,
          aiTools: ai,
          versioningTools: versioning,
          toolsOther,
          dayPair,
          timeOfDay,
          termId,
          age18,
          instagram,
          xHandle,
          tiktok,
          acceptedTerms,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(typeof data.error === "string" ? data.error : "Could not save your form.");
        setBusy(false);
        return;
      }
      setSubmitted(true);
      setBusy(false);
    } catch {
      setError("Could not save your form.");
      setBusy(false);
    }
  }

  return (
    <div className="esi-beta-program esi-beta-program--campus">
      <div className="esi-careers-hero-grid">
        <div className="esi-careers-hero-grid__copy">
          <p className="esi-beta-program__kicker">Doud Campus</p>
          <h1 className="esi-careers-hero-grid__line">Doud is your making buddy.</h1>
          <p className="esi-careers-hero-grid__body">
            A companion that works in the design apps you already use, keeps every version, and
            remembers your work across apps.
          </p>
          <p className="esi-careers-hero-grid__body">
            Campus students meet live for two hours a week, in a small crew that can mix schools.
            You tell us your school, the design tools you already use, and which term you want:
            Fall 2027 or Spring 2028. The exact dates are still TBD.
          </p>
          <a href="#apply" className="esi-careers-hero-grid__cta">
            Apply
            <span aria-hidden> →</span>
          </a>
        </div>
      </div>

      <section id="apply" className="esi-beta-program__apply" aria-labelledby="campus-apply-heading">
        <h2 id="campus-apply-heading" className="esi-careers-roles__title">
          Application
        </h2>
        <form onSubmit={submit} className="esi-beta-program__form" noValidate>
          <section
            id="campus-step-contact"
            className={`esi-beta-program__step${contactReady ? " is-complete" : " is-active"}`}
          >
            <div className="esi-beta-program__step-head">
              <span className="esi-beta-program__step-num" aria-hidden>
                {contactReady ? "✓" : "1"}
              </span>
              <h3 className="esi-beta-program__step-title">Your contact</h3>
            </div>
            <div className="esi-beta-program__step-body">
              <label className="esi-careers-field">
                <span className="esi-careers-field__label">Your name</span>
                <input
                  className="esi-careers-field__input"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Ada Lovelace"
                  autoComplete="name"
                  required
                />
              </label>
              <p className="esi-beta-program__hint">First and last name is fine.</p>
              <label className="esi-careers-field">
                <span className="esi-careers-field__label">Your email</span>
                <span className="esi-doud-campus__email">
                  <input
                    className="esi-careers-field__input"
                    type="text"
                    inputMode="email"
                    autoComplete="email"
                    placeholder="you@school"
                    value={email}
                    onChange={(event) => setEmail(emailBody(event.target.value))}
                    required
                  />
                  <span className="esi-doud-campus__edu">.edu</span>
                </span>
              </label>
              <p className="esi-beta-program__hint">Type your school address. We add .edu.</p>
              <PhoneCountryInput
                countryCode={phoneCountry}
                nationalNumber={phoneNational}
                onCountryChange={setPhoneCountry}
                onNationalChange={setPhoneNational}
                label="Mobile number"
                hint="Phone is for account recovery and crew logistics only. We will not send marketing texts."
              />
            </div>
          </section>

          <section
            id="campus-step-school"
            className={`esi-beta-program__step${schoolReady ? " is-complete" : " is-active"}`}
          >
            <div className="esi-beta-program__step-head">
              <span className="esi-beta-program__step-num" aria-hidden>
                {schoolReady ? "✓" : "2"}
              </span>
              <h3 className="esi-beta-program__step-title">Your school</h3>
            </div>
            <div className="esi-beta-program__step-body">
              <fieldset className="esi-beta-program__fieldset">
                <legend className="esi-beta-program__legend">Level</legend>
                <div className="esi-beta-program__choice-row" role="group" aria-label="Level">
                  {DOUD_CAMPUS_LEVELS.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className={`esi-beta-program__choice${level === item.id ? " is-selected" : ""}`}
                      aria-pressed={level === item.id}
                      onClick={() => setLevel(item.id)}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </fieldset>
              <p className="esi-beta-program__legend">School</p>
              {DOUD_CAMPUS_TOWNS.map((town) => (
                <fieldset key={town.id} className="esi-beta-program__fieldset">
                  <legend className="esi-beta-program__legend">{town.label}</legend>
                  <div className="esi-beta-program__choice-row" role="group" aria-label={town.label}>
                    {schoolsInTown(town.id).map((school) => (
                      <button
                        key={school.id}
                        type="button"
                        className={`esi-beta-program__choice${schoolId === school.id ? " is-selected" : ""}`}
                        aria-pressed={schoolId === school.id}
                        onClick={() => setSchoolId(school.id)}
                      >
                        {school.name}
                      </button>
                    ))}
                  </div>
                </fieldset>
              ))}
              <label className="esi-careers-field">
                <span className="esi-careers-field__label">Major</span>
                <input
                  className="esi-careers-field__input"
                  value={major}
                  onChange={(event) => setMajor(event.target.value)}
                  required
                />
              </label>
            </div>
          </section>

          <section
            id="campus-step-tools"
            className={`esi-beta-program__step${toolsReady ? " is-complete" : " is-active"}`}
          >
            <div className="esi-beta-program__step-head">
              <span className="esi-beta-program__step-num" aria-hidden>
                {toolsReady ? "✓" : "3"}
              </span>
              <h3 className="esi-beta-program__step-title">Your design tools</h3>
            </div>
            <div className="esi-beta-program__step-body">
              <BetaToolsFields
                cadSoftwares={cad}
                versioningTools={versioning}
                toolsOther={toolsOther}
                onCadChange={setCad}
                onVersioningChange={setVersioning}
                onToolsOtherChange={setToolsOther}
              />
              <fieldset className="esi-beta-program__fieldset">
                <legend className="esi-beta-program__legend">AI tools you already use</legend>
                <p className="esi-beta-program__hint">Select all that apply, or None.</p>
                <div className="esi-beta-program__chips" role="group" aria-label="AI tools">
                  {DOUD_CAMPUS_AI_TOOLS.map((tool) => {
                    const selected = ai.includes(tool.id);
                    return (
                      <button
                        key={tool.id}
                        type="button"
                        className={`esi-beta-program__chip${selected ? " is-selected" : ""}`}
                        aria-pressed={selected}
                        onClick={() => {
                          if (tool.id === "none") {
                            setAi(ai.includes("none") ? [] : ["none"]);
                            return;
                          }
                          setAi(toggle(ai.filter((item) => item !== "none"), tool.id));
                        }}
                      >
                        {tool.label}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            </div>
          </section>

          <section
            id="campus-step-time"
            className={`esi-beta-program__step${timeReady ? " is-complete" : " is-active"}`}
          >
            <div className="esi-beta-program__step-head">
              <span className="esi-beta-program__step-num" aria-hidden>
                {timeReady ? "✓" : "4"}
              </span>
              <h3 className="esi-beta-program__step-title">When you can meet</h3>
            </div>
            <div className="esi-beta-program__step-body">
              <p className="esi-beta-program__step-lede">
                Two live hours a week. Pick Fall 2027 or Spring 2028, then the days and an hour. This
                is a preference. Your crew and exact hour come later by email. Term dates are TBD.
              </p>
              <div className="esi-beta-program__choice-row" role="group" aria-label="Term">
                {DOUD_CAMPUS_COHORTS.map((term) => (
                  <button
                    key={term.id}
                    type="button"
                    className={`esi-beta-program__choice${termId === term.id ? " is-selected" : ""}`}
                    aria-pressed={termId === term.id}
                    onClick={() => setTermId(term.id)}
                  >
                    {term.label}
                  </button>
                ))}
              </div>
              <ul className="doud-campus-terms">
                {DOUD_CAMPUS_COHORTS.map((term) => (
                  <li key={term.id}>
                    <strong>{term.label}</strong>
                    <span>Applications open: {term.applicationsOpen}</span>
                    <span>Term starts: {term.termStarts}</span>
                    <span>{term.liveHours}. {term.meetingDays}.</span>
                    <span>Breaks: {term.breaks}</span>
                    <span>Term ends: {term.termEnds}</span>
                  </li>
                ))}
              </ul>
              <div className="esi-beta-program__choice-row" role="group" aria-label="Meeting days">
                {DOUD_CAMPUS_DAY_PAIRS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`esi-beta-program__choice${dayPair === item.id ? " is-selected" : ""}`}
                    aria-pressed={dayPair === item.id}
                    onClick={() => setDayPair(item.id)}
                  >
                    {item.id === "tue_thu" ? "Tue + Thu" : "Mon + Wed"}
                  </button>
                ))}
              </div>
              {["Morning", "Afternoon", "Evening"].map((band) => (
                <fieldset key={band} className="esi-beta-program__fieldset">
                  <legend className="esi-beta-program__legend">{band}</legend>
                  <div className="esi-beta-program__choice-row" role="group" aria-label={band}>
                    {DOUD_CAMPUS_TIMES.filter((item) => item.band === band).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        className={`esi-beta-program__choice${timeOfDay === item.id ? " is-selected" : ""}`}
                        aria-pressed={timeOfDay === item.id}
                        onClick={() => setTimeOfDay(item.id)}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                </fieldset>
              ))}
              <ul className="esi-doud-campus__months">
                <li>First month: your cohort is a mix of people from the same city.</li>
                <li>Second month: your cohort mixes people from different cities.</li>
                <li>Third month: the mix follows what the first two months teach.</li>
              </ul>
              <section className="esi-doud-campus-pace" aria-labelledby="campus-pace-title">
                <h4 id="campus-pace-title" className="esi-doud-campus-pace__title">
                  {DOUD_CAMPUS_WELCOME_MONTHS_TITLE}
                </h4>
                <Timeline moments={DOUD_CAMPUS_WELCOME_MOMENTS} />
              </section>
            </div>
          </section>

          <section className="esi-beta-program__step is-active">
            <div className="esi-beta-program__step-head">
              <span className="esi-beta-program__step-num" aria-hidden>
                5
              </span>
              <h3 className="esi-beta-program__step-title">Make it easier for other douds to find you.</h3>
            </div>
            <div className="esi-beta-program__step-body">
              <p className="esi-beta-program__hint">Optional. Type a username, or paste a profile link.</p>
              <label className="esi-careers-field">
                <span className="esi-careers-field__label">Instagram</span>
                <span className="esi-doud-campus__handle">
                  <span aria-hidden>@</span>
                  <input
                    className="esi-careers-field__input"
                    value={instagram}
                    placeholder="username"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    onChange={(event) => setInstagram(event.target.value)}
                  />
                </span>
              </label>
              <label className="esi-careers-field">
                <span className="esi-careers-field__label">X</span>
                <span className="esi-doud-campus__handle">
                  <span aria-hidden>@</span>
                  <input
                    className="esi-careers-field__input"
                    value={xHandle}
                    placeholder="username"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    onChange={(event) => setXHandle(event.target.value)}
                  />
                </span>
              </label>
              <label className="esi-careers-field">
                <span className="esi-careers-field__label">TikTok</span>
                <span className="esi-doud-campus__handle">
                  <span aria-hidden>@</span>
                  <input
                    className="esi-careers-field__input"
                    value={tiktok}
                    placeholder="username"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    onChange={(event) => setTiktok(event.target.value)}
                  />
                </span>
              </label>
            </div>
          </section>

          <section className="esi-doud-campus-price" aria-labelledby="campus-price-title">
            <h2 id="campus-price-title" className="esi-careers-roles__title">
              Price
            </h2>
            <p className="esi-doud-campus-price__line">{DOUD_CAMPUS_PUBLIC_PRICE}</p>
            <ul className="doud-campus-terms">
              {DOUD_CAMPUS_COHORTS.map((term) => (
                <li key={term.id}>
                  <strong>{term.label}</strong>
                  <span>Applications open: {term.applicationsOpen}</span>
                  <span>Term starts: {term.termStarts}</span>
                  <span>
                    {term.liveHours}. {term.meetingDays}.
                  </span>
                  <span>Breaks: {term.breaks}</span>
                  <span>Term ends: {term.termEnds}</span>
                </li>
              ))}
            </ul>
          </section>

          <div id="campus-step-consent" className="esi-beta-program__submit-wrap">
            <p className="esi-doud-campus__agree">
              Open the Terms and the Privacy Policy. Scroll each one to the end. Then tick both boxes.
            </p>
            <p className="esi-beta-program__hint">
              {termsRead ? "Terms read." : "Terms: not scrolled to the end yet."}{" "}
              {privacyRead ? "Privacy read." : "Privacy: not scrolled to the end yet."}
            </p>
            <label className="esi-doud-campus__terms">
              <input type="checkbox" checked={age18} onChange={(event) => setAge18(event.target.checked)} required />
              <span>I am 18 or older</span>
            </label>
            <label className="esi-doud-campus__terms">
              <input
                type="checkbox"
                checked={acceptedTerms}
                disabled={!docsRead}
                onChange={(event) => setAcceptedTerms(event.target.checked)}
                required
              />
              <span>
                I agree to the{" "}
                <button type="button" className="esi-doud-campus__text-btn" onClick={() => setSheet("terms")}>
                  {DOUD_CAMPUS_TERMS.title}
                </button>{" "}
                and{" "}
                <button type="button" className="esi-doud-campus__text-btn" onClick={() => setSheet("privacy")}>
                  {DOUD_CAMPUS_PRIVACY.title}
                </button>
              </span>
            </label>
            <button className="esi-careers-submit" type="submit" disabled={busy || submitted}>
              {busy ? "Saving..." : submitted ? "Application saved" : "Submit application"}
            </button>
            {shownError ? (
              <p className="esi-careers-apply__error" role="alert">
                {shownError}
              </p>
            ) : missingSteps.length ? (
              <p className="esi-beta-program__hint">
                Still needed: {missingSteps.map((step) => CAMPUS_STEP_LABELS[step]).join(", ")}.
              </p>
            ) : null}
          </div>
        </form>
      </section>
      <footer className="esi-doud-campus__footer">
        <p>
          <button type="button" className="esi-doud-campus__text-btn" onClick={() => setSheet("terms")}>
            Terms
          </button>
          {" · "}
          <button type="button" className="esi-doud-campus__text-btn" onClick={() => setSheet("privacy")}>
            Privacy
          </button>
        </p>
        <p>Doud is a voice sketch buddy + versioning layer. Rhino + Illustrator first. Doud got you.</p>
      </footer>
      <LegalSheet title={DOUD_CAMPUS_TERMS.title} open={sheet === "terms"} onClose={closeSheet} onRead={markTermsRead}>
        {terms}
      </LegalSheet>
      <LegalSheet
        title={DOUD_CAMPUS_PRIVACY.title}
        open={sheet === "privacy"}
        onClose={closeSheet}
        onRead={markPrivacyRead}
      >
        {privacy}
      </LegalSheet>
    </div>
  );
}
