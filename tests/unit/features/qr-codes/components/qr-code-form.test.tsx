// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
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
      slug="AbCdEfGh12"
      qrUrl="https://qr.example.com/r/AbCdEfGh12"
      fileName="qr-AbCdEfGh12"
      defaultValues={defaults}
    />,
  );
  return { user, save: () => user.click(saveButtons()[0]) };
}

/** [top, bottom] Save buttons; both submit the same form. */
const saveButtons = () => screen.getAllByRole("button", { name: /^Mentés/ });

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
    await waitFor(() => expect(saveButtons()[0]).toBeDisabled());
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

  describe("design drawer and the two Save buttons", () => {
    const margin = () => screen.getByLabelText(/Margó/i) as HTMLInputElement;
    const openDrawer = (user: ReturnType<typeof userEvent.setup>) =>
      user.click(screen.getByRole("button", { name: "Megjelenés szerkesztése" }));

    it("starts the drawer from the current design; Apply updates the form and page preview", async () => {
      const { user } = setup();
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      await openDrawer(user);
      const drawer = await screen.findByRole("dialog");
      expect(within(drawer).getByText(`${DEFAULT_QR_STYLE.margin}%`)).toBeInTheDocument();

      fireEvent.change(margin(), { target: { value: "8" } });
      expect(within(drawer).getByText("8%")).toBeInTheDocument(); // live, inside the drawer
      await user.click(within(drawer).getByRole("button", { name: "Alkalmazás" }));
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

      // Applied: the page shows unsaved design changes and both Save buttons are enabled.
      expect(screen.getByText(/Nem mentett módosítások – a letöltés/)).toBeInTheDocument();
      for (const button of saveButtons()) expect(button).toBeEnabled();

      // Reopening starts from the applied design.
      await openDrawer(user);
      expect(within(await screen.findByRole("dialog")).getByText("8%")).toBeInTheDocument();
    });

    it("Cancel discards only the changes of that drawer session", async () => {
      const { user } = setup();
      await openDrawer(user);
      fireEvent.change(margin(), { target: { value: "8" } });
      await user.click(screen.getByRole("button", { name: "Alkalmazás" }));

      await openDrawer(user);
      fireEvent.change(margin(), { target: { value: "2" } });
      await user.click(screen.getByRole("button", { name: "Mégse" }));
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

      await openDrawer(user);
      expect(within(await screen.findByRole("dialog")).getByText("8%")).toBeInTheDocument();
    });

    it("Esc also discards the session; without applied changes nothing is saved", async () => {
      const { user } = setup();
      await openDrawer(user);
      fireEvent.change(margin(), { target: { value: "8" } });
      await user.keyboard("{Escape}");
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
      for (const button of saveButtons()) expect(button).toBeDisabled();
    });

    it("saves data and design together from the bottom button, once, sharing the pending state", async () => {
      let resolve!: (r: unknown) => void;
      updateQrCode.mockReturnValue(new Promise((r) => (resolve = r)));
      const { user } = setup();
      await user.clear(screen.getByLabelText("Név"));
      await user.type(screen.getByLabelText("Név"), "Új név");
      await openDrawer(user);
      fireEvent.change(margin(), { target: { value: "8" } });
      await user.click(screen.getByRole("button", { name: "Alkalmazás" }));

      const [top, bottom] = saveButtons();
      await user.click(bottom);
      await waitFor(() => expect(top).toBeDisabled());
      expect(bottom).toBeDisabled();
      await user.click(top); // ignored while pending
      expect(updateQrCode).toHaveBeenCalledTimes(1);
      expect(updateQrCode).toHaveBeenCalledWith(ID, {
        name: "Új név",
        style: { ...DEFAULT_QR_STYLE, margin: 8 },
      });

      resolve({ ok: true, data: undefined });
      await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
      await waitFor(() => expect(saveButtons()[0]).toBeDisabled()); // saved, nothing dirty
    });

    it("validates once for both buttons: an invalid name blocks saving from the top", async () => {
      const { user } = setup();
      await user.clear(screen.getByLabelText("Név"));
      await user.click(saveButtons()[0]);
      expect(await screen.findByText("Adj nevet a QR-kódnak.")).toBeInTheDocument();
      expect(screen.getByLabelText("Név")).toHaveFocus();
      expect(updateQrCode).not.toHaveBeenCalled();
    });
  });

  describe("after campaign assignment or removal (router.refresh brings new props)", () => {
    const props = {
      qrCodeId: ID,
      qrBaseUrl: "https://qr.example.com",
      slug: "AbCdEfGh12",
      qrUrl: "https://qr.example.com/r/AbCdEfGh12",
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
      await user.click(saveButtons()[1]);
      await waitFor(() => expect(updateQrCode).toHaveBeenCalledTimes(1));
      expect(updateQrCode).toHaveBeenCalledWith(ID, { name: "Szerkesztés alatt" });
    });
  });

  describe("Event codes (edit after printing)", () => {
    it("saves the whole event content when one of its fields changed", async () => {
      const user = userEvent.setup();
      render(
        <QrCodeForm
          qrCodeId={ID}
          qrBaseUrl="https://qr.example.com"
          slug="AbCdEfGh12"
          qrUrl="https://qr.example.com/r/AbCdEfGh12"
          fileName="qr-AbCdEfGh12"
          type="event"
          defaultValues={{
            name: "Vásár",
            style: DEFAULT_QR_STYLE,
            event: {
              title: "Karácsonyi vásár",
              description: "",
              start: "2026-12-24T18:00",
              end: "2026-12-24T20:00",
              timeZone: "Europe/Budapest",
              venue: "Győr",
              onlineUrl: "",
              coverImagePath: null,
            },
          }}
        />,
      );
      expect(screen.queryByLabelText("Cél URL")).not.toBeInTheDocument();
      const venue = screen.getByLabelText("Helyszín (opcionális)");
      await user.clear(venue);
      await user.type(venue, "Sopron, Fő tér");
      await user.click(saveButtons()[0]);
      await waitFor(() => expect(updateQrCode).toHaveBeenCalledTimes(1));
      expect(updateQrCode).toHaveBeenCalledWith(ID, {
        event: expect.objectContaining({ title: "Karácsonyi vásár", venue: "Sopron, Fő tér" }),
      });
    });
  });
  describe("page preview on the detail page", () => {
    it("shows the saved event page first, follows unsaved edits, and encodes /events/<slug>", async () => {
      const user = userEvent.setup();
      const qrUrl = "https://qr.example.com/events/AbCdEfGh12";
      render(
        <QrCodeForm
          qrCodeId={ID}
          qrBaseUrl="https://qr.example.com"
          slug="AbCdEfGh12"
          qrUrl={qrUrl}
          fileName="qr"
          type="event"
          defaultValues={{
            name: "Vásár",
            style: DEFAULT_QR_STYLE,
            event: {
              title: "Karácsonyi vásár",
              description: "",
              start: "2026-12-24T18:00",
              end: "2026-12-24T20:00",
              timeZone: "Europe/Budapest",
              venue: "Győr",
              onlineUrl: "",
              coverImagePath: null,
            },
          }}
        />,
      );
      const preview = screen.getByTestId("page-preview");
      expect(
        within(preview).getByRole("heading", { name: "Karácsonyi vásár" }),
      ).toBeInTheDocument();
      const qrImage = screen.getByRole("img", { name: `Előnézet: ${qrUrl}` });
      expect(
        preview.compareDocumentPosition(qrImage) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();

      const title = screen.getByLabelText("Esemény címe");
      await user.clear(title);
      await user.type(title, "Áthelyezett vásár");
      expect(
        within(preview).getByRole("heading", { name: "Áthelyezett vásár" }),
      ).toBeInTheDocument();
      expect(updateQrCode).not.toHaveBeenCalled();
    });
  });
});
