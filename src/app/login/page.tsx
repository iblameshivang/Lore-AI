"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-offwhite text-sm text-ink-muted">
          Loading...
        </div>
      }
    >
      <LoginContent />
    </Suspense>
  );
}

function LoginContent() {
  const searchParams = useSearchParams();
  const portalParam = searchParams.get("portal") === "lawyer" ? "lawyer" : "client";
  const configured = isSupabaseConfigured();

  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setError(null);
    setMessage(null);

    if (!configured) {
      setError("Supabase environment variables are not configured yet.");
      return;
    }

    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setError("Please enter a valid email address.");
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();

      if (mode === "signup") {
        const { data: signUpData, error: signUpError } =
          await supabase.auth.signUp({
            email: cleanEmail,
            password,
            options: {
              emailRedirectTo:
                typeof window !== "undefined"
                  ? `${window.location.origin}/login?portal=${portalParam}`
                  : undefined,
              data: {
                full_name: fullName.trim() || cleanEmail.split("@")[0],
                role: portalParam,
              },
            },
          });
        if (signUpError) {
          const msg = signUpError.message.toLowerCase();
          if (msg.includes("rate limit")) {
            throw new Error(
              "Supabase email rate limit exceeded. If you already created this account, switch to Sign In."
            );
          }
          if (msg.includes("already registered") || msg.includes("already exists")) {
            throw new Error(
              "An account with this email already exists. Please switch to Sign In."
            );
          }
          throw signUpError;
        }

        if (signUpData.session && signUpData.user) {
          const { data: profile } = await supabase
            .from("users")
            .select("role")
            .eq("id", signUpData.user.id)
            .single();

          const role = profile?.role ?? portalParam;
          window.location.assign(
            role === "lawyer" ? "/lawyer/dashboard" : "/client/dashboard"
          );
          return;
        } else {
          setMessage(
            "Account created! Please check your email to confirm your address before signing in."
          );
          setMode("login");
        }
      } else {
        const { data, error: signInError } =
          await supabase.auth.signInWithPassword({
            email: cleanEmail,
            password,
          });
        if (signInError) throw signInError;

        const userId = data.user?.id;
        if (!userId) {
          throw new Error("Login succeeded but user session was not returned.");
        }

        const { data: profile, error: profileError } = await supabase
          .from("users")
          .select("role")
          .eq("id", userId)
          .single();

        if (profileError || !profile || !profile.role) {
          await supabase.auth.signOut();
          throw new Error(
            "User profile or role not found in public.users. Please contact support."
          );
        }

        if (portalParam === "client" && profile.role !== "client") {
          await supabase.auth.signOut();
          throw new Error(
            "This account belongs to the Lawyer Portal. Please use Lawyer Login."
          );
        }

        if (portalParam === "lawyer" && profile.role !== "lawyer") {
          await supabase.auth.signOut();
          throw new Error(
            "This account belongs to the Client Portal. Please use Client Login."
          );
        }

        window.location.assign(
          profile.role === "lawyer" ? "/lawyer/dashboard" : "/client/dashboard"
        );
        return;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async () => {
    if (loading) return;
    setError(null);
    setMessage(null);

    if (!configured) {
      setError("Supabase environment variables are not configured yet.");
      return;
    }

    const demoEmail =
      portalParam === "lawyer"
        ? "lore.demo.lawyer@gmail.com"
        : "lore.demo.client@gmail.com";
    const demoPassword = "LoreDemoUser#129";
    const demoName = portalParam === "lawyer" ? "Demo Lawyer" : "Demo Client";

    setLoading(true);
    try {
      const supabase = createClient();

      // Try signing in first
      const { data: signInData, error: signInError } =
        await supabase.auth.signInWithPassword({
          email: demoEmail,
          password: demoPassword,
        });

      if (!signInError && signInData.user) {
        window.location.assign(
          portalParam === "lawyer" ? "/lawyer/dashboard" : "/client/dashboard"
        );
        return;
      }

      // If demo user doesn't exist yet, create it automatically
      const { data: signUpData, error: signUpError } =
        await supabase.auth.signUp({
          email: demoEmail,
          password: demoPassword,
          options: {
            emailRedirectTo:
              typeof window !== "undefined"
                ? `${window.location.origin}/login?portal=${portalParam}`
                : undefined,
            data: {
              full_name: demoName,
              role: portalParam,
            },
          },
        });

      if (signUpError) throw signUpError;

      if (signUpData.session && signUpData.user) {
        window.location.assign(
          portalParam === "lawyer" ? "/lawyer/dashboard" : "/client/dashboard"
        );
        return;
      }

      setMessage(
        "Demo account created, but Supabase requires email confirmation. Please turn OFF 'Confirm email' in Supabase Auth settings."
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Demo login failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-offwhite">
      <Navbar />

      <main className="flex-1 flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-md rounded-xl border border-border-warm bg-surface-white p-8 shadow-sm">
          <div className="mb-6 text-center">
            <span className="inline-block text-[11px] font-semibold uppercase tracking-wider px-2.5 py-1 rounded-full bg-beige text-ink-brown border border-border-warm mb-3">
              {portalParam === "lawyer" ? "Lawyer Portal" : "Client Portal"}
            </span>
            <h1 className="text-2xl font-semibold text-ink-black">
              {mode === "login"
                ? portalParam === "lawyer"
                  ? "Lawyer Sign In"
                  : "Client Sign In"
                : portalParam === "lawyer"
                ? "Lawyer Sign Up"
                : "Create Client Account"}
            </h1>
            <p className="text-xs text-ink-muted mt-1">
              {mode === "login"
                ? "Sign in with your Supabase account credentials."
                : `Create a new ${portalParam === "lawyer" ? "Lawyer" : "Client"} account.`}
            </p>
          </div>

          {!configured && (
            <div className="mb-5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
              Supabase is not configured yet. Add{" "}
              <code>NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
              <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> to{" "}
              <code>.env.local</code>.
            </div>
          )}

          {error && (
            <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              {error}
            </div>
          )}

          {message && (
            <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
              {message}
            </div>
          )}

          <div className="mb-5">
            <button
              type="button"
              onClick={handleDemoLogin}
              disabled={loading || !configured}
              className="w-full py-2.5 px-4 rounded-lg border border-ink-brown bg-beige text-ink-brown text-sm font-medium hover:bg-ink-brown hover:text-offwhite transition-colors disabled:opacity-60"
            >
              {loading
                ? "Connecting..."
                : portalParam === "lawyer"
                ? "Quick Demo Access (Lawyer)"
                : "Quick Demo Access (Client)"}
            </button>
            <div className="my-4 flex items-center gap-3">
              <div className="h-px flex-1 bg-border-warm" />
              <span className="text-[11px] uppercase tracking-wider text-ink-muted whitespace-nowrap">
                or use email
              </span>
              <div className="h-px flex-1 bg-border-warm" />
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === "signup" && (
              <div>
                <label className="block text-xs font-medium text-ink-muted mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                  placeholder="Jane Doe"
                  className="w-full rounded-lg border border-border-warm bg-offwhite px-3.5 py-2.5 text-sm text-ink-black focus:outline-none focus:border-ink-brown"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-ink-muted mb-1">
                Email
              </label>
              <input
                type="email"
                name="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder="you@example.com"
                className="w-full rounded-lg border border-border-warm bg-offwhite px-3.5 py-2.5 text-sm text-ink-black focus:outline-none focus:border-ink-brown"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-ink-muted mb-1">
                Password
              </label>
              <input
                type="password"
                name="password"
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
                placeholder="••••••••"
                className="w-full rounded-lg border border-border-warm bg-offwhite px-3.5 py-2.5 text-sm text-ink-black focus:outline-none focus:border-ink-brown"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-lg bg-ink-brown text-offwhite text-sm font-medium hover:bg-accent-brown-hover transition-colors disabled:opacity-60"
            >
              {loading
                ? "Please wait..."
                : mode === "login"
                ? "Sign In"
                : "Create Account"}
            </button>
          </form>

          <div className="mt-6 pt-4 border-t border-border-warm flex items-center justify-between text-xs text-ink-muted">
            <button
              type="button"
              onClick={() => {
                setMode(mode === "login" ? "signup" : "login");
                setError(null);
                setMessage(null);
              }}
              className="font-medium text-ink-brown hover:underline"
            >
              {mode === "login" ? "Need an account? Sign up" : "Already have an account? Sign in"}
            </button>
            <Link href="/" className="hover:underline">
              &larr; Home
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
