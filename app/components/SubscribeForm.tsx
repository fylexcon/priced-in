"use client";

import { useId, useState } from "react";
import { postJson, useEndpointEnabled } from "./useEndpointEnabled";

/** "Get updates" signup: one email field plus explicit consent, posted to /api/subscribe (Resend audience). */
export function SubscribeForm() {
  const id = useId();
  const [enabled, setEnabled] = useEndpointEnabled("/api/subscribe");
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    if (!/^\S+@\S+\.\S{2,}$/.test(email.trim())) return setError("Enter a valid email address.");
    if (!consent) return setError("Tick the box to confirm you want product update emails.");
    const website = String(new FormData(e.currentTarget).get("website") ?? "");
    setSending(true);
    const r = await postJson("/api/subscribe", { email, consent, website });
    setSending(false);
    if (r.status === 503) return setEnabled(false);
    if (!r.ok) return setError(r.error || "Could not sign you up right now. Please try again later.");
    setDone(true);
  }

  if (enabled === null) return <div className="subscribe-card" aria-busy="true"><p className="feedback-note">Loading…</p></div>;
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
        <p className="feedback-title">You&apos;re on the list.</p>
        <p className="feedback-note">We only email product updates. Every email has an unsubscribe link.</p>
      </div>
    );
  }
  return (
    <form className="subscribe-card" onSubmit={submit} noValidate>
      <label htmlFor={`${id}-email`} className="feedback-label">Email</label>
      <div className="subscribe-row">
        <input id={`${id}-email`} name="email" type="email" autoComplete="email" maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} required />
        <button type="submit" className="primary-link" disabled={sending}>{sending ? "Signing up…" : "Get updates"}</button>
      </div>
      <label className="consent">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
        <span>Email me product updates. We only email product updates; unsubscribe any time.</span>
      </label>
      <div className="hp" aria-hidden="true">
        <label htmlFor={`${id}-website`}>Website</label>
        <input id={`${id}-website`} name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>
      {error && <p className="feedback-error" role="alert">{error}</p>}
    </form>
  );
}
