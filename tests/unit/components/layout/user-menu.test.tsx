// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { ProfileView } from "@/features/profile/types";

let profile: ProfileView | null;
vi.mock("@/features/profile/queries", () => ({ getCurrentProfile: async () => profile }));
vi.mock("@/features/auth/actions/auth-actions", () => ({ signOut: vi.fn() }));

import { UserMenu } from "@/components/layout/user-menu";

const base: ProfileView = {
  id: "11111111-1111-4111-8111-111111111111",
  email: "anna.kovacs@example.com",
  firstName: "Anna",
  lastName: "Kovács",
  displayName: "Anna",
  avatar: { kind: "initials", src: null, initials: "AK" },
  avatarType: null,
  presetAvatarId: null,
  provider: null,
  providerAvatarUrl: null,
};

async function renderMenu() {
  render(await UserMenu());
}

describe("UserMenu (header)", () => {
  it("shows the first name and avatar instead of the email address", async () => {
    profile = base;
    await renderMenu();
    expect(screen.getByTestId("user-menu-name")).toHaveTextContent("Anna");
    expect(screen.queryByText("anna.kovacs@example.com")).not.toBeInTheDocument();
    expect(screen.getByText("AK")).toBeInTheDocument();
  });

  it("re-renders from the latest profile data (e.g. after a profile update)", async () => {
    profile = { ...base, firstName: "Annamária", displayName: "Annamária" };
    await renderMenu();
    expect(screen.getByTestId("user-menu-name")).toHaveTextContent("Annamária");
  });

  it("falls back to the neutral Hungarian name without a profile", async () => {
    profile = null;
    await renderMenu();
    expect(screen.getByTestId("user-menu-name")).toHaveTextContent("Felhasználó");
  });
});
