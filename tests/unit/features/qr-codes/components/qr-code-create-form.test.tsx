// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const createQrCode = vi.fn();
const push = vi.fn();

vi.mock("@/features/qr-codes/actions/qr-code-actions", () => ({
  createQrCode: (...args: unknown[]) => createQrCode(...args),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, refresh: vi.fn() }) }));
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

const BASE = "https://qr.yourcodingbro.com";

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
    render(<QrCodeCreateForm qrBaseUrl={BASE} />);
    await fillDetails(user, "https://yourcodingbro.com/contact");
    await waitFor(() =>
      expect(screen.getByTestId("preview-url").textContent).toMatch(
        /^https:\/\/qr\.yourcodingbro\.com\/r\/[A-Za-z0-9]{10}$/,
      ),
    );
  });

  it("shows Hungarian validation errors and does not submit unsafe URLs or loops", async () => {
    const user = userEvent.setup();
    render(<QrCodeCreateForm qrBaseUrl={BASE} />);
    await fillDetails(user, "javascript:alert(1)");
    await user.click(screen.getByRole("button", { name: "QR-kód létrehozása" }));
    expect(await screen.findByText(/Csak http:\/\/ vagy https:\/\//)).toBeInTheDocument();

    await user.clear(screen.getByLabelText("Cél URL"));
    await user.type(screen.getByLabelText("Cél URL"), `${BASE}/r/a8K2mP7xQs`);
    await user.click(screen.getByRole("button", { name: "QR-kód létrehozása" }));
    expect(await screen.findByText(/átirányítási hurok/)).toBeInTheDocument();
    expect(createQrCode).not.toHaveBeenCalled();
  });

  it("submits details, chosen styles and preview slug once, then opens the new QR code", async () => {
    let resolve!: (v: unknown) => void;
    createQrCode.mockReturnValue(new Promise((r) => (resolve = r)));
    const user = userEvent.setup();
    render(<QrCodeCreateForm qrBaseUrl={BASE} />);
    await fillDetails(user, "https://yourcodingbro.com/contact");
    await user.click(screen.getByRole("radio", { name: "Pontok stílusa: Elegáns" }));
    await user.click(screen.getByRole("radio", { name: "Sarokkeret stílusa: Kör" }));
    await user.click(screen.getByRole("radio", { name: "Sarokközép stílusa: Elegáns" }));

    fireEvent.change(screen.getByLabelText("Margó (csendes zóna)"), { target: { value: "7" } });
    expect(screen.getByText("7%")).toBeInTheDocument();

    const submit = screen.getByRole("button", { name: "QR-kód létrehozása" });
    await user.click(submit);
    await user.click(submit);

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
    });
    expect(screen.getByTestId("preview-url").textContent).toBe(`${BASE}/r/${payload.slug}`);

    resolve({ ok: true, data: { id: "abc" } });
    await waitFor(() => expect(push).toHaveBeenCalledWith("/dashboard/qr-codes/abc"));
  });
});
