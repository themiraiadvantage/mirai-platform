"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { Check, Eye, EyeOff, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiRequest } from "@/lib/api";
import { PASSWORD_REQUIREMENTS } from "@/lib/password";

export function BuyerResetRequest({ signInHref }: { signInHref: string }) {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await apiRequest<{ message: string }>("/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
      });
      setNotice(response.message);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not request a reset link.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-8 space-y-5">
      <form onSubmit={submit} className="space-y-4" aria-busy={busy}>
        <div className="space-y-2">
          <Label htmlFor="recovery-email">Email address</Label>
          <Input
            id="recovery-email"
            type="email"
            name="email"
            autoComplete="email"
            required
            maxLength={254}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
            disabled={busy}
            className="h-12"
          />
        </div>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        {notice && (
          <p role="status" className="rounded-lg bg-brand-gold/10 p-4 text-sm leading-6">
            {notice}
          </p>
        )}
        <Button type="submit" size="lg" className="w-full" disabled={busy}>
          {busy && <Loader2 className="animate-spin" />}
          {busy ? "Requesting link…" : "Send reset link"}
        </Button>
      </form>
      <Link href={signInHref} className="block text-xs underline underline-offset-4">
        Back to sign in
      </Link>
    </div>
  );
}

export function BuyerResetForm() {
  const [token, setToken] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const value = new URLSearchParams(window.location.hash.slice(1)).get("token") ?? "";
    setToken(/^[a-f0-9]{64}$/.test(value) ? value : "");
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !token) return;
    if (!PASSWORD_REQUIREMENTS.every((rule) => rule.test(password)) || password.length > 128) {
      setError("Your new password must meet all the requirements below.");
      return;
    }
    if (password !== confirm) {
      setError("The passwords do not match.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await apiRequest("/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({ token, password }),
      });
      setDone(true);
      setPassword("");
      setConfirm("");
      setToken("");
      window.history.replaceState(window.history.state, "", window.location.pathname);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not reset your password.");
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div className="mt-8 space-y-5">
        <p role="status" className="rounded-lg bg-brand-gold/10 p-4 text-sm leading-6">
          Password updated. Sign in with your new password.
        </p>
        {/* Reload to discard any in-memory session invalidated by the reset. */}
        <Button asChild size="lg" className="w-full">
          <a href="/sign-in">Continue to sign in</a>
        </Button>
      </div>
    );
  }
  if (token === null)
    return (
      <p role="status" className="mt-8 text-sm">
        Reading your reset link…
      </p>
    );
  if (!token) {
    return (
      <div className="mt-8 space-y-5">
        <p role="alert" className="text-sm text-destructive">
          Open the reset link from your email or request a new one.
        </p>
        <Button asChild size="lg" className="w-full">
          <Link href="/forgot-password">Request a reset link</Link>
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="mt-8 space-y-5" aria-busy={busy}>
      <div className="space-y-2">
        <Label htmlFor="new-password">New password</Label>
        <div className="relative">
          <Input
            id="new-password"
            type={visible ? "text" : "password"}
            autoComplete="new-password"
            aria-describedby="reset-password-help"
            required
            minLength={8}
            maxLength={128}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            disabled={busy}
            className="h-12 !pr-12"
          />
          <button
            type="button"
            className="absolute inset-y-0 right-0 grid w-12 place-items-center text-muted-foreground"
            aria-label={visible ? "Hide passwords" : "Show passwords"}
            onClick={() => setVisible((value) => !value)}
          >
            {visible ? <EyeOff size={17} /> : <Eye size={17} />}
          </button>
        </div>
        <ul
          id="reset-password-help"
          className="grid grid-cols-2 gap-1 text-xs text-muted-foreground"
        >
          {PASSWORD_REQUIREMENTS.map((rule) => (
            <li key={rule.label} className="flex items-center gap-1">
              {rule.test(password) ? <Check size={13} aria-hidden /> : <span aria-hidden>○</span>}
              {rule.label}
            </li>
          ))}
        </ul>
      </div>
      <div className="space-y-2">
        <Label htmlFor="confirm-new-password">Confirm password</Label>
        <Input
          id="confirm-new-password"
          type={visible ? "text" : "password"}
          autoComplete="new-password"
          required
          maxLength={128}
          value={confirm}
          onChange={(event) => setConfirm(event.target.value)}
          disabled={busy}
          className="h-12"
        />
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <Button type="submit" size="lg" className="w-full" disabled={busy}>
        {busy && <Loader2 className="animate-spin" />}
        {busy ? "Updating password…" : "Update password"}
      </Button>
      <Link
        href="/forgot-password"
        className="block text-center text-xs underline underline-offset-4"
      >
        Request a new reset link
      </Link>
    </form>
  );
}
