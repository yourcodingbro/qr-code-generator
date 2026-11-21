import { describe, expect, it } from "vitest";

import { toChartData } from "@/features/analytics/chart-series";

describe("chart data", () => {
  it("adds Hungarian day labels without shifting the date", () => {
    const data = toChartData([{ day: "2026-03-29", value: 3 }]);
    expect(data[0].day).toBe("2026-03-29");
    expect(data[0].label).toMatch(/29/);
    expect(data[0].value).toBe(3);
  });
});
