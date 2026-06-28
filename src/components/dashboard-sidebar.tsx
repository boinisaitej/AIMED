"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LogOut, Lock, Bell } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { useAuth } from "@/lib/auth/provider";
import { usePatientStore } from "@/lib/store/patient-store";
import { ROLE_NAV, ROLE_META, type NavItem } from "@/lib/auth/roles";
import { LanguageSwitcher } from "@/components/language-switcher";
import { ThemeToggle } from "@/components/theme-toggle";
import { cn } from "@/lib/utils";

export function DashboardSidebar() {
  const { t } = useI18n();
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  const patient = usePatientStore();
  const role = user?.role ?? "patient";
  const unread = role === "patient" ? patient.unreadCount() : 0;
  const meta = ROLE_META[role];
  const RoleIcon = meta.icon;
  const items: NavItem[] = ROLE_NAV[role];

  // Patient nav labels are localized; staff labels come from the config.
  const labelFor = (item: NavItem) =>
    item.i18nKey ? (t.nav as Record<string, string>)[item.i18nKey] ?? item.label : item.label;

  return (
    <aside className="flex w-64 shrink-0 flex-col border-r bg-card">
      <div className="flex items-center justify-between gap-2 px-5 py-4 font-bold">
        <div className="flex min-w-0 items-center gap-2">
          <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground">+</div>
          <span className="truncate text-sm">{t.app.name}</span>
        </div>
        {role === "patient" && (
          <Link href="/dashboard/notifications" className="relative shrink-0 text-muted-foreground hover:text-foreground">
            <Bell className="h-5 w-5" />
            {unread > 0 && (
              <span className="absolute -right-1.5 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-destructive px-1 text-[10px] font-bold text-destructive-foreground">
                {unread}
              </span>
            )}
          </Link>
        )}
      </div>

      {/* Current role */}
      <div className="mx-3 mb-2 flex items-center gap-3 rounded-lg border p-3">
        <span className={cn("grid h-9 w-9 place-items-center rounded-lg", meta.color)}>
          <RoleIcon className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{user?.name ?? "Guest"}</p>
          <p className="truncate text-xs text-muted-foreground">{meta.label}</p>
        </div>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-2">
        {items.map((item) => {
          const active =
            item.href === "/dashboard" ? pathname === "/dashboard" : pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition",
                active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-secondary hover:text-foreground"
              )}
            >
              <Icon className="h-4 w-4" />
              {labelFor(item)}
            </Link>
          );
        })}
      </nav>

      <div className="space-y-2 border-t p-3">
        <div className="flex items-center gap-2">
          <LanguageSwitcher />
          <ThemeToggle />
        </div>
        <Link
          href="/dashboard/security"
          className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-muted-foreground hover:bg-secondary hover:text-foreground"
        >
          <Lock className="h-4 w-4" /> {t.common.changePassword}
        </Link>
        <button
          onClick={() => {
            logout();
            router.replace("/login");
          }}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive transition hover:bg-destructive hover:text-destructive-foreground"
        >
          <LogOut className="h-4 w-4" /> {t.common.logout}
        </button>
      </div>
    </aside>
  );
}
