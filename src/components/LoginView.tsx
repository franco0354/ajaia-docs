"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, FileText } from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { getAvatarToneClass, getInitials } from "@/lib/format";
import type { PublicUser } from "@/types/domain";

interface LoginViewProps {
  demoUsers: PublicUser[];
}

export function LoginView({ demoUsers }: LoginViewProps) {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("alice@ajaia.demo");
  const [password, setPassword] = useState("demo1234");
  const [loading, setLoading] = useState(false);
  const [switchingEmail, setSwitchingEmail] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleDemoLogin(demoEmail: string) {
    setError(null);
    setSwitchingEmail(demoEmail);
    try {
      const res = await fetch("/api/auth/switch-demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: demoEmail }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Unable to sign into demo account.");
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setError("Network error while signing in.");
    } finally {
      setSwitchingEmail(null);
    }
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const endpoint = mode === "login" ? "/api/auth/login" : "/api/auth/register";
      const payload =
        mode === "login" ? { email, password } : { name, email, password };
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Authentication failed.");
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setError("Network error. Try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center bg-bg px-4 py-10">
      <ThemeToggle className="absolute right-4 top-4 border border-border bg-surface" />

      <main className="w-full max-w-3xl">
        <div className="mb-8 flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-border-strong bg-surface text-text">
            <FileText className="h-4 w-4" />
          </span>
          <div>
            <h1 className="font-serif text-xl font-semibold tracking-tight text-text">
              Ajaia Docs
            </h1>
            <p className="text-xs text-text-subtle">
              Sign in to access shared documents
            </p>
          </div>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          {/* Demo accounts */}
          <section
            aria-label="Demo accounts"
            className="panel-surface flex flex-col justify-between p-5"
          >
            <div>
              <h2 className="text-xs font-semibold text-text">Demo accounts</h2>
              <p className="mt-1 text-xs text-text-subtle">
                Select a seeded user to inspect owned and shared document permissions.
              </p>

              <div className="mt-4 space-y-2">
                {demoUsers.map((demo) => (
                  <button
                    key={demo.id}
                    type="button"
                    disabled={switchingEmail !== null}
                    onClick={() => void handleDemoLogin(demo.email)}
                    className="group ui-transition ui-press flex w-full items-center gap-3 rounded-lg border border-border bg-bg/60 p-2.5 text-left hover:border-border-strong hover:bg-surface-subtle disabled:opacity-60"
                  >
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-accent-fg ${getAvatarToneClass(demo.id)}`}
                    >
                      {getInitials(demo.name)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-text">{demo.name}</p>
                      <p className="truncate font-mono text-[11px] text-text-subtle">
                        {demo.email}
                      </p>
                    </div>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 text-text-subtle transition-transform group-hover:translate-x-0.5 group-hover:text-text" />
                  </button>
                ))}
              </div>
            </div>

            <p className="mt-4 border-t border-border pt-3 text-[11px] text-text-subtle">
              Demo password: <code className="font-mono text-text">demo1234</code>
            </p>
          </section>

          {/* Email / Password form */}
          <section aria-label="Email sign in" className="panel-surface p-5">
            <div
              role="tablist"
              aria-label="Authentication mode"
              className="grid grid-cols-2 rounded-lg border border-border bg-surface-subtle p-0.5"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === "login"}
                onClick={() => {
                  setMode("login");
                  setError(null);
                }}
                className={`ui-transition h-8 rounded-md text-xs font-medium ${
                  mode === "login"
                    ? "bg-surface text-text shadow-2xs"
                    : "text-text-muted hover:text-text"
                }`}
              >
                Sign in
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === "register"}
                onClick={() => {
                  setMode("register");
                  setError(null);
                  setEmail("");
                  setPassword("");
                }}
                className={`ui-transition h-8 rounded-md text-xs font-medium ${
                  mode === "register"
                    ? "bg-surface text-text shadow-2xs"
                    : "text-text-muted hover:text-text"
                }`}
              >
                Create account
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
              {mode === "register" && (
                <div>
                  <label
                    htmlFor="auth-name"
                    className="mb-1 block text-xs font-medium text-text-muted"
                  >
                    Full name
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Jordan Lee"
                    className="h-9 w-full rounded-lg border border-border bg-surface px-3 text-xs text-text placeholder:text-text-subtle"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="auth-email"
                  className="mb-1 block text-xs font-medium text-text-muted"
                >
                  Email
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@company.com"
                  className="h-9 w-full rounded-lg border border-border bg-surface px-3 text-xs text-text placeholder:text-text-subtle"
                />
              </div>

              <div>
                <label
                  htmlFor="auth-password"
                  className="mb-1 block text-xs font-medium text-text-muted"
                >
                  Password
                </label>
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="h-9 w-full rounded-lg border border-border bg-surface px-3 text-xs text-text placeholder:text-text-subtle"
                />
              </div>

              {error && (
                <div className="rounded-lg border border-danger/30 bg-danger-soft px-3 py-2 text-xs text-danger">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="ui-transition ui-press flex h-9 w-full items-center justify-center rounded-lg bg-accent px-4 text-xs font-medium text-accent-fg hover:bg-accent-hover disabled:opacity-60"
              >
                {loading
                  ? "Working…"
                  : mode === "login"
                    ? "Sign in"
                    : "Create account"}
              </button>
            </form>
          </section>
        </div>
      </main>
    </div>
  );
}
