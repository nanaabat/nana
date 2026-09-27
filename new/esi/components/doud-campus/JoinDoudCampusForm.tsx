"use client";

import { useState } from "react";
import Link from "next/link";
import { BetaToolsFields } from "@/components/beta/BetaToolsFields";
import { PhoneCountryInput } from "@/components/beta/PhoneCountryInput";
import { googleAuthStartPath } from "@/lib/auth/google-auth-start";
import type { BetaCadSoftwareId, BetaVersioningToolId } from "@/lib/beta/design-tools";
import {
  DOUD_CAMPUS_AI_TOOLS,
  DOUD_CAMPUS_DAY_PAIRS,
  DOUD_CAMPUS_LEVELS,
  DOUD_CAMPUS_STUDENT_PRICE_USD,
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
  const [dayPair, setDayPair] = useState("");
  const [timeOfDay, setTimeOfDay] = useState("");
  const [instagram, setInstagram] = useState("");
  const [xHandle, setXHandle] = useState("");
  const [tiktok, setTiktok] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const price = DOUD_CAMPUS_STUDENT_PRICE_USD.toFixed(2);
  const contactReady = name.trim().length > 0 && Boolean(finishEduEmail(email)) && isValidPhoneParts(phoneCountry, phoneNational);
  const schoolReady = Boolean(level && schoolId && major.trim());
  const toolsReady = cad.length > 0 && ai.length > 0 && versioning.length > 0;
  const timeReady = Boolean(dayPair && timeOfDay);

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
          dayPair,
          timeOfDay,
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
        window.location.assign(googleAuthStartPath("signup", "/doudcampus"));
        return;
      }
      window.location.assign("/doudcampus");
    } catch {
      setError("Could not save your form.");
      setBusy(false);
    }
  }

  return (
    <div className="esi-beta-program">
      <div className="esi-careers-hero-grid">
        <div className="esi-careers-hero-grid__copy">
          <p className="esi-beta-program__kicker">Join Campus</p>
          <h1 className="esi-careers-hero-grid__line">Join Beta</h1>
          <p className="esi-careers-hero-grid__body">
            Students join Doud Campus with a school email. You type the address. We add .edu.
            This path is Student Beta access only (${price}/month). Tell us your school, the
            software you use, and when you can meet, then continue to sign up with Google.
          </p>
          <a href="#apply" className="esi-careers-hero-grid__cta">
            Continue to sign up
            <span aria-hidden> →</span>
          </a>
        </div>
        <div className="esi-careers-hero-grid__visual" aria-hidden>
          <div className="esi-careers-hero-grid__visual-frame">
            <p className="esi-careers-hero-grid__visual-caption">Doud Campus · student beta</p>
          </div>
        </div>
      </div>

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
                hint="Pick your country code, then enter the rest of your number."
              />
            </div>
          </section>

          <section
            className={`esi-beta-program__step${
              schoolReady ? " is-complete" : contactReady ? " is-active" : " is-pending"
            }`}
          >
            <div className="esi-beta-program__step-head">
              <span className="esi-beta-program__step-num" aria-hidden>
                {schoolReady ? "✓" : "2"}
              </span>
              <h3 className="esi-beta-program__step-title">Your school</h3>
            </div>
            <div className="esi-beta-program__step-body">
              <label className="esi-careers-field">
                <span className="esi-careers-field__label">Level</span>
                <select
                  className="esi-careers-field__input"
                  value={level}
                  onChange={(event) => setLevel(event.target.value)}
                  required
                >
                  <option value="">Choose undergraduate or graduate</option>
                  {DOUD_CAMPUS_LEVELS.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="esi-careers-field">
                <span className="esi-careers-field__label">School</span>
                <select
                  className="esi-careers-field__input"
                  value={schoolId}
                  onChange={(event) => setSchoolId(event.target.value)}
                  required
                >
                  <option value="">Choose your school</option>
                  {DOUD_CAMPUS_TOWNS.map((town) => (
                    <optgroup key={town.id} label={town.label}>
                      {schoolsInTown(town.id).map((school) => (
                        <option key={school.id} value={school.id}>
                          {school.name}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </label>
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
            className={`esi-beta-program__step${
              toolsReady ? " is-complete" : schoolReady ? " is-active" : " is-pending"
            }`}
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
                disabled={!schoolReady}
              />
              <fieldset className="esi-beta-program__fieldset" disabled={!schoolReady}>
                <legend className="esi-beta-program__legend">AI tools</legend>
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
            className={`esi-beta-program__step${
              timeReady ? " is-complete" : toolsReady ? " is-active" : " is-pending"
            }`}
          >
            <div className="esi-beta-program__step-head">
              <span className="esi-beta-program__step-num" aria-hidden>
                {timeReady ? "✓" : "4"}
              </span>
              <h3 className="esi-beta-program__step-title">When you can meet</h3>
            </div>
            <div className="esi-beta-program__step-body">
              <p className="esi-beta-program__step-lede">
                Two hours. Tuesday and Thursday, or Monday and Wednesday. Morning, afternoon, or evening.
                This is a preference. Your group and the Welcome Douds time show up later.
              </p>
              <div className="esi-beta-program__choice-row" role="group" aria-label="Meeting days">
                {DOUD_CAMPUS_DAY_PAIRS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`esi-beta-program__choice${dayPair === item.id ? " is-selected" : ""}`}
                    aria-pressed={dayPair === item.id}
                    onClick={() => setDayPair(item.id)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              <div className="esi-beta-program__choice-row" role="group" aria-label="Time of day">
                {DOUD_CAMPUS_TIMES.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`esi-beta-program__choice${timeOfDay === item.id ? " is-selected" : ""}`}
                    aria-pressed={timeOfDay === item.id}
                    onClick={() => setTimeOfDay(item.id)}
                  >
                    {item.label} ({item.hours})
                  </button>
                ))}
              </div>
              <p className="esi-beta-program__hint">
                Home Block is your city, and Boston is seated first. Open Block mixes cities. New Block
                comes from what those two months teach. Meetings run through fall break week and Thanksgiving week.
              </p>
            </div>
          </section>

          <section className={`esi-beta-program__step${timeReady ? " is-active" : " is-pending"}`}>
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
            <label className="esi-doud-campus__terms">
              <input
                type="checkbox"
                checked={acceptedTerms}
                onChange={(event) => setAcceptedTerms(event.target.checked)}
                required
              />
              <span>
                I am 18 or older. I agree to the <Link href="/legal/terms">Terms of Service</Link>,{" "}
                <Link href="/legal/privacy">Privacy Policy</Link>, and{" "}
                <Link href={DOUD_CAMPUS_TERMS.href}>Doud Campus Beta Terms</Link>. I am eligible only
                for Student Beta access at ${price}/month.
              </span>
            </label>
            <button className="esi-careers-submit" type="submit" disabled={busy || !acceptedTerms || !timeReady}>
              {busy ? "Opening sign up..." : "Continue to sign up"}
            </button>
            {error ? <p className="esi-careers-apply__error">{error}</p> : null}
          </div>
        </form>
      </section>
    </div>
  );
}
