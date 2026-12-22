"use client";

import { useState } from "react";

export function SetPasswordForm({ email, token }: { email: string; token: string }) {
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== again) return setError("A két jelszó nem egyezik.");
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/password/set", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, token, password }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error ?? "A jelszó mentése sikertelen.");
      setDone(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "A jelszó mentése sikertelen.");
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <div className="auth-card">
        <p className="auth-success">A jelszó beállítva.</p>
        <a href="/login">Tovább a bejelentkezéshez</a>
      </div>
    );
  }

  return (
    <div className="auth-card">
      <h1 style={{ fontSize: "1.1rem", marginBottom: "16px" }}>Jelszó beállítása</h1>
      {error ? <p className="auth-error">{error}</p> : null}
      <form onSubmit={submit}>
        <div className="auth-field">
          <label htmlFor="password">Új jelszó (legalább 10 karakter)</label>
          <input
            id="password"
            type="password"
            autoComplete="new-password"
            minLength={10}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>
        <div className="auth-field">
          <label htmlFor="again">Új jelszó még egyszer</label>
          <input
            id="again"
            type="password"
            autoComplete="new-password"
            value={again}
            onChange={(e) => setAgain(e.target.value)}
            required
          />
        </div>
        <button className="auth-button" type="submit" disabled={busy}>
          {busy ? "Mentés..." : "Jelszó mentése"}
        </button>
      </form>
    </div>
  );
}
