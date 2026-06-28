"use client";

import { useMemo, useState } from "react";
import {
  Navigation, MapPin, Volume2, Search, ArrowRight, ArrowDownUp,
  Toilet, Banknote, Coffee, FlaskConical, Building2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useI18n } from "@/lib/i18n/provider";
import { speak } from "@/lib/voice/speech";
import { NAV_NODES, route, resolveDestination, nearestAmenity, type NavKind } from "@/lib/nav/graph";

const QUICK: { kind: NavKind; icon: typeof Toilet }[] = [
  { kind: "washroom", icon: Toilet },
  { kind: "atm", icon: Banknote },
  { kind: "cafeteria", icon: Coffee },
  { kind: "pharmacy", icon: FlaskConical },
];

export default function NavigatePage() {
  const { t, locale } = useI18n();
  const [from, setFrom] = useState("entrance");
  const [query, setQuery] = useState("");
  const [toId, setToId] = useState<string | null>(null);
  const [error, setError] = useState(false);

  const result = useMemo(() => (toId ? route(from, toId) : null), [from, toId]);

  function go() {
    const dest = resolveDestination(query);
    if (!dest) { setError(true); setToId(null); return; }
    setError(false);
    setToId(dest.id);
  }

  function findNearest(kind: NavKind) {
    const n = nearestAmenity(from, kind);
    if (n) { setError(false); setQuery(n.node.label); setToId(n.node.id); }
  }

  const destinations = NAV_NODES.filter((n) => n.kind !== "lift");

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">{t.navg.title}</h1>
        <p className="text-sm text-muted-foreground">{t.navg.subtitle}</p>
      </div>

      <Card>
        <CardContent className="space-y-4 p-4">
          {/* From */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="flex items-center gap-1 text-sm font-medium"><MapPin className="h-3.5 w-3.5" /> {t.navg.from}</label>
              <select
                value={from} onChange={(e) => setFrom(e.target.value)}
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              >
                {destinations.map((n) => <option key={n.id} value={n.id}>{n.label} · Floor {n.floor}</option>)}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="flex items-center gap-1 text-sm font-medium"><Navigation className="h-3.5 w-3.5" /> {t.navg.to}</label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  list="places" value={query} onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && go()}
                  placeholder={t.navg.find}
                  className="h-10 w-full rounded-md border border-input bg-background pl-9 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                />
                <datalist id="places">{destinations.map((n) => <option key={n.id} value={n.label} />)}</datalist>
              </div>
            </div>
          </div>

          <Button onClick={go}><Navigation className="h-4 w-4" /> {t.navg.go}</Button>

          {/* Nearest amenities */}
          <div className="flex flex-wrap gap-2">
            {QUICK.map(({ kind, icon: Icon }) => (
              <button
                key={kind}
                onClick={() => findNearest(kind)}
                className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm capitalize transition hover:bg-secondary"
              >
                <Icon className="h-3.5 w-3.5" /> {t.navg.nearest} {kind}
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      {error && <p className="text-sm text-destructive">{t.navg.noRoute}</p>}

      {result && (
        <Card>
          <CardHeader className="flex-row items-center justify-between pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <Building2 className="h-4 w-4" /> {NAV_NODES.find((n) => n.id === from)?.label} <ArrowRight className="h-4 w-4" /> {NAV_NODES.find((n) => n.id === toId)?.label}
            </CardTitle>
            <button onClick={() => speak(result.steps.map((s) => s.text).join(" "), locale)} className="text-primary">
              <Volume2 className="h-5 w-5" />
            </button>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex gap-3 text-sm">
              <Badge tone="routine">{t.navg.distance}: {result.distance} m</Badge>
              <Badge tone="routine">{t.navg.eta}: ~{Math.max(1, Math.round(result.etaSeconds / 60))} min</Badge>
            </div>
            <ol className="space-y-2">
              {result.steps.map((s, i) => (
                <li key={i} className="flex items-start gap-3 text-sm">
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                    {s.kind === "lift" ? <ArrowDownUp className="h-3 w-3" /> : i + 1}
                  </span>
                  <span className={s.kind === "arrive" ? "font-semibold" : ""}>{s.text}</span>
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
