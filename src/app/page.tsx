"use client";

import Link from "next/link";
import {
  Stethoscope,
  FileText,
  Apple,
  Mic,
  Pill,
  Activity,
  ArrowRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { LanguageSwitcher } from "@/components/language-switcher";
import { ThemeToggle } from "@/components/theme-toggle";
import { useI18n } from "@/lib/i18n/provider";

export default function LandingPage() {
  const { t } = useI18n();

  const features = [
    { icon: Stethoscope, title: t.nav.symptomChecker },
    { icon: FileText, title: t.nav.reports },
    { icon: Apple, title: t.nav.dietPlan },
    { icon: Pill, title: t.nav.medication },
    { icon: Mic, title: t.nav.assistant },
    { icon: Activity, title: t.nav.timeline },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-secondary/30">
      <header className="container flex items-center justify-between py-4">
        <div className="flex items-center gap-2 font-bold text-lg">
          <div className="grid h-9 w-9 place-items-center rounded-lg bg-primary text-primary-foreground">
            +
          </div>
          {t.app.name}
        </div>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <LanguageSwitcher />
          <Link href="/login">
            <Button>{t.nav.dashboard}</Button>
          </Link>
        </div>
      </header>

      <main className="container py-16">
        <div className="mx-auto max-w-3xl text-center">
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
            {t.app.tagline}
          </h1>
          <p className="mt-4 text-lg text-muted-foreground">
            {t.voice.subtitle}
          </p>
          <div className="mt-8 flex justify-center gap-3">
            <Link href="/dashboard">
              <Button size="lg">
                {t.nav.dashboard} <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link href="/dashboard/assistant">
              <Button size="lg" variant="outline">
                <Mic className="h-4 w-4" /> {t.nav.assistant}
              </Button>
            </Link>
          </div>
        </div>

        <div className="mx-auto mt-16 grid max-w-4xl grid-cols-2 gap-4 sm:grid-cols-3">
          {features.map((f) => (
            <Card key={f.title} className="transition hover:shadow-md">
              <CardContent className="flex flex-col items-center gap-3 p-6 text-center">
                <div className="grid h-12 w-12 place-items-center rounded-full bg-primary/10 text-primary">
                  <f.icon className="h-6 w-6" />
                </div>
                <span className="text-sm font-medium">{f.title}</span>
              </CardContent>
            </Card>
          ))}
        </div>
      </main>
    </div>
  );
}
