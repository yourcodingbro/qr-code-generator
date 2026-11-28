// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const assignQrToCampaign = vi.fn();
const removeQrFromCampaign = vi.fn();
const refresh = vi.fn();
const toastError = vi.fn();
vi.mock("@/features/campaigns/actions", () => ({
  assignQrToCampaign: (...a: unknown[]) => assignQrToCampaign(...a),
  removeQrFromCampaign: (...a: unknown[]) => removeQrFromCampaign(...a),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
vi.mock("sonner", () => ({ toast: { error: (m: string) => toastError(m), success: vi.fn() } }));

import { QrCampaignControl } from "@/features/campaigns/components/qr-campaign-control";

const QID = "11111111-1111-4111-8111-111111111111";
const XMAS = { id: "6f1f2b1e-0c6a-4c8e-9a51-0e0b1c2d3e4f", name: "Karácsonyi akció 2026" };
const SPRING = { id: "7a2b3c4d-1e2f-4a5b-9c8d-0e1f2a3b4c5d", name: "Tavaszi akció" };

beforeAll(() => {
  // Radix Select needs these browser APIs, which jsdom does not implement.
  Element.prototype.hasPointerCapture ??= () => false;
  Element.prototype.releasePointerCapture ??= () => {};
  Element.prototype.scrollIntoView ??= () => {};
});

beforeEach(() => {
  for (const f of [assignQrToCampaign, removeQrFromCampaign, refresh, toastError]) f.mockReset();
});

async function choose(user: ReturnType<typeof userEvent.setup>, name: string) {
  await user.click(screen.getByRole("combobox", { name: "Hozzárendelés kampányhoz" }));
  await user.click(await screen.findByRole("option", { name }));
}

describe("QrCampaignControl", () => {
  it("assigns a standalone code after choosing and confirming, with pending feedback", async () => {
    let resolve!: (r: unknown) => void;
    assignQrToCampaign.mockReturnValue(new Promise((r) => (resolve = r)));
    const user = userEvent.setup();
    render(<QrCampaignControl qrCodeId={QID} campaign={null} campaigns={[XMAS, SPRING]} />);
    expect(screen.getByRole("button", { name: /Hozzárendelés$/ })).toBeDisabled();

    await choose(user, "Karácsonyi akció 2026");
    expect(
      screen.getByText("Az utm_campaign értéke ez lesz: karacsonyi-akcio-2026"),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Hozzárendelés$/ }));
    expect(assignQrToCampaign).toHaveBeenCalledWith(XMAS.id, QID);
    expect(await screen.findByRole("button", { name: /Hozzárendelés…/ })).toBeDisabled();

    resolve({ ok: true, data: undefined });
    await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
  });

  it("keeps the saved state and shows the server's error when assignment fails", async () => {
    assignQrToCampaign.mockResolvedValue({
      ok: false,
      error:
        "Ez a QR-kód már egy kampányhoz tartozik. Áthelyezéshez előbb vedd ki a jelenlegi kampányából.",
    });
    const user = userEvent.setup();
    render(<QrCampaignControl qrCodeId={QID} campaign={null} campaigns={[XMAS]} />);
    await choose(user, "Karácsonyi akció 2026");
    await user.click(screen.getByRole("button", { name: /Hozzárendelés$/ }));
    await waitFor(() => expect(toastError).toHaveBeenCalledTimes(1));
    expect(refresh).not.toHaveBeenCalled();
    expect(screen.getByText("Nincs kampány")).toBeInTheDocument();
  });

  it("shows the current campaign and removes the code from it", async () => {
    removeQrFromCampaign.mockResolvedValue({ ok: true, data: undefined });
    const user = userEvent.setup();
    render(<QrCampaignControl qrCodeId={QID} campaign={XMAS} campaigns={[XMAS, SPRING]} />);
    expect(screen.getByRole("link", { name: XMAS.name })).toHaveAttribute(
      "href",
      `/dashboard/campaigns/${XMAS.id}`,
    );
    // No way to pick another campaign while assigned: removal comes first.
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Eltávolítás a kampányból/ }));
    expect(removeQrFromCampaign).toHaveBeenCalledWith(XMAS.id, QID);
    await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
  });

  it("links to campaign creation when the user has no campaigns", () => {
    render(<QrCampaignControl qrCodeId={QID} campaign={null} campaigns={[]} />);
    expect(screen.getByRole("link", { name: "Új kampány" })).toHaveAttribute(
      "href",
      "/dashboard/campaigns/new",
    );
  });
});
