"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { BETA_CAD_SOFTWARES, BETA_VERSIONING_TOOLS } from "@/lib/beta/design-tools";
import { PhoneCountryInput } from "@/components/beta/PhoneCountryInput";
import { googleAuthStartPath } from "@/lib/auth/google-auth-start";
import {
  DOUD_CAMPUS_AI_TOOLS,
  DOUD_CAMPUS_DAY_PAIRS,
  DOUD_CAMPUS_LEVELS,
  DOUD_CAMPUS_STUDENT_PRICE_USD,
  DOUD_CAMPUS_TERMS,
  DOUD_CAMPUS_TIMES,
  type DoudCampusAiToolId,
} from "@/lib/doud-campus/program";
import { DOUD_CAMPUS_TOWNS, schoolsInTown } from "@/lib/doud-campus/schools";

type CadId = (typeof BETA_CAD_SOFTWARES)[number]["id"];
type VersionId = (typeof BETA_VERSIONING_TOOLS)[number]["id"];

function toggle<T extends string>(list: T[], id: T): T[] {
  return list.includes(id) ? list.filter((item) => item !== id) : [...list, id];
}

export function JoinDoudCampusForm({ signedInEmail }: { signedInEmail?: string | null }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState(signedInEmail?.endsWith(".edu") ? signedInEmail : "");
  const [phoneCountry, setPhoneCountry] = useState("US");
  const [phoneNational, setPhoneNational] = useState("");
  const [level, setLevel] = useState("");
  const [schoolId, setSchoolId] = useState("");
  const [major, setMajor] = useState("");
  const [cad, setCad] = useState<CadId[]>([]);
  const [ai, setAi] = useState<DoudCampusAiToolId[]>([]);
  const [versioning, setVersioning] = useState<VersionId[]>([]);
  const [toolsOther, setToolsOther] = useState("");
  const [dayPair, setDayPair] = useState("");
  const [timeOfDay, setTimeOfDay] = useState("");
  const [instagram, setInstagram] = useState("");
  const [xHandle, setXHandle] = useState("");
  const [tiktok, setTiktok] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const needsOther = cad.includes("other") || versioning.includes("other") || ai.includes("other");
  const price = useMemo(() => DOUD_CAMPUS_STUDENT_PRICE_USD.toFixed(2), []);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/doud-campus/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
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
    <form className="esi-doud-campus__form" onSubmit={submit}>
      <p className="esi-doud-campus__lede">
        Join Beta with your .edu email. Students are eligible only for Student Beta access
        (${price}/month). After this form, sign up with Google using that same .edu account.
      </p>

      <label className="esi-careers-field">
        <span className="esi-careers-field__label">Name</span>
        <input
          className="esi-careers-field__input"
          value={name}
          onChange={(event) => setName(event.target.value)}
          autoComplete="name"
          required
        />
      </label>

      <label className="esi-careers-field">
        <span className="esi-careers-field__label">School email</span>
        <input
          className="esi-careers-field__input"
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="you@school.edu"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
        />
        <span className="esi-doud-campus__hint">Must be a .edu address. Personal email is not eligible.</span>
      </label>

      <PhoneCountryInput
        countryCode={phoneCountry}
        nationalNumber={phoneNational}
        onCountryChange={setPhoneCountry}
        onNationalChange={setPhoneNational}
      />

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

      <ChipGroup
        legend="Design software"
        items={BETA_CAD_SOFTWARES}
        selected={cad}
        onToggle={(id) => setCad(toggle(cad, id))}
      />
      <ChipGroup
        legend="AI tools"
        items={DOUD_CAMPUS_AI_TOOLS}
        selected={ai}
        onToggle={(id) => {
          if (id === "none") {
            setAi(ai.includes("none") ? [] : ["none"]);
            return;
          }
          setAi(toggle(ai.filter((item) => item !== "none"), id));
        }}
      />
      <ChipGroup
        legend="Versioning"
        items={BETA_VERSIONING_TOOLS}
        selected={versioning}
        onToggle={(id) => {
          if (id === "none") {
            setVersioning(versioning.includes("none") ? [] : ["none"]);
            return;
          }
          setVersioning(toggle(versioning.filter((item) => item !== "none"), id));
        }}
      />

      {needsOther ? (
        <label className="esi-careers-field">
          <span className="esi-careers-field__label">Other software</span>
          <input
            className="esi-careers-field__input"
            value={toolsOther}
            onChange={(event) => setToolsOther(event.target.value)}
            maxLength={500}
          />
        </label>
      ) : null}

      <fieldset className="esi-doud-campus__fieldset">
        <legend className="esi-doud-campus__legend">Meeting days</legend>
        <p className="esi-doud-campus__hint">Two hours. This is a preference. The confirmed time comes later.</p>
        <div className="esi-doud-campus__choices">
          {DOUD_CAMPUS_DAY_PAIRS.map((item) => (
            <label key={item.id} className="esi-doud-campus__choice">
              <input
                type="radio"
                name="dayPair"
                value={item.id}
                checked={dayPair === item.id}
                onChange={() => setDayPair(item.id)}
                required
              />
              <span>{item.label}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="esi-doud-campus__fieldset">
        <legend className="esi-doud-campus__legend">Time of day</legend>
        <div className="esi-doud-campus__choices">
          {DOUD_CAMPUS_TIMES.map((item) => (
            <label key={item.id} className="esi-doud-campus__choice">
              <input
                type="radio"
                name="timeOfDay"
                value={item.id}
                checked={timeOfDay === item.id}
                onChange={() => setTimeOfDay(item.id)}
                required
              />
              <span>
                {item.label} ({item.hours})
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="esi-doud-campus__socials">
        <label className="esi-careers-field">
          <span className="esi-careers-field__label">Instagram</span>
          <input className="esi-careers-field__input" value={instagram} onChange={(event) => setInstagram(event.target.value)} placeholder="optional" />
        </label>
        <label className="esi-careers-field">
          <span className="esi-careers-field__label">X</span>
          <input className="esi-careers-field__input" value={xHandle} onChange={(event) => setXHandle(event.target.value)} placeholder="optional" />
        </label>
        <label className="esi-careers-field">
          <span className="esi-careers-field__label">TikTok</span>
          <input className="esi-careers-field__input" value={tiktok} onChange={(event) => setTiktok(event.target.value)} placeholder="optional" />
        </label>
      </div>

      <section className="esi-doud-campus__faq">
        <h2>How the months work</h2>
        <p><strong>Home Block.</strong> Month 1 is your city. Boston is seated first.</p>
        <p><strong>Open Block.</strong> Month 2 mixes cities. You keep the days and time of day you chose.</p>
        <p><strong>New Block.</strong> Month 3 is shaped from Home Block and Open Block.</p>
        <p>Meetings run through fall break week and Thanksgiving week. A group is 14 to 20 people. Your group shows up toward the end of the day, not on this form.</p>
      </section>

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
          <Link href={DOUD_CAMPUS_TERMS.href}>Doud Campus Beta Terms</Link>. I am using my .edu
          email and I am eligible only for Student Beta access at ${price}/month.
        </span>
      </label>

      {error ? (
        <p className="esi-doud-campus__error" role="alert">
          {error}
        </p>
      ) : null}

      <button className="esi-doud-campus__submit" type="submit" disabled={busy || !acceptedTerms}>
        {busy ? "Opening Google..." : "Continue with Google"}
      </button>
    </form>
  );
}

function ChipGroup<T extends string>({
  legend,
  items,
  selected,
  onToggle,
}: {
  legend: string;
  items: readonly { id: T; label: string }[];
  selected: T[];
  onToggle: (id: T) => void;
}) {
  return (
    <fieldset className="esi-doud-campus__fieldset">
      <legend className="esi-doud-campus__legend">{legend}</legend>
      <div className="esi-doud-campus__chips" role="group" aria-label={legend}>
        {items.map((item) => {
          const on = selected.includes(item.id);
          return (
            <button
              key={item.id}
              type="button"
              className={`esi-doud-campus__chip${on ? " is-selected" : ""}`}
              aria-pressed={on}
              onClick={() => onToggle(item.id)}
            >
              {item.label}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
