"use client";

import { useState } from "react";

function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

export function HeadLeadApplyForm() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [cityTimezone, setCityTimezone] = useState("");
  const [portfolioUrl, setPortfolioUrl] = useState("");
  const [whyYou, setWhyYou] = useState("");
  const [networks, setNetworks] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const canSubmit =
    name.trim().length > 0 &&
    isValidEmail(email) &&
    whyYou.trim().length >= 20 &&
    networks.trim().length >= 10 &&
    !loading &&
    !submitted;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;

    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/beta/head-lead-apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim().toLowerCase(),
          cityTimezone: cityTimezone.trim(),
          portfolioUrl: portfolioUrl.trim(),
          whyYou: whyYou.trim(),
          networks: networks.trim(),
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Could not submit application");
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
      <div className="esi-head-lead-apply__success" role="status">
        <h3 className="esi-head-lead-apply__success-title">Application received</h3>
        <p>
          Thanks, {name.trim()}. We will review and follow up at {email.trim().toLowerCase()} about
          a short screening call.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="esi-head-lead-apply" id="apply">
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
          autoComplete="email"
          required
        />
      </label>

      <label className="esi-careers-field">
        <span className="esi-careers-field__label">City / timezone</span>
        <input
          className="esi-careers-field__input"
          value={cityTimezone}
          onChange={(e) => setCityTimezone(e.target.value)}
          placeholder="e.g. Boston, ET"
        />
      </label>

      <label className="esi-careers-field">
        <span className="esi-careers-field__label">LinkedIn or portfolio</span>
        <input
          className="esi-careers-field__input"
          type="url"
          value={portfolioUrl}
          onChange={(e) => setPortfolioUrl(e.target.value)}
          placeholder="https://"
        />
      </label>

      <label className="esi-careers-field">
        <span className="esi-careers-field__label">
          Why you (3-5 sentences) <span className="esi-careers-field__req">*</span>
        </span>
        <textarea
          className="esi-careers-field__input esi-careers-field__textarea"
          value={whyYou}
          onChange={(e) => setWhyYou(e.target.value)}
          rows={5}
          required
        />
      </label>

      <label className="esi-careers-field">
        <span className="esi-careers-field__label">
          Networks you can reach <span className="esi-careers-field__req">*</span>
        </span>
        <textarea
          className="esi-careers-field__input esi-careers-field__textarea"
          value={networks}
          onChange={(e) => setNetworks(e.target.value)}
          rows={4}
          placeholder="Studios, schools, communities"
          required
        />
      </label>

      {error ? (
        <p className="esi-head-lead-apply__error" role="alert">
          {error}
        </p>
      ) : null}

      <button type="submit" className="esi-careers-hero-grid__cta" disabled={!canSubmit}>
        {loading ? "Sending…" : "Submit application"}
        {!loading ? <span aria-hidden> →</span> : null}
      </button>
    </form>
  );
}
