// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const updateProfileNames = vi.fn();
const refresh = vi.fn();
vi.mock("@/features/profile/actions", () => ({
  updateProfileNames: (...a: unknown[]) => updateProfileNames(...a),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh, push: vi.fn() }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { ProfileForm } from "@/features/profile/components/profile-form";

beforeEach(() => {
  updateProfileNames.mockReset();
  refresh.mockReset();
});

describe("ProfileForm", () => {
  it("shows the email read-only", () => {
    render(
      <ProfileForm email="anna@example.com" defaultValues={{ firstName: "", lastName: "" }} />,
    );
    const email = screen.getByLabelText("E-mail-cím");
    expect(email).toHaveValue("anna@example.com");
    expect(email).toHaveAttribute("readonly");
  });

  it("validates names in Hungarian without calling the server", async () => {
    const user = userEvent.setup();
    render(<ProfileForm email="a@x.hu" defaultValues={{ firstName: "Anna", lastName: "" }} />);
    await user.clear(screen.getByLabelText("Keresztnév"));
    await user.click(screen.getByRole("button", { name: "Mentés" }));
    expect(await screen.findByText("Add meg a keresztneved.")).toBeInTheDocument();
    expect(updateProfileNames).not.toHaveBeenCalled();
  });

  it("saves once and refreshes the layout so the header shows the new name", async () => {
    let resolve!: (v: unknown) => void;
    updateProfileNames.mockReturnValue(new Promise((r) => (resolve = r)));
    const user = userEvent.setup();
    render(<ProfileForm email="a@x.hu" defaultValues={{ firstName: "Anna", lastName: "" }} />);
    await user.clear(screen.getByLabelText("Keresztnév"));
    await user.type(screen.getByLabelText("Keresztnév"), "Annamária");
    await user.type(screen.getByLabelText("Vezetéknév (opcionális)"), "Kovács");
    const save = screen.getByRole("button", { name: "Mentés" });
    await user.click(save);
    await user.click(save);

    await waitFor(() => expect(updateProfileNames).toHaveBeenCalledTimes(1));
    expect(updateProfileNames).toHaveBeenCalledWith({ firstName: "Annamária", lastName: "Kovács" });
    resolve({ ok: true, data: undefined });
    await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
  });
});
