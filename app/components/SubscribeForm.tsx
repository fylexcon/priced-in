"use client";

import { useId, useState } from "react";
import { postJson, useEndpointEnabled, useRetryAfter } from "./useEndpointEnabled";

/** "Get updates" signup: one email field plus explicit consent, posted to /api/subscribe (Resend audience). */
export function SubscribeForm() {
  const id = useId();
  const [enabled, setEnabled] = useEndpointEnabled("/api/subscribe");
  const { retryAfter, setRetryAfter, retryMessage } = useRetryAfter();
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (sending || retryAfter) return;
    setError("");
    const emailInput = e.currentTarget.elements.namedItem("email") as HTMLInputElement;
    if (!emailInput.validity.valid) return setError("Enter a valid email address.");
    if (!consent) return setError("Tick the box to confirm you want product update emails.");
    const website = String(new FormData(e.currentTarget).get("website") ?? "");
    setSending(true);
    const r = await postJson("/api/subscribe", { email, consent, website });
    setSending(false);
    if (r.unavailable) return setEnabled(false);
    if (r.retryAfter) return setRetryAfter(r.retryAfter);
    if (!r.ok) return setError(r.error || "Could not sign you up right now. Please try again later.");
    setDone(true);
  }

  if (enabled === null) return <div className="subscribe-card" aria-busy="true"><p className="feedback-note"><span className="form-loading">Checking availability…</span><noscript>Enable JavaScript to subscribe.</noscript></p></div>;
  if (!enabled) {
    return (
      <div className="subscribe-card" role="status">
        <p className="feedback-title">Update emails open soon</p>
        <p className="feedback-note">Sign-up isn&apos;t connected yet. Please check back shortly.</p>
      </div>
    );
  }
  if (done) {
    return (
      <div className="subscribe-card" role="status">
        <p className="feedback-title">Sign-up saved. Confirmation is pending.</p>
        <p className="feedback-note">We&apos;ll ask you to confirm before we email you. Emails are processed by Resend.</p>
      </div>
    );
  }
  return (
    <form className="subscribe-card" onSubmit={submit} noValidate>
      <label htmlFor={`${id}-email`} className="feedback-label">Email</label>
      <div className="subscribe-row">
        <input id={`${id}-email`} name="email" type="email" autoComplete="email" maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} required />
        <button type="submit" className="primary-link" disabled={sending || retryAfter > 0}>{sending ? "Signing up…" : "Get updates"}</button>
      </div>
      <label className="consent">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
        <span>I want product updates after I confirm. Resend processes my email address.</span>
      </label>
      <div className="hp" aria-hidden="true">
        <label htmlFor={`${id}-website`}>Website</label>
        <input id={`${id}-website`} name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>
      {(retryMessage || error) && <p className="feedback-error" role="alert">{retryMessage || error}</p>}
    </form>
  );
}
