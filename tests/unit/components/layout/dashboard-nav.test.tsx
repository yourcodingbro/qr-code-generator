// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ usePathname: () => "/dashboard/qr-codes" }));

import { DashboardNav } from "@/components/layout/dashboard-nav";

describe("DashboardNav", () => {
  it("marks the active route with background and text colour, never a border", async () => {
    render(<DashboardNav orientation="vertical" />);
    const active = await screen.findByRole("link", { current: "page" });
    expect(active).toHaveTextContent("QR-kódok");
    expect(active.className).toMatch(/bg-primary\/15/);
    for (const link of screen.getAllByRole("link")) {
      expect(link.className).not.toMatch(/\bborder\b|border-|shadow|ring-/);
    }
  });

  it("keeps hover feedback on inactive items", async () => {
    render(<DashboardNav orientation="horizontal" />);
    const inactive = await screen.findByRole("link", { name: "Beállítások" });
    expect(inactive).not.toHaveAttribute("aria-current");
    expect(inactive.className).toMatch(/hover:bg-sidebar-accent/);
  });
});
