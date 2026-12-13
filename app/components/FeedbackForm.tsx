"use client";

import { useId, useState } from "react";
import { usePathname } from "next/navigation";
import { postJson, useEndpointEnabled, useRetryAfter } from "./useEndpointEnabled";

const LABELS = ["Not useful", "Weak", "OK", "Useful", "Very useful"];
const FALLBACK_ERROR = "Could not send right now. Please try again later.";

/** Rating + message (+ optional reply email), posted to /api/feedback, which emails the team via Resend. */
export function FeedbackForm({ compact = false }: { compact?: boolean }) {
  const pathname = usePathname();
  const id = useId();
  const [enabled, setEnabled] = useEndpointEnabled("/api/feedback");
  const { retryAfter, setRetryAfter, retryMessage } = useRetryAfter();
  const [rating, setRating] = useState(0);
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (sending || retryAfter) return;
    setError("");
    if (rating < 1) return setError("Choose a rating first.");
    if (message.trim().length < 3) return setError("Write at least 3 characters.");
    const website = String(new FormData(e.currentTarget).get("website") ?? "");
    setSending(true);
    const r = await postJson("/api/feedback", { rating, message, email, page: pathname, website });
    setSending(false);
    if (r.unavailable) return setEnabled(false);
    if (r.retryAfter) return setRetryAfter(r.retryAfter);
    if (!r.ok) return setError(r.error || FALLBACK_ERROR);
    setSent(true);
  }

  const cls = `feedback-card${compact ? " feedback-compact" : ""}`;
  if (enabled === null) return <div className={cls} aria-busy="true"><p className="feedback-note"><span className="form-loading">Checking availability…</span><noscript>Enable JavaScript to send feedback.</noscript></p></div>;
  if (!enabled) {
    return (
      <div className={cls} role="status">
        <p className="feedback-title">Feedback opens soon</p>
        <p className="feedback-note">The feedback form isn&apos;t connected yet. Please check back shortly.</p>
      </div>
    );
  }
  if (sent) {
    return (
      <div className={cls} role="status">
        <p className="feedback-title">Thanks, your feedback was sent.</p>
        <p className="feedback-note">{email ? "We may reply to the address you gave." : "We read every message."}</p>
      </div>
    );
  }

  return (
    <form className={cls} onSubmit={submit} noValidate>
      <fieldset className="feedback-rating">
        <legend>How useful is Priced In?</legend>
        <div className="feedback-stars">
          {LABELS.map((label, i) => (
            <label key={label} className={rating >= i + 1 ? "on" : ""}>
              <input type="radio" name="rating" value={i + 1} checked={rating === i + 1} onChange={() => setRating(i + 1)} />
              <span aria-hidden="true">★</span>
              <span className="sr-only">{`${i + 1} of 5: ${label}`}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <label htmlFor={`${id}-msg`} className="feedback-label">What should we fix, add or explain better?</label>
      <textarea id={`${id}-msg`} name="message" rows={compact ? 3 : 4} maxLength={2000} value={message} onChange={(e) => setMessage(e.target.value)} required />
      <label htmlFor={`${id}-email`} className="feedback-label">Email <span className="optional">(optional, only to reply to you)</span></label>
      <input id={`${id}-email`} name="email" type="email" autoComplete="email" maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} />
      <p className="feedback-note">Messages and optional reply emails are processed by Resend.</p>
      {/* Honeypot: hidden from people and assistive tech; submissions that fill it are dropped server-side. */}
      <div className="hp" aria-hidden="true">
        <label htmlFor={`${id}-website`}>Website</label>
        <input id={`${id}-website`} name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>
      <div className="feedback-actions">
        <button type="submit" className="primary-link" disabled={sending || retryAfter > 0}>{sending ? "Sending…" : "Send feedback"}</button>
      </div>
      {(retryMessage || error) && <p className="feedback-error" role="alert">{retryMessage || error}</p>}
    </form>
  );
}
