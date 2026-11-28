"use client";

import { useEffect, useState } from "react";

// Two-factor sign-in for the signed-in admin: add the key to an authenticator
// app (Google Authenticator, Authy, 1Password…), confirm with its first code.

type Setup = { secret: string; uri: string };

export function TwoFactorModal({ onClose }: { onClose: () => void }) {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [setup, setSetup] = useState<Setup | null>(null);
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState("");

  useEffect(() => {
    fetch("/api/admin/2fa", { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => setEnabled(!!j.enabled))
      .catch(() => setErr("Could not load the setting."));
  }, []);

  async function call(body: Record<string, string>) {
    setBusy(true);
    setErr("");
    const res = await fetch("/api/admin/2fa", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    setBusy(false);
    const j = await res.json().catch(() => ({}));
    if (!res.ok) {
      setErr(j.error === "too_many_requests" ? "Too many attempts, wait a few minutes." : j.error === "invalid_credentials" ? "Wrong password or code." : "Wrong code — use the current one from the app.");
      return null;
    }
    return j;
  }

  const start = async () => {
    const j = await call({ action: "start" });
    if (j) setSetup(j);
  };
  const confirm = async () => {
    const j = await call({ action: "confirm", code });
    if (j) {
      setEnabled(true);
      setSetup(null);
      setCode("");
      setDone("Two-factor sign-in is on. Other devices have been signed out.");
    }
  };
  const disable = async () => {
    const j = await call({ action: "disable", password, code });
    if (j) {
      setEnabled(false);
      setCode("");
      setPassword("");
      setDone("Two-factor sign-in is off.");
    }
  };

  const codeInput = (
    <input
      value={code}
      onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
      className="input tracking-[0.4em]"
      inputMode="numeric"
      autoComplete="one-time-code"
      placeholder="123456"
      aria-label="Code from the authenticator app"
    />
  );

  return (
    <div className="fixed inset-0 z-[110] flex items-start justify-center overflow-y-auto bg-black/70 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="my-16 w-full max-w-md rounded-3xl border border-white/10 bg-ink-900 p-6 shadow-card" onClick={(e) => e.stopPropagation()}>
        <div className="mb-5 flex items-center justify-between">
          <h3 className="wordmark text-xl text-neutral-50">Two-factor sign-in</h3>
          <button onClick={onClose} aria-label="Close" className="text-neutral-400 hover:text-neon">✕</button>
        </div>

        {done && <p className="mb-4 rounded-xl border border-emerald-400/30 bg-emerald-400/10 px-4 py-2 text-sm text-emerald-300">{done}</p>}

        {enabled === null ? (
          <p className="text-sm text-neutral-400">Loading…</p>
        ) : enabled ? (
          <div className="space-y-3">
            <p className="text-sm text-neutral-300">On. Signing in asks for a code from your authenticator app.</p>
            <p className="pt-2 text-xs uppercase tracking-widest text-neutral-500">Switch off</p>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="input" placeholder="Password" autoComplete="current-password" aria-label="Password" />
            {codeInput}
            <button onClick={disable} disabled={busy || !password || code.length !== 6} className="btn-ghost w-full disabled:opacity-50">Switch off</button>
          </div>
        ) : setup ? (
          <div className="space-y-4">
            <ol className="list-decimal space-y-2 pl-5 text-sm text-neutral-300">
              <li>
                In the authenticator app choose “Add account” → “Enter a setup key” and paste the key below
                (on this phone you can <a href={setup.uri} className="text-ember underline underline-offset-2">open it in the app</a> instead).
              </li>
              <li>Type the 6-digit code the app shows.</li>
            </ol>
            <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-black/40 p-3">
              <code className="min-w-0 flex-1 break-all font-mono text-sm text-ember-soft">{setup.secret.match(/.{1,4}/g)?.join(" ")}</code>
              <button onClick={() => navigator.clipboard?.writeText(setup.secret).catch(() => {})} className="btn-ghost shrink-0 px-3 py-1.5 text-xs">Copy</button>
            </div>
            {codeInput}
            <button onClick={confirm} disabled={busy || code.length !== 6} className="btn-primary w-full disabled:opacity-50">Switch on</button>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-sm text-neutral-300">Off. With it on, a stolen password alone is not enough to get into the panel.</p>
            <button onClick={start} disabled={busy} className="btn-primary w-full disabled:opacity-50">Set up</button>
          </div>
        )}

        {err && <p role="alert" className="mt-4 rounded-xl border border-neon/40 bg-neon/10 px-4 py-2 text-sm text-neon">{err}</p>}
      </div>
    </div>
  );
}
