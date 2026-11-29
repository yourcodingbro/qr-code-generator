// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const createQrCode = vi.fn();
const push = vi.fn();

vi.mock("@/features/qr-codes/actions/qr-code-actions", () => ({
  createQrCode: (...args: unknown[]) => createQrCode(...args),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, refresh: vi.fn() }) }));
const submitFeedback = vi.fn();
vi.mock("@/features/qr-codes/feedback/actions", () => ({
  submitFeedback: (...args: unknown[]) => submitFeedback(...args),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
// The real renderer needs a browser canvas; tiles and preview fall back gracefully.
vi.mock("qr-code-styling", () => ({
  default: class {
    append() {}
    update() {}
    async getRawData() {
      return null;
    }
  },
}));

import { QrCodeCreateForm } from "@/features/qr-codes/components/qr-code-create-form";
import { campaignPrefill, duplicatePrefill } from "@/features/qr-codes/prefill";
import { createQrCodeCreateSchema } from "@/features/qr-codes/schemas/qr-code-schema";
import { DEFAULT_QR_STYLE } from "@/lib/qr/qr-style";

const BASE = "https://qr.yourcodingbro.com";
const CAMPAIGN = { id: "6f1f2b1e-0c6a-4c8e-9a51-0e0b1c2d3e4f", name: "Tavaszi akció" };
const baseProps = { qrBaseUrl: BASE, campaigns: [CAMPAIGN], cancelHref: "/dashboard/qr-codes" };

/** [top, bottom] Create buttons; both submit the same form. */
const createButtons = () =>
  screen.getAllByRole("button", { name: /QR-kód létrehozása|Létrehozás…/ });

/** The payload must be valid input for the server action's own schema. */
function serverAccepts(payload: unknown) {
  const parsed = createQrCodeCreateSchema(BASE).safeParse(payload);
  if (!parsed.success)
    return { ok: false, issues: parsed.error.issues.map((i) => i.path.join(".")) };
  return { ok: true, ...parsed.data };
}

beforeEach(() => {
  createQrCode.mockReset();
  push.mockReset();
});

async function fillDetails(user: ReturnType<typeof userEvent.setup>, url: string) {
  await user.type(screen.getByLabelText("Név"), "Névjegy");
  await user.type(screen.getByLabelText("Cél URL"), url);
}

describe("QrCodeCreateForm", () => {
  it("previews the future /r/[slug] URL, never the destination", async () => {
    const user = userEvent.setup();
    render(<QrCodeCreateForm {...baseProps} />);
    await fillDetails(user, "https://yourcodingbro.com/contact");
    await waitFor(() =>
      expect(screen.getByTestId("preview-url").textContent).toMatch(
        /^https:\/\/qr\.yourcodingbro\.com\/r\/[A-Za-z0-9]{10}$/,
      ),
    );
  });

  it("shows Hungarian validation errors and does not submit unsafe URLs or loops", async () => {
    const user = userEvent.setup();
    render(<QrCodeCreateForm {...baseProps} />);
    await fillDetails(user, "javascript:alert(1)");
    await user.click(createButtons()[0]);
    expect(await screen.findByText(/Csak http:\/\/ vagy https:\/\//)).toBeInTheDocument();

    await user.clear(screen.getByLabelText("Cél URL"));
    await user.type(screen.getByLabelText("Cél URL"), `${BASE}/r/a8K2mP7xQs`);
    await user.click(createButtons()[0]);
    expect(await screen.findByText(/átirányítási hurok/)).toBeInTheDocument();
    expect(createQrCode).not.toHaveBeenCalled();
  });

  it("submits details, chosen styles and preview slug once, then opens the new QR code", async () => {
    let resolve!: (v: unknown) => void;
    createQrCode.mockReturnValue(new Promise((r) => (resolve = r)));
    const user = userEvent.setup();
    render(<QrCodeCreateForm {...baseProps} />);
    await fillDetails(user, "https://yourcodingbro.com/contact");
    await user.click(screen.getByRole("button", { name: "Megjelenés szerkesztése" }));
    const drawer = await screen.findByRole("dialog");
    await user.click(within(drawer).getByRole("radio", { name: "Pontok stílusa: Elegáns" }));
    await user.click(within(drawer).getByRole("radio", { name: "Sarokkeret stílusa: Kör" }));
    await user.click(within(drawer).getByRole("radio", { name: "Sarokközép stílusa: Elegáns" }));
    fireEvent.change(within(drawer).getByLabelText("Margó (csendes zóna)"), {
      target: { value: "7" },
    });
    expect(within(drawer).getByText("7%")).toBeInTheDocument();
    await user.click(within(drawer).getByRole("button", { name: "Alkalmazás" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    // Top and bottom buttons share the pending state: the second click does nothing.
    const [top, bottom] = createButtons();
    await user.click(top);
    await user.click(bottom);

    await waitFor(() => expect(createQrCode).toHaveBeenCalledTimes(1));
    const payload = createQrCode.mock.calls[0][0];
    expect(payload).toMatchObject({
      name: "Névjegy",
      destinationUrl: "https://yourcodingbro.com/contact",
      style: {
        dotStyle: "classy",
        eyeFrameStyle: "dot",
        eyeInnerStyle: "classy",
        margin: 7,
        size: 1024,
      },
      // Raw form input; the server turns blanks into "not configured".
      type: "url",
      campaignId: "",
      utm: {
        utm_source: "",
        utm_medium: "qr", // default for every new code
        utm_campaign: "",
        utm_content: "",
        utm_term: "",
      },
    });
    expect(serverAccepts(payload)).toMatchObject({
      ok: true,
      utm: {
        utm_source: null,
        utm_medium: "qr",
        utm_campaign: null,
        utm_content: null,
        utm_term: null,
      },
      campaignId: null,
    });
    expect(screen.getByTestId("preview-url").textContent).toBe(`${BASE}/r/${payload.slug}`);

    resolve({ ok: true, data: { id: "abc" } });
    await waitFor(() => expect(push).toHaveBeenCalledWith("/dashboard/qr-codes/abc"));
  });

  it("prefills a duplicate (campaign, UTM, style) and saves it as a new code with a fresh slug", async () => {
    createQrCode.mockResolvedValue({ ok: true, data: { id: "copy" } });
    const original = {
      id: "11111111-1111-4111-8111-111111111111",
      user_id: "u",
      name: "Tavaszi akció – szórólap",
      slug: "Tavasz2026",
      type: "url",
      content: null,
      destination_url: "https://pelda.hu/akcio?ref=print#ajanlat",
      is_active: true,
      created_at: "2026-03-02T09:00:00Z",
      updated_at: "2026-03-02T09:00:00Z",
      style: { ...DEFAULT_QR_STYLE, dotStyle: "dots" },
      campaign_id: CAMPAIGN.id,
      utm_source: "qr",
      utm_medium: "print",
      utm_campaign: "tavaszi-akcio",
      utm_content: "flyer",
      utm_term: null,
    };
    const user = userEvent.setup();
    render(
      <QrCodeCreateForm
        {...baseProps}
        prefill={duplicatePrefill(original)}
        cancelHref={`/dashboard/qr-codes/${original.id}`}
      />,
    );

    expect(screen.getByLabelText("Név")).toHaveValue("Tavaszi akció – szórólap (másolat)");
    expect(screen.getByLabelText("Kihelyezés (utm_content)")).toHaveValue("flyer");
    expect(screen.getByTestId("final-destination")).toHaveTextContent(
      "https://pelda.hu/akcio?ref=print&utm_source=qr&utm_medium=print&utm_campaign=tavaszi-akcio&utm_content=flyer#ajanlat",
    );
    expect(screen.getByRole("link", { name: "Mégse" })).toHaveAttribute(
      "href",
      `/dashboard/qr-codes/${original.id}`,
    );

    const content = screen.getByLabelText("Kihelyezés (utm_content)");
    await user.clear(content);
    await user.type(content, "storefront-budapest");
    expect(screen.getByTestId("final-destination")).toHaveTextContent(
      "utm_content=storefront-budapest#ajanlat",
    );
    await user.click(createButtons()[0]);

    await waitFor(() => expect(createQrCode).toHaveBeenCalledTimes(1));
    const payload = createQrCode.mock.calls[0][0];
    expect(payload).toMatchObject({
      name: "Tavaszi akció – szórólap (másolat)",
      destinationUrl: "https://pelda.hu/akcio?ref=print#ajanlat",
      campaignId: CAMPAIGN.id,
      style: { dotStyle: "dots" },
      utm: { utm_source: "qr", utm_content: "storefront-budapest", utm_term: "" },
    });
    expect(serverAccepts(payload).ok).toBe(true);
    expect(payload.slug).toMatch(/^[A-Za-z0-9]{10}$/);
    expect(payload.slug).not.toBe(original.slug);
  });

  it("starts a code from a campaign with its destination and kebab-case utm_campaign", () => {
    render(
      <QrCodeCreateForm
        {...baseProps}
        prefill={campaignPrefill({
          ...CAMPAIGN,
          default_destination_url: "https://pelda.hu/tavasz",
        })}
      />,
    );
    expect(screen.getByLabelText("Cél URL")).toHaveValue("https://pelda.hu/tavasz");
    expect(screen.getByLabelText("Kampány (utm_campaign)")).toHaveValue("tavaszi-akcio");
    expect(screen.getByLabelText("Közeg (utm_medium)")).toHaveValue("qr");
    expect(screen.getByTestId("final-destination")).toHaveTextContent(
      "https://pelda.hu/tavasz?utm_medium=qr&utm_campaign=tavaszi-akcio",
    );
  });

  it("shows utm_medium=qr for a standalone code and lets the user clear it", async () => {
    const user = userEvent.setup();
    createQrCode.mockResolvedValue({ ok: true, data: { id: "new-id" } });
    render(<QrCodeCreateForm {...baseProps} />);
    const medium = screen.getByLabelText("Közeg (utm_medium)");
    expect(medium).toHaveValue("qr");
    await fillDetails(user, "https://pelda.hu");
    expect(screen.getByTestId("final-destination")).toHaveTextContent(
      "https://pelda.hu/?utm_medium=qr",
    );
    await user.clear(medium);
    await user.click(createButtons()[0]);
    await waitFor(() => expect(createQrCode).toHaveBeenCalledTimes(1));
    const payload = createQrCode.mock.calls[0][0];
    expect(payload.utm.utm_medium).toBe("");
    expect(serverAccepts(payload)).toMatchObject({ ok: true, utm: { utm_medium: null } });
  });

  it("keeps a cleared utm_medium when duplicating", () => {
    render(
      <QrCodeCreateForm
        {...baseProps}
        prefill={duplicatePrefill({
          id: "o",
          user_id: "u",
          name: "Eredeti",
          slug: "AbCdEfGh12",
          type: "url",
          content: null,
          destination_url: "https://pelda.hu/",
          is_active: true,
          style: null,
          created_at: "2026-11-01T10:00:00Z",
          updated_at: "2026-11-01T10:00:00Z",
          campaign_id: null,
          utm_source: "qr",
          utm_medium: null,
          utm_campaign: null,
          utm_content: null,
          utm_term: null,
        })}
      />,
    );
    expect(screen.getByLabelText("Közeg (utm_medium)")).toHaveValue("");
  });

  describe("campaign picker", () => {
    const OTHER = { id: "7a2b3c4d-1e2f-4a5b-9c8d-0e1f2a3b4c5d", name: "Karácsonyi akció 2026" };
    const props = { ...baseProps, campaigns: [CAMPAIGN, OTHER] };
    const utmCampaign = () => screen.getByLabelText("Kampány (utm_campaign)");

    beforeAll(() => {
      // Radix Select needs these browser APIs, which jsdom does not implement.
      Element.prototype.hasPointerCapture ??= () => false;
      Element.prototype.releasePointerCapture ??= () => {};
      Element.prototype.scrollIntoView ??= () => {};
    });

    async function pick(user: ReturnType<typeof userEvent.setup>, label: string) {
      await user.click(screen.getByRole("combobox", { name: "Kampány" }));
      await user.click(await screen.findByRole("option", { name: label }));
    }

    it("fills the kebab-case name and follows a campaign change while it is the default", async () => {
      const user = userEvent.setup();
      render(<QrCodeCreateForm {...props} />);
      await pick(user, "Karácsonyi akció 2026");
      expect(utmCampaign()).toHaveValue("karacsonyi-akcio-2026");
      await pick(user, "Tavaszi akció");
      expect(utmCampaign()).toHaveValue("tavaszi-akcio");
      await pick(user, "Nincs kampány");
      expect(utmCampaign()).toHaveValue("");
    });

    it("shows the campaign value read-only, replacing anything typed before", async () => {
      const user = userEvent.setup();
      render(<QrCodeCreateForm {...props} />);
      await user.type(utmCampaign(), "sajat-ertek");
      await pick(user, "Karácsonyi akció 2026");
      expect(utmCampaign()).toHaveValue("karacsonyi-akcio-2026");
      expect(utmCampaign()).toHaveAttribute("readonly");
      await pick(user, "Nincs kampány");
      expect(utmCampaign()).not.toHaveAttribute("readonly");
    });
  });

  describe("page preview of Event and Feedback codes", () => {
    it("shows the live event page above the QR code, which encodes /events/<slug>", async () => {
      const user = userEvent.setup();
      render(<QrCodeCreateForm {...baseProps} type="event" />);
      const preview = screen.getByTestId("page-preview");
      await user.type(screen.getByLabelText("Esemény címe"), "Karácsonyi vásár – Győr");
      expect(
        within(preview).getByRole("heading", { name: "Karácsonyi vásár – Győr" }),
      ).toBeInTheDocument();
      await user.type(screen.getByLabelText("Helyszín (opcionális)"), "Széchenyi tér");
      expect(within(preview).getByText("Széchenyi tér")).toBeInTheDocument();

      const url = screen.getByTestId("preview-url").textContent ?? "";
      expect(url).toMatch(new RegExp(`^${BASE}/events/[A-Za-z0-9]{10}$`));
      expect(screen.getByTestId("page-preview-url")).toHaveTextContent(url.replace("https://", ""));
      // Preview order: the page first, then the QR image.
      const qrImage = screen.getByRole("img", { name: `Előnézet: ${url}` });
      expect(
        preview.compareDocumentPosition(qrImage) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      // Calendar actions are inert in the preview.
      expect(within(preview).queryAllByRole("link")).toEqual([]);
    });

    it("previews the feedback page without submitting anything", async () => {
      const user = userEvent.setup();
      render(<QrCodeCreateForm {...baseProps} type="feedback" />);
      const preview = screen.getByTestId("page-preview");
      await user.clear(screen.getByLabelText("Köszönő üzenet"));
      await user.type(screen.getByLabelText("Köszönő üzenet"), "Hálásan köszönjük!");
      await user.click(within(preview).getByRole("radio", { name: "5 csillag az 5-ből" }));
      await user.click(within(preview).getByRole("button", { name: "Küldés" }));
      expect(within(preview).getByRole("status")).toHaveTextContent("Hálásan köszönjük!");
      expect(submitFeedback).not.toHaveBeenCalled();
      expect(createQrCode).not.toHaveBeenCalled(); // the preview never submits the editor
      expect(screen.getByTestId("preview-url").textContent).toMatch(/\/feedback\/[A-Za-z0-9]{10}$/);
    });
  });

  it("cancelling saves nothing", async () => {
    const user = userEvent.setup();
    render(<QrCodeCreateForm {...baseProps} />);
    await fillDetails(user, "https://pelda.hu");
    expect(screen.getByRole("link", { name: "Mégse" })).toHaveAttribute(
      "href",
      "/dashboard/qr-codes",
    );
    expect(createQrCode).not.toHaveBeenCalled();
  });
});
