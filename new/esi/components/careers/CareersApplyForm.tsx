"use client";

import Link from "next/link";
import { useState } from "react";
import type { CareersRole } from "@/lib/careers/careers-content";
import { formatRoleMeta } from "@/lib/careers/careers";

type Props = {
  role: CareersRole;
};

function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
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

  const canSubmit =
    name.trim().length > 0 &&
    isValidEmail(email) &&
    projectNote.trim().length > 0 &&
    (visa === "yes" || visa === "no") &&
    !loading &&
    !submitted;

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
      const data = (await res.json()) as { error?: string; message?: string };
      if (!res.ok) {
        setError(data.error ?? data.message ?? "Could not submit application");
        return;
      }
      setSubmitted(true);
    } catch {
      setError("Network error. Try again.");
    } finally {
      setLoading(false);
    }
  }

  if (submitted) {
    return (
      <div className="esi-careers-apply__success" role="status">
        <h1 className="esi-careers-apply__title">Application received</h1>
        <p>
          Thanks, {name.trim()}. We received your application for {role.title}. The Esi team will
          review and reply from {role.team === "Design" ? "design" : "engineering"} hiring at{" "}
          <a href="mailto:admin@tryesi.com">admin@tryesi.com</a>.
        </p>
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
          <span className="esi-careers-field__label">Resume</span>
          <label className="esi-careers-upload">
            <input
              type="file"
              accept=".pdf,.doc,.docx"
              className="esi-careers-upload__input"
              onChange={(e) => setResume(e.target.files?.[0] ?? null)}
            />
            <span className="esi-careers-upload__btn">Upload file</span>
            {resume ? <span className="esi-careers-upload__name">{resume.name}</span> : null}
          </label>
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
          Submit application
          <span aria-hidden> →</span>
        </button>
      </form>
    </div>
  );
}
