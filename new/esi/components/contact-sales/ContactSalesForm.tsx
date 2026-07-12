"use client";

import Link from "next/link";
import { useState } from "react";
import { readApiJson } from "@/lib/api/read-api-json";
import {
  contactSalesForm,
  contactSalesTopics,
  isContactSalesTopicId,
  type ContactSalesTopicId,
} from "@/lib/contact-sales/contact-sales-content";

function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

export function ContactSalesForm() {
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [topic, setTopic] = useState<ContactSalesTopicId | "">("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const canSubmit = isValidEmail(email) && topic !== "" && !loading && !submitted;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit || !isContactSalesTopicId(topic)) return;

    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/contact-sales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          company: company.trim(),
          topic,
          message: message.trim(),
        }),
      });
      const parsed = await readApiJson<{ error?: string }>(res);
      if (!parsed.ok) {
        setError(parsed.error || "Could not send message");
        return;
      }
      setSubmitted(true);
    } catch {
      setError(
        "Could not reach the server. Check your connection and try again — your message may already be saved.",
      );
    } finally {
      setLoading(false);
    }
  }

  if (submitted) {
    return (
      <div className="esi-contact-sales-form esi-contact-sales-form--success" role="status">
        <h2 className="esi-contact-sales-form__title">{contactSalesForm.successTitle}</h2>
        <p className="esi-contact-sales-form__success-body">{contactSalesForm.successBody}</p>
        <p className="esi-contact-sales-form__success-meta">
          <Link href="/enterprise">Enterprise</Link>
        </p>
      </div>
    );
  }

  return (
    <div className="esi-contact-sales-form">
      <h2 className="esi-contact-sales-form__title">{contactSalesForm.title}</h2>
      <form onSubmit={submit} className="esi-contact-sales-form__fields">
        <label className="esi-contact-sales-field">
          <span className="esi-contact-sales-field__label">
            {contactSalesForm.emailLabel}{" "}
            <span className="esi-contact-sales-field__req">*</span>
          </span>
          <input
            className="esi-contact-sales-field__input"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={contactSalesForm.emailPlaceholder}
            autoComplete="email"
            required
          />
        </label>

        <label className="esi-contact-sales-field">
          <span className="esi-contact-sales-field__label">{contactSalesForm.companyLabel}</span>
          <input
            className="esi-contact-sales-field__input"
            value={company}
            onChange={(e) => setCompany(e.target.value)}
            placeholder={contactSalesForm.companyPlaceholder}
            autoComplete="organization"
          />
        </label>

        <label className="esi-contact-sales-field">
          <span className="esi-contact-sales-field__label">
            {contactSalesForm.topicLabel}{" "}
            <span className="esi-contact-sales-field__req">*</span>
          </span>
          <select
            className="esi-contact-sales-field__input esi-contact-sales-field__select"
            value={topic}
            onChange={(e) => setTopic(e.target.value as ContactSalesTopicId | "")}
            required
          >
            <option value="" disabled>
              {contactSalesForm.topicPlaceholder}
            </option>
            {contactSalesTopics.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </label>

        <label className="esi-contact-sales-field">
          <span className="esi-contact-sales-field__label">{contactSalesForm.messageLabel}</span>
          <textarea
            className="esi-contact-sales-field__textarea"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={contactSalesForm.messagePlaceholder}
            rows={4}
          />
        </label>

        {error ? (
          <p className="esi-contact-sales-form__error" role="alert">
            {error}
          </p>
        ) : null}

        <button type="submit" className="esi-contact-sales-form__submit" disabled={!canSubmit}>
          {contactSalesForm.submitLabel}
          <span aria-hidden> →</span>
        </button>
      </form>
    </div>
  );
}
