"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const ERRORS: Record<string, string> = {
  invalid_credentials: "Invalid username or password.",
  totp_invalid: "Wrong code from the authenticator app — try the current one.",
  too_many_requests: "Too many attempts. Wait 15 minutes and try again.",
};

export function AdminLoginForm() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  // Shown once the server says this account uses two-factor sign-in.
  const [needCode, setNeedCode] = useState(false);
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setErr("");
    const res = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password, ...(needCode ? { code } : {}) }),
    });
    setLoading(false);
    if (res.ok) {
      router.push("/admin");
      router.refresh();
      return;
    }
    const j = await res.json().catch(() => ({}));
    if (j.error === "totp_required") {
      setNeedCode(true);
      return;
    }
    setErr(ERRORS[j.error] ?? "Invalid username or password.");
  }

  return (
    <form onSubmit={submit} className="glass space-y-4 rounded-3xl p-8">
      <div>
        <label className="label" htmlFor="admin-user">Username</label>
        <input id="admin-user" value={username} onChange={(e) => setUsername(e.target.value)} className="input" autoComplete="username" autoFocus required />
      </div>
      <div>
        <label className="label" htmlFor="admin-pass">Password</label>
        <input id="admin-pass" type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="input" autoComplete="current-password" required />
      </div>
      {needCode && (
        <div>
          <label className="label" htmlFor="admin-code">Code from the authenticator app</label>
          <input
            id="admin-code"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            className="input tracking-[0.4em]"
            inputMode="numeric"
            autoComplete="one-time-code"
            placeholder="123456"
            autoFocus
            required
          />
        </div>
      )}
      {err && <p role="alert" className="rounded-xl border border-neon/40 bg-neon/10 px-4 py-2 text-sm text-neon">{err}</p>}
      <button type="submit" disabled={loading} className="btn-primary w-full disabled:opacity-50">
        {loading ? "…" : needCode ? "Confirm" : "Log in"}
      </button>
    </form>
  );
}
