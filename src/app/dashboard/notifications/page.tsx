"use client";

import { Bell, Calendar, FileText, Pill, BellRing, CheckCheck, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useI18n } from "@/lib/i18n/provider";
import { usePatientStore, type Notification } from "@/lib/store/patient-store";
import { cn } from "@/lib/utils";

const ICONS: Record<Notification["type"], typeof Bell> = {
  appointment: Calendar,
  report_ready: FileText,
  reminder: BellRing,
  prescription: Pill,
  general: Bell,
};

export default function NotificationsPage() {
  const { t } = useI18n();
  const patient = usePatientStore();

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">{t.notif.title}</h1>
        </div>
        {patient.unreadCount() > 0 && (
          <Button variant="outline" size="sm" onClick={patient.markAllRead}>
            <CheckCheck className="h-4 w-4" /> {t.notif.markRead}
          </Button>
        )}
      </div>

      {patient.notifications.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t.notif.empty}</p>
      ) : (
        <div className="space-y-2">
          {patient.notifications.map((n) => {
            const Icon = ICONS[n.type] ?? Bell;
            return (
              <Card key={n.id} className={cn(!n.read && "border-primary/40 bg-primary/5")}>
                <CardContent className="flex items-start gap-3 p-4">
                  <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-secondary">
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{n.title}</span>
                      {!n.read && <span className="h-2 w-2 rounded-full bg-primary" />}
                    </div>
                    {n.body && <p className="text-sm text-muted-foreground">{n.body}</p>}
                    <div className="mt-1 flex items-center gap-3">
                      <p className="text-xs text-muted-foreground">{new Date(n.createdAt).toLocaleString()}</p>
                      {n.actionPhone && (
                        <a
                          href={`tel:${n.actionPhone}`}
                          className="inline-flex items-center gap-1 rounded-md bg-primary px-2 py-1 text-xs font-medium text-primary-foreground hover:opacity-90"
                        >
                          <Phone className="h-3 w-3" /> {t.labsDir.call}{n.lab ? ` · ${n.lab}` : ""}
                        </a>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
