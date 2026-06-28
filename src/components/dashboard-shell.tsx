"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { DashboardSidebar } from "@/components/dashboard-sidebar";
import { GlobalVoice } from "@/components/global-voice";
import { useAuth } from "@/lib/auth/provider";

const DEMO_HOSPITAL_ID = "11111111-1111-1111-1111-111111111111";

// Client shell that guards the dashboard (must be logged in) and renders the
// role-aware sidebar + always-on voice control.
export function DashboardShell({ children }: { children: React.ReactNode }) {
  const { user, ready } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (ready && !user) router.replace("/login");
  }, [ready, user, router]);

  if (!ready || !user) {
    return (
      <div className="grid h-screen place-items-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="flex h-screen overflow-hidden bg-secondary/20">
      <DashboardSidebar />
      <main className="flex-1 overflow-y-auto">
        <div className="container max-w-5xl py-8">{children}</div>
      </main>
      <GlobalVoice hospitalId={DEMO_HOSPITAL_ID} />
    </div>
  );
}
