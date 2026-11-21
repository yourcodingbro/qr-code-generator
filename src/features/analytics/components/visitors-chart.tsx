"use client";

import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";

import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import type { ChartPoint } from "@/features/analytics/chart-series";

export function VisitorsChart({ data, label }: { data: ChartPoint[]; label: string }) {
  const config = { value: { label, color: "var(--chart-1)" } } satisfies ChartConfig;
  const total = data.reduce((sum, p) => sum + p.value, 0);

  return (
    <figure>
      <ChartContainer config={config} className="aspect-auto h-64 w-full">
        <AreaChart data={data} margin={{ left: 0, right: 8, top: 8 }} accessibilityLayer>
          <defs>
            <linearGradient id="fillValue" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="var(--color-value)" stopOpacity={0.35} />
              <stop offset="95%" stopColor="var(--color-value)" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} minTickGap={16} />
          <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={32} />
          <ChartTooltip cursor={false} content={<ChartTooltipContent indicator="line" />} />
          <Area
            dataKey="value"
            type="monotone"
            stroke="var(--color-value)"
            strokeWidth={2}
            fill="url(#fillValue)"
          />
        </AreaChart>
      </ChartContainer>
      <figcaption className="sr-only">
        {label}: {data.map((p) => `${p.label}: ${p.value}`).join(", ")} (összesen {total})
      </figcaption>
    </figure>
  );
}
