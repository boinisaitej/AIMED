"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Mail, Lock, Loader2, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { LanguageSwitcher } from "@/components/language-switcher";
import { ThemeToggle } from "@/components/theme-toggle";
import { useI18n } from "@/lib/i18n/provider";
import { useAuth } from "@/lib/auth/provider";
import { DEMO_ACCOUNTS, ROLE_META } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

export default function LoginPage() {
  const { t } = useI18n();
  const router = useRouter();
  const { login } = useAuth();
  const [mode, setMode] = useState<"signin" | "register">("signin");
  const [authMethod, setAuthMethod] = useState<"link" | "password">("link");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // One-click demo login → role-specific dashboard. No backend needed.
  function loginAsDemo(accountId: string) {
    const account = DEMO_ACCOUNTS.find((a) => a.id === accountId);
    if (!account) return;
    login(account);
    router.push("/dashboard");
  }

  async function emailAuthOtp() {
    setLoading(true);
    setError(null);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithOtp({
        email,
        options: {
          emailRedirectTo: `${window.location.origin}/dashboard`,
          data: name ? { full_name: name } : undefined,
        },
      });
      if (error) throw error;
      setSent(true);
    } catch (e: any) {
      setError(e?.message ?? t.auth.notConfigured);
    } finally {
      setLoading(false);
    }
  }

  async function emailAuthPassword() {
    setLoading(true);
    setError(null);
    try {
      const supabase = createClient();
      if (mode === "register") {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { full_name: name },
            emailRedirectTo: `${window.location.origin}/dashboard`,
          },
        });
        if (error) throw error;
        setSent(true);
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (error) throw error;
        router.push("/dashboard");
      }
    } catch (e: any) {
      setError(e?.message ?? t.auth.authFailed);
    } finally {
      setLoading(false);
    }
  }

  async function googleLogin() {
    try {
      const supabase = createClient();
      await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: `${window.location.origin}/dashboard` },
      });
    } catch {
      setError(t.auth.notConfigured);
    }
  }

  return (
    <div className="min-h-screen bg-secondary/30 p-4">
      <div className="absolute right-4 top-4 flex items-center gap-2">
        <ThemeToggle />
        <LanguageSwitcher />
      </div>

      <div className="mx-auto grid max-w-5xl gap-6 py-10 lg:grid-cols-2">
        {/* ---- Auth card (sign in / register) ---- */}
        <Card className="self-start">
          <CardHeader>
            <CardTitle>{t.app.name}</CardTitle>
            <CardDescription>{t.app.tagline}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex rounded-lg border p-1 text-sm">
              <button
                onClick={() => setMode("signin")}
                className={cn("flex-1 rounded-md py-1.5", mode === "signin" && "bg-primary text-primary-foreground")}
              >
                {t.auth.signIn}
              </button>
              <button
                onClick={() => setMode("register")}
                className={cn("flex-1 rounded-md py-1.5", mode === "register" && "bg-primary text-primary-foreground")}
              >
                {t.auth.register}
              </button>
            </div>

            {sent ? (
              <p className="rounded-lg bg-emerald-50 p-4 text-sm text-emerald-800">
                ✉️ {t.auth.checkEmail} <b>{email}</b> {t.auth[mode === "register" ? "emailSignUpLink" : "emailSignInLink"]}.
              </p>
            ) : (
              <>
                {/* Auth method toggle */}
                <div className="flex gap-2 rounded-lg border p-1 text-xs">
                  <button
                    onClick={() => setAuthMethod("link")}
                    className={cn("flex-1 rounded-md py-1.5", authMethod === "link" && "bg-primary text-primary-foreground")}
                  >
                    {t.auth.magicLink}
                  </button>
                  <button
                    onClick={() => setAuthMethod("password")}
                    className={cn("flex-1 rounded-md py-1.5", authMethod === "password" && "bg-primary text-primary-foreground")}
                  >
                    {t.auth.password}
                  </button>
                </div>

                {mode === "register" && (
                  <Input placeholder={t.auth.fullName} value={name} onChange={(e) => setName(e.target.value)} />
                )}
                <Input
                  type="email"
                  placeholder={t.auth.emailPlaceholder}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
                {authMethod === "password" && (
                  <Input
                    type="password"
                    placeholder={t.auth.password}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                )}

                <Button
                  className="w-full"
                  onClick={authMethod === "link" ? emailAuthOtp : emailAuthPassword}
                  disabled={loading || !email || (authMethod === "password" && !password)}
                >
                  {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : authMethod === "link" ? <Mail className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                  {authMethod === "link"
                    ? mode === "register"
                      ? t.auth.createAccountLink
                      : t.auth.emailLink
                    : mode === "register"
                    ? t.auth.createAccount
                    : t.auth.signIn}
                </Button>

                {/* Google OAuth — uncomment after configuring in Supabase */}
                {false && (
                  <>
                    <div className="relative py-1 text-center text-xs text-muted-foreground">
                      <span className="bg-card px-2">{t.auth.or}</span>
                      <div className="absolute inset-x-0 top-1/2 -z-10 h-px bg-border" />
                    </div>
                    <Button variant="outline" className="w-full" onClick={googleLogin}>
                      {t.auth.continueWithGoogle}
                    </Button>
                  </>
                )}
                {error && <p className="text-sm text-amber-600">{error}</p>}
              </>
            )}
          </CardContent>
        </Card>

        {/* ---- Demo accounts ---- */}
        <Card className="self-start">
          <CardHeader>
            <CardTitle>{t.auth.tryDemo}</CardTitle>
            <CardDescription>{t.auth.tryDemoDesc}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {DEMO_ACCOUNTS.map((a) => {
              const meta = ROLE_META[a.role];
              const Icon = meta.icon;
              return (
                <button
                  key={a.id}
                  onClick={() => loginAsDemo(a.id)}
                  className="group flex w-full items-center gap-3 rounded-lg border p-3 text-left transition hover:border-primary hover:bg-secondary/60"
                >
                  <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-lg", meta.color)}>
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="flex-1">
                    <span className="flex items-center gap-2">
                      <b className="text-sm">{meta.label}</b>
                      <span className="text-xs text-muted-foreground">· {a.name}</span>
                    </span>
                    <span className="block text-xs text-muted-foreground">{a.detail} · {a.hospital}</span>
                  </span>
                  <ArrowRight className="h-4 w-4 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-primary" />
                </button>
              );
            })}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
