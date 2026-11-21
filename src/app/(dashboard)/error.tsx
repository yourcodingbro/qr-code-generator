"use client";

import { AlertTriangle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { messages } from "@/config/messages";

export default function DashboardError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center rounded-xl border bg-card p-10 text-center"
    >
      <AlertTriangle className="size-8 text-destructive" aria-hidden />
      <h2 className="mt-4 text-lg font-medium">{messages.common.error}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{messages.auth.genericError}</p>
      <Button className="mt-6" size="lg" onClick={reset}>
        {messages.common.retry}
      </Button>
    </div>
  );
}
