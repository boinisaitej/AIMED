"use client";

import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { demoQueue } from "@/lib/demo/data";

// Reception live queue (Module 11). Call-next advances the serving token.
export default function QueuePage() {
  const [queue, setQueue] = useState(demoQueue.map((q) => ({ ...q })));

  function callNext() {
    setQueue((prev) => {
      const next = [...prev];
      const servingIdx = next.findIndex((q) => q.status === "serving");
      if (servingIdx >= 0) next[servingIdx].status = "done";
      const waitingIdx = next.findIndex((q) => q.status === "waiting");
      if (waitingIdx >= 0) {
        next[waitingIdx].status = "serving";
        next[waitingIdx].wait = 0;
      }
      return next;
    });
  }

  const serving = queue.find((q) => q.status === "serving");

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Live Queue</h1>
        <Button onClick={callNext}>Call next</Button>
      </div>

      {serving && (
        <Card>
          <CardContent className="flex items-center gap-4 p-6">
            <span className="grid h-16 w-16 place-items-center rounded-2xl bg-primary text-3xl font-bold text-primary-foreground">
              {serving.token}
            </span>
            <div>
              <p className="text-xs text-muted-foreground">Now serving</p>
              <p className="text-lg font-semibold">{serving.name}</p>
              <p className="text-sm text-muted-foreground">{serving.dept}</p>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="space-y-2">
        {queue.map((q) => (
          <div key={q.token} className="flex items-center justify-between rounded-lg border bg-card p-3 text-sm">
            <span className="flex items-center gap-3">
              <span className="grid h-9 w-9 place-items-center rounded-lg bg-secondary font-bold">{q.token}</span>
              <span>
                <span className="font-medium">{q.name}</span>
                <p className="text-xs text-muted-foreground">{q.dept}</p>
              </span>
            </span>
            <span className="flex items-center gap-3">
              {q.status === "waiting" && <span className="text-xs text-muted-foreground">~{q.wait} min</span>}
              <Badge tone={q.status === "serving" ? "routine" : q.status === "done" ? "" : "soon"}>{q.status}</Badge>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
