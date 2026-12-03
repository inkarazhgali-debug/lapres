"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useQuestionnaire } from "@/stores/questionnaire";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface EmailPasswordFormProps {
  /** Validated same-site path to go to after signing in. */
  redirectTo: string;
}

const UNEXPECTED = "Something went wrong. Please check your connection and try again.";

function readCredentials(form: HTMLFormElement) {
  return {
    email: (form.elements.namedItem("email") as HTMLInputElement).value.trim(),
    password: (form.elements.namedItem("password") as HTMLInputElement).value,
  };
}

export default function EmailPasswordForm({ redirectTo }: EmailPasswordFormProps) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);

  function enterApp() {
    // Never carry another account's in-memory answers into this session.
    useQuestionnaire.getState().reset();
    router.push(redirectTo);
    router.refresh();
  }

  async function handleSignIn(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (loading) return;
    setError("");
    setNotice("");
    setLoading(true);

    try {
      const { email, password } = readCredentials(e.currentTarget);
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        setError(error.message);
        return;
      }
      enterApp();
    } catch (err) {
      console.error("Sign-in failed:", err);
      setError(UNEXPECTED);
    } finally {
      setLoading(false);
    }
  }

  async function handleSignUp(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (loading) return;
    setError("");
    setNotice("");
    setLoading(true);

    try {
      const { email, password } = readCredentials(e.currentTarget);
      const supabase = createClient();
      const confirmUrl = new URL("/auth/callback", window.location.origin);
      confirmUrl.searchParams.set("next", redirectTo);
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: confirmUrl.toString() },
      });
      if (error) {
        setError(error.message);
        return;
      }
      if (data.session) {
        // Email confirmation is disabled for this project: signed in already.
        enterApp();
        return;
      }
      // Email confirmation is required. The same message is shown whether or
      // not the address was already registered, so accounts can't be probed.
      setNotice(
        "Check your email for a confirmation link. After confirming, you'll be signed in automatically."
      );
    } catch (err) {
      console.error("Sign-up failed:", err);
      setError(UNEXPECTED);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="w-full space-y-4">
      <Tabs
        defaultValue="signin"
        className="w-full"
        onValueChange={() => {
          setError("");
          setNotice("");
        }}
      >
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="signin">Sign In</TabsTrigger>
          <TabsTrigger value="signup">Sign Up</TabsTrigger>
        </TabsList>

        {/* ── Sign In ── */}
        <TabsContent value="signin">
          <form onSubmit={handleSignIn} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label htmlFor="signin-email">Email</Label>
              <Input
                id="signin-email"
                name="email"
                type="email"
                autoComplete="email"
                required
                placeholder="you@example.com"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="signin-password">Password</Label>
              <Input
                id="signin-password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                placeholder="••••••••"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-md bg-royal px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-royal/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? "Signing in…" : "Sign In"}
            </button>
          </form>
        </TabsContent>

        {/* ── Sign Up ── */}
        <TabsContent value="signup">
          <form onSubmit={handleSignUp} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label htmlFor="signup-email">Email</Label>
              <Input
                id="signup-email"
                name="email"
                type="email"
                autoComplete="email"
                required
                placeholder="you@example.com"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="signup-password">Password</Label>
              <Input
                id="signup-password"
                name="password"
                type="password"
                autoComplete="new-password"
                required
                placeholder="At least 6 characters"
                minLength={6}
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-md bg-royal px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-royal/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? "Creating account…" : "Create Account"}
            </button>
          </form>
        </TabsContent>
      </Tabs>

      {/* Inline error — rendered for both tabs */}
      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="rounded-md bg-accentLight px-3 py-2 text-sm text-ink">
          {notice}
        </p>
      )}
    </div>
  );
}
