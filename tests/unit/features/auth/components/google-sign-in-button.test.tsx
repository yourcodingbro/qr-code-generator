// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const signInWithOAuth = vi.fn();
const toastError = vi.fn();
vi.mock("@/supabase/browser", () => ({
  createSupabaseBrowserClient: () => ({ auth: { signInWithOAuth } }),
}));
vi.mock("sonner", () => ({ toast: { error: (m: string) => toastError(m) } }));

import { GoogleSignInButton } from "@/features/auth/components/google-sign-in-button";

beforeEach(() => {
  signInWithOAuth.mockReset();
  toastError.mockReset();
});

describe("GoogleSignInButton", () => {
  it("starts Google OAuth once with the current origin's callback and stays disabled", async () => {
    signInWithOAuth.mockReturnValue(new Promise(() => {})); // redirect in progress
    const user = userEvent.setup();
    render(<GoogleSignInButton />);
    const button = screen.getByRole("button", { name: "Folytatás Google-lel" });

    await user.click(button);
    await user.click(button);

    expect(signInWithOAuth).toHaveBeenCalledTimes(1);
    expect(signInWithOAuth).toHaveBeenCalledWith({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
    expect(button).toBeDisabled();
  });

  it("re-enables the button and shows a Hungarian error when starting fails", async () => {
    signInWithOAuth.mockResolvedValue({ error: new Error("provider disabled") });
    const user = userEvent.setup();
    render(<GoogleSignInButton />);
    const button = screen.getByRole("button", { name: "Folytatás Google-lel" });

    await user.click(button);

    await waitFor(() => expect(button).toBeEnabled());
    expect(toastError).toHaveBeenCalledWith(
      "Nem sikerült elindítani a Google-bejelentkezést. Kérjük, próbáld újra.",
    );
  });
});
