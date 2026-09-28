"use client";

import { useState } from "react";
import Link from "next/link";
import { BetaToolsFields } from "@/components/beta/BetaToolsFields";
import { PhoneCountryInput } from "@/components/beta/PhoneCountryInput";
import { googleAuthStartPath } from "@/lib/auth/google-auth-start";
import type { BetaCadSoftwareId, BetaVersioningToolId } from "@/lib/beta/design-tools";
import {
  DOUD_CAMPUS_ACCOUNT_PATH,
  DOUD_CAMPUS_AI_TOOLS,
  DOUD_CAMPUS_LEVELS,
  DOUD_CAMPUS_PRIVACY,
  DOUD_CAMPUS_TERMS,
  DOUD_CAMPUS_TIMES,
  finishEduEmail,
  type DoudCampusAiToolId,
} from "@/lib/doud-campus/program";
import { DOUD_CAMPUS_TOWNS, schoolsInTown } from "@/lib/doud-campus/schools";
import { isValidPhoneParts } from "@/lib/phone/country-codes";

function toggle<T extends string>(list: T[], id: T): T[] {
  return list.includes(id) ? list.filter((item) => item !== id) : [...list, id];
}

/** Keep the typed address. The .edu suffix is shown beside the field. */
function emailBody(raw: string): string {
  return raw.replace(/\.edu\s*$/i, "").replace(/\s+$/g, "");
}

export function JoinDoudCampusForm({ signedInEmail }: { signedInEmail?: string | null }) {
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
  const [timeOfDay, setTimeOfDay] = useState("");
  const [instagram, setInstagram] = useState("");
  const [xHandle, setXHandle] = useState("");
  const [tiktok, setTiktok] = useState("");
  const [age18, setAge18] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const contactReady = name.trim().length > 0 && Boolean(finishEduEmail(email)) && isValidPhoneParts(phoneCountry, phoneNational);
  const schoolReady = Boolean(level && schoolId && major.trim());
  const toolsReady = cad.length > 0 && ai.length > 0 && versioning.length > 0;
  const timeReady = Boolean(timeOfDay);
  const formReady = contactReady && schoolReady && toolsReady && timeReady;
  const consentsReady = age18 && acceptedTerms;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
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
          timeOfDay,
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
      if (data.continueWithGoogle) {
        window.location.assign(googleAuthStartPath("signup", DOUD_CAMPUS_ACCOUNT_PATH));
        return;
      }
      window.location.assign(DOUD_CAMPUS_ACCOUNT_PATH);
    } catch {
      setError("Could not save your form.");
      setBusy(false);
    }
  }

  return (
    <div className="esi-beta-program esi-beta-program--campus">
      <section className="esi-doud-campus-hero" aria-labelledby="campus-hero-title">
        <h1 id="campus-hero-title" className="esi-doud-campus-hero__title">
          <span className="esi-doud-campus-hero__strong">Doud Campus</span>
          <span className="esi-doud-campus-hero__soft">Whatcha douding?</span>
        </h1>
        <p className="esi-doud-campus__define">/duːd/ · noun · someone who makes something possible.</p>
        <p className="esi-doud-campus-hero__lede">
          For people who make things possible. Students mid-make. Cross-school crews, live twice a
          week.
        </p>
        <div className="esi-doud-campus-hero__actions">
          <Link href="/doud" className="esi-doud-campus-hero__download">
            Download
          </Link>
          <Link href="/contact-sales" className="esi-doud-campus-hero__demo">
            Book a demo
          </Link>
        </div>
        <p className="esi-doud-campus-hero__platforms">Windows · Apple coming soon</p>
      </section>

      <section id="apply" className="esi-beta-program__apply" aria-labelledby="campus-apply-heading">
        <h2 id="campus-apply-heading" className="esi-careers-roles__title">
          Application
        </h2>
        <form onSubmit={submit} className="esi-beta-program__form">
          <section className={`esi-beta-program__step${contactReady ? " is-complete" : " is-active"}`}>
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

          <section className={`esi-beta-program__step${schoolReady ? " is-complete" : " is-active"}`}>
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

          <section className={`esi-beta-program__step${toolsReady ? " is-complete" : " is-active"}`}>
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

          <section className={`esi-beta-program__step${timeReady ? " is-complete" : " is-active"}`}>
            <div className="esi-beta-program__step-head">
              <span className="esi-beta-program__step-num" aria-hidden>
                {timeReady ? "✓" : "4"}
              </span>
              <h3 className="esi-beta-program__step-title">When you can meet</h3>
            </div>
            <div className="esi-beta-program__step-body">
              <p className="esi-beta-program__step-lede">
                Two live hours a week, Tuesday and Thursday. Morning, afternoon, or evening. This is a
                preference. Your crew and exact hour come later by email.
              </p>
              <div className="esi-beta-program__choice-row" role="group" aria-label="Tuesday and Thursday time">
                {DOUD_CAMPUS_TIMES.map((item) => (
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
              <p className="esi-beta-program__hint">
                Month 1 is your city (Boston seated first). Month 2 mixes cities. Month 3 follows what
                those two months teach. We still meet through fall break week and Thanksgiving week.
              </p>
            </div>
          </section>

          <section className="esi-beta-program__step is-active">
            <div className="esi-beta-program__step-head">
              <span className="esi-beta-program__step-num" aria-hidden>
                5
              </span>
              <h3 className="esi-beta-program__step-title">Find you</h3>
            </div>
            <div className="esi-beta-program__step-body">
              <p className="esi-beta-program__hint">Optional.</p>
              <label className="esi-careers-field">
                <span className="esi-careers-field__label">Instagram</span>
                <input className="esi-careers-field__input" value={instagram} onChange={(event) => setInstagram(event.target.value)} />
              </label>
              <label className="esi-careers-field">
                <span className="esi-careers-field__label">X</span>
                <input className="esi-careers-field__input" value={xHandle} onChange={(event) => setXHandle(event.target.value)} />
              </label>
              <label className="esi-careers-field">
                <span className="esi-careers-field__label">TikTok</span>
                <input className="esi-careers-field__input" value={tiktok} onChange={(event) => setTiktok(event.target.value)} />
              </label>
            </div>
          </section>

          <div className="esi-beta-program__submit-wrap">
            <p className="esi-doud-campus__price-note">Paid student plan. Price at checkout.</p>
            <p className="esi-doud-campus__agree">
              By continuing, you agree to our <Link href={DOUD_CAMPUS_TERMS.href}>Terms</Link> and{" "}
              <Link href={DOUD_CAMPUS_PRIVACY.href}>Privacy Policy</Link>. You must be 18+. Doud Campus
              is an independent student beta, not affiliated with or endorsed by your school.
            </p>
            <label className="esi-doud-campus__terms">
              <input type="checkbox" checked={age18} onChange={(event) => setAge18(event.target.checked)} required />
              <span>I am 18 or older</span>
            </label>
            <label className="esi-doud-campus__terms">
              <input
                type="checkbox"
                checked={acceptedTerms}
                onChange={(event) => setAcceptedTerms(event.target.checked)}
                required
              />
              <span>
                I agree to the <Link href={DOUD_CAMPUS_TERMS.href}>Terms of Service</Link> and{" "}
                <Link href={DOUD_CAMPUS_PRIVACY.href}>Privacy Policy</Link>
              </span>
            </label>
            <button className="esi-careers-submit" type="submit" disabled={busy || !consentsReady || !formReady}>
              {busy ? "Opening sign up..." : "Continue with Google"}
            </button>
            <p className="esi-beta-program__hint">Student track only. Not a company pilot.</p>
            {error ? <p className="esi-careers-apply__error">{error}</p> : null}
          </div>
        </form>
      </section>
      <footer className="esi-doud-campus__footer">
        <p>
          <Link href={DOUD_CAMPUS_TERMS.href}>Terms</Link>
          {" · "}
          <Link href={DOUD_CAMPUS_PRIVACY.href}>Privacy</Link>
          {" · "}
          Not school-endorsed
        </p>
        <p>Doud is a voice sketch buddy + versioning layer. Rhino + Illustrator first. Doud got you.</p>
      </footer>
    </div>
  );
}
