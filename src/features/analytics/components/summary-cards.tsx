import { CalendarCheck, MousePointerClick, Repeat, Users } from "lucide-react";

import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { messages } from "@/config/messages";
import type { QrSummary } from "@/features/analytics/types";
import { formatNumber } from "@/lib/format";

export function SummaryCards({ summary }: { summary: QrSummary }) {
  const t = messages.analytics;
  const items = [
    {
      label: t.totalOpenings,
      hint: t.totalOpeningsHint,
      value: summary.totalOpenings,
      icon: MousePointerClick,
    },
    {
      label: t.uniqueVisitors,
      hint: t.uniqueVisitorsHint,
      value: summary.uniqueVisitors,
      icon: Users,
    },
    {
      label: t.todayUniqueVisitors,
      hint: t.todayUniqueVisitorsHint,
      value: summary.todayUniqueVisitors,
      icon: CalendarCheck,
    },
    {
      label: t.returningVisitors,
      hint: t.returningVisitorsHint,
      value: summary.returningVisitors,
      icon: Repeat,
    },
  ];

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {items.map(({ label, hint, value, icon: Icon }) => (
        <Card key={label}>
          <CardHeader className="gap-1">
            <CardDescription className="flex items-center gap-2">
              <Icon className="size-4 text-[oklch(0.75_0.15_255)]" aria-hidden />
              {label}
            </CardDescription>
            <CardTitle className="text-3xl tabular-nums" data-testid={`metric-${label}`}>
              {formatNumber(value)}
            </CardTitle>
            <p className="text-xs text-muted-foreground">{hint}</p>
          </CardHeader>
        </Card>
      ))}
    </div>
  );
}
