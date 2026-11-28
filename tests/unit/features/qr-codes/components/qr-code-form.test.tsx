// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const updateQrCode = vi.fn();
const refresh = vi.fn();
const toastError = vi.fn();
vi.mock("@/features/qr-codes/actions/qr-code-actions", () => ({
  updateQrCode: (...args: unknown[]) => updateQrCode(...args),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
vi.mock("sonner", () => ({ toast: { error: (m: string) => toastError(m), success: vi.fn() } }));
vi.mock("qr-code-styling", () => ({
  default: class {
    append() {}
    update() {}
  },
}));

import { QrCodeForm } from "@/features/qr-codes/components/qr-code-form";
import { DEFAULT_QR_STYLE } from "@/lib/qr/qr-style";

const ID = "6f1f2b1e-0c6a-4c8e-9a51-0e0b1c2d3e4f";
const defaults = {
  name: "Szórólap",
  destinationUrl: "https://pelda.hu/akcio",
  utm: { utm_source: "qr", utm_medium: "", utm_campaign: "tavasz", utm_content: "", utm_term: "" },
  style: DEFAULT_QR_STYLE,
};

function setup() {
  const user = userEvent.setup();
  render(
    <QrCodeForm
      qrCodeId={ID}
      qrBaseUrl="https://qr.example.com"
      redirectUrl="https://qr.example.com/r/AbCdEfGh12"
      fileName="qr-AbCdEfGh12"
      defaultValues={defaults}
    />,
  );
  return { user, save: () => user.click(screen.getByRole("button", { name: "Mentés" })) };
}

beforeEach(() => {
  updateQrCode.mockReset().mockResolvedValue({ ok: true, data: undefined });
  refresh.mockReset();
  toastError.mockReset();
});

describe("QrCodeForm (edit)", () => {
  it("sends only the new name for a name-only edit and keeps it after saving", async () => {
    const { user, save } = setup();
    const name = screen.getByLabelText("Név");
    await user.clear(name);
    await user.type(name, "Szórólap – Győr");
    await save();

    await waitFor(() => expect(refresh).toHaveBeenCalled());
    expect(updateQrCode).toHaveBeenCalledWith(ID, { name: "Szórólap – Győr" });
    // The saved name is the new baseline: still shown, nothing left to save.
    expect(name).toHaveValue("Szórólap – Győr");
    await waitFor(() => expect(screen.getByRole("button", { name: "Mentés" })).toBeDisabled());
  });

  it("sends the destination and only the changed UTM field", async () => {
    const { user, save } = setup();
    const destination = screen.getByLabelText("Cél URL");
    await user.clear(destination);
    await user.type(destination, "https://pelda.hu/nyar");
    await user.type(screen.getByLabelText(/utm_medium|Médium/i), "print");
    await save();

    await waitFor(() => expect(updateQrCode).toHaveBeenCalledTimes(1));
    expect(updateQrCode).toHaveBeenCalledWith(ID, {
      destinationUrl: "https://pelda.hu/nyar",
      utm: { utm_medium: "print" },
    });
  });

  it("shows a localized error when saving fails and keeps the edit", async () => {
    updateQrCode.mockResolvedValue({
      ok: false,
      error: "A módosítások mentése nem sikerült. Kérjük, próbáld újra.",
    });
    const { user, save } = setup();
    const name = screen.getByLabelText("Név");
    await user.clear(name);
    await user.type(name, "Új név");
    await save();

    await waitFor(() =>
      expect(toastError).toHaveBeenCalledWith(
        "A módosítások mentése nem sikerült. Kérjük, próbáld újra.",
      ),
    );
    expect(name).toHaveValue("Új név");
    expect(refresh).not.toHaveBeenCalled();
  });

  describe("Data / Preview tabs", () => {
    const tabEl = (name: string) => screen.getByRole("tab", { name });
    const margin = () => screen.getByLabelText(/Margó/i) as HTMLInputElement;

    it("opens on Data and keeps unsaved edits across tab switches; one save sends both", async () => {
      const { user, save } = setup();
      expect(tabEl("Adatok")).toHaveAttribute("aria-selected", "true");
      expect(screen.getByLabelText("Név")).toBeVisible();

      const name = screen.getByLabelText("Név");
      await user.clear(name);
      await user.type(name, "Új név");

      await user.click(tabEl("Előnézet"));
      expect(tabEl("Előnézet")).toHaveAttribute("aria-selected", "true");
      fireEvent.change(margin(), { target: { value: "8" } });
      expect(screen.getByText("8%")).toBeInTheDocument(); // live preview controls updated

      await user.click(tabEl("Adatok"));
      expect(screen.getByLabelText("Név")).toHaveValue("Új név");
      await user.click(tabEl("Előnézet"));
      expect(margin()).toHaveValue("8");

      await save(); // from the Preview tab
      await waitFor(() => expect(updateQrCode).toHaveBeenCalledTimes(1));
      expect(updateQrCode).toHaveBeenCalledWith(ID, {
        name: "Új név",
        style: { ...DEFAULT_QR_STYLE, margin: 8 },
      });
    });

    it("supports arrow-key navigation between the tabs", async () => {
      const { user } = setup();
      tabEl("Adatok").focus();
      await user.keyboard("{ArrowRight}");
      expect(tabEl("Előnézet")).toHaveFocus();
      expect(tabEl("Előnézet")).toHaveAttribute("aria-selected", "true");
    });

    it("opens the Data tab and focuses an invalid name when saving from Preview", async () => {
      const { user, save } = setup();
      await user.clear(screen.getByLabelText("Név"));
      await user.click(tabEl("Előnézet"));
      await save();
      await waitFor(() => expect(tabEl("Adatok")).toHaveAttribute("aria-selected", "true"));
      expect(screen.getByLabelText("Név")).toHaveFocus();
      expect(updateQrCode).not.toHaveBeenCalled();
    });

    it("opens the Preview tab and focuses the colour when the contrast is too low", async () => {
      const { user, save } = setup();
      await user.click(tabEl("Előnézet"));
      fireEvent.change(document.getElementById("qr-style-fg")!, { target: { value: "#ffffff" } });
      await user.click(tabEl("Adatok"));
      await save();
      await waitFor(() => expect(tabEl("Előnézet")).toHaveAttribute("aria-selected", "true"));
      expect(document.getElementById("qr-style-fg")).toHaveFocus();
      expect(updateQrCode).not.toHaveBeenCalled();
    });
  });

  describe("after campaign assignment or removal (router.refresh brings new props)", () => {
    const props = {
      qrCodeId: ID,
      qrBaseUrl: "https://qr.example.com",
      redirectUrl: "https://qr.example.com/r/AbCdEfGh12",
      fileName: "qr-AbCdEfGh12",
    };
    const standalone = { ...defaults, utm: { ...defaults.utm, utm_campaign: "" } };
    const utmCampaign = () => screen.getByLabelText("Kampány (utm_campaign)");
    const preview = () => screen.getByTestId("final-destination");

    it("shows the saved utm_campaign and effective URL, keeping unrelated unsaved edits", async () => {
      const user = userEvent.setup();
      const { rerender } = render(<QrCodeForm {...props} defaultValues={standalone} />);
      expect(preview()).toHaveTextContent("https://pelda.hu/akcio?utm_source=qr");
      await user.clear(screen.getByLabelText("Név"));
      await user.type(screen.getByLabelText("Név"), "Szerkesztés alatt");

      // Assigned to "Karácsonyi akció 2026" on the server.
      rerender(
        <QrCodeForm
          {...props}
          inCampaign
          defaultValues={{
            ...standalone,
            utm: { ...standalone.utm, utm_campaign: "karacsonyi-akcio-2026" },
          }}
        />,
      );
      await waitFor(() => expect(utmCampaign()).toHaveValue("karacsonyi-akcio-2026"));
      expect(utmCampaign()).toHaveAttribute("readonly");
      expect(preview()).toHaveTextContent(
        "https://pelda.hu/akcio?utm_source=qr&utm_campaign=karacsonyi-akcio-2026",
      );
      expect(screen.getByLabelText("Név")).toHaveValue("Szerkesztés alatt");

      // Removed again: the stored utm_campaign is cleared.
      rerender(<QrCodeForm {...props} defaultValues={standalone} />);
      await waitFor(() => expect(utmCampaign()).toHaveValue(""));
      expect(utmCampaign()).not.toHaveAttribute("readonly");
      expect(preview()).toHaveTextContent("https://pelda.hu/akcio?utm_source=qr");
      expect(preview()).not.toHaveTextContent("utm_campaign");
      expect(screen.getByLabelText("Név")).toHaveValue("Szerkesztés alatt");

      // The synced field is not an unsaved change: saving sends only the name.
      await user.click(screen.getByRole("button", { name: "Mentés" }));
      await waitFor(() => expect(updateQrCode).toHaveBeenCalledTimes(1));
      expect(updateQrCode).toHaveBeenCalledWith(ID, { name: "Szerkesztés alatt" });
    });
  });
});
