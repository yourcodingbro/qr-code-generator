// @vitest-environment jsdom
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const submitFeedback = vi.fn();
vi.mock("@/features/qr-codes/feedback/actions", () => ({
  submitFeedback: (...a: unknown[]) => submitFeedback(...a),
}));
vi.mock("@/config/env", () => ({
  getPublicEnv: () => ({
    NEXT_PUBLIC_QR_BASE_URL: "https://qr.yourcodingbro.com",
    NEXT_PUBLIC_SUPABASE_URL: "https://proj.supabase.co",
  }),
}));

import { EventPage } from "@/features/qr-codes/events/components/event-page";
import { eventCalendarData } from "@/features/qr-codes/events/calendar-data";
import { eventFormSchema } from "@/features/qr-codes/events/schema";
import { FeedbackForm } from "@/features/qr-codes/feedback/components/feedback-form";
import { FeedbackResponses } from "@/features/qr-codes/feedback/components/feedback-responses";

const SLUG = "AbCdEfGh12";

beforeEach(() => {
  submitFeedback.mockReset();
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe("public feedback form", () => {
  const confirmation = "Köszönjük, hogy segítettél!";
  const setup = () => {
    const user = userEvent.setup();
    render(<FeedbackForm slug={SLUG} confirmationMessage={confirmation} />);
    return { user, send: () => user.click(screen.getByRole("button", { name: "Küldés" })) };
  };

  it("requires a rating before sending", async () => {
    const { send } = setup();
    await send();
    expect(screen.getByText("Válassz 1 és 5 csillag között.")).toBeInTheDocument();
    expect(submitFeedback).not.toHaveBeenCalled();
  });

  it("offers an accessible 1–5 radio group that works with the keyboard", async () => {
    const { user } = setup();
    const stars = screen.getAllByRole("radio") as HTMLInputElement[];
    expect(stars.map((s) => s.labels?.[0]?.textContent)).toEqual([
      "1 csillag az 5-ből",
      "2 csillag az 5-ből",
      "3 csillag az 5-ből",
      "4 csillag az 5-ből",
      "5 csillag az 5-ből",
    ]);
    await user.click(screen.getByRole("radio", { name: "2 csillag az 5-ből" }));
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("radio", { name: "3 csillag az 5-ből" })).toBeChecked();
  });

  it("sends a rating without a comment and shows the confirmation", async () => {
    submitFeedback.mockResolvedValue({ ok: true, data: undefined });
    const { user, send } = setup();
    await user.click(screen.getByRole("radio", { name: "4 csillag az 5-ből" }));
    await send();
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent(confirmation));
    expect(submitFeedback).toHaveBeenCalledWith({
      slug: SLUG,
      rating: 4,
      comment: "",
      submissionKey: expect.stringMatching(/^[0-9a-f-]{36}$/),
    });
    expect(screen.queryByRole("button", { name: "Küldés" })).not.toBeInTheDocument();
  });

  it("sends a comment and reuses the same submission key when retrying", async () => {
    submitFeedback
      .mockResolvedValueOnce({ ok: false, error: "A beküldés nem sikerült. Kérjük, próbáld újra." })
      .mockResolvedValueOnce({ ok: true, data: undefined });
    const { user, send } = setup();
    await user.click(screen.getByRole("radio", { name: "5 csillag az 5-ből" }));
    await user.type(screen.getByLabelText("Megjegyzés (opcionális)"), "Gyors, kedves kiszolgálás");
    await send();
    expect(await screen.findByText(/A beküldés nem sikerült/)).toBeInTheDocument();
    await send();
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent(confirmation));
    const [first, second] = submitFeedback.mock.calls.map((c) => c[0]);
    expect(first.comment).toBe("Gyors, kedves kiszolgálás");
    expect(second.submissionKey).toBe(first.submissionKey);
  });
});

describe("public event page", () => {
  const content = eventFormSchema.parse({
    title: "Karácsonyi vásár – Ősz utca",
    description: "Forralt bor és kürtőskalács.",
    start: "2026-12-24T18:00",
    end: "2026-12-24T20:30",
    timeZone: "Europe/Budapest",
    venue: "Budapest, Vörösmarty tér 1.",
    onlineUrl: "https://meet.example.com/vasar",
    coverImagePath: null,
  });
  const calendar = eventCalendarData(
    { id: "6f1f2b1e-0c6a-4c8e-9a51-0e0b1c2d3e4f", updatedAt: "2026-11-29T10:00:00Z", content },
    SLUG,
    "https://qr.yourcodingbro.com",
  );
  const renderPage = () =>
    render(
      <EventPage event={content} calendar={calendar} icsHref={`/events/${SLUG}/calendar.ics`} />,
    );

  it("shows the details in the event's time zone with all calendar actions", () => {
    renderPage();
    expect(
      screen.getByRole("heading", { name: "Karácsonyi vásár – Ősz utca" }),
    ).toBeInTheDocument();
    const time = screen.getByTestId("event-time").textContent ?? "";
    expect(time).toMatch(/2026\. december 24\./);
    expect(time).toMatch(/18:00/);
    expect(time).toMatch(/20:30/);
    expect(screen.getByText(/Europe\/Budapest \(GMT\+01:00\)/)).toBeInTheDocument();
    expect(screen.getByText("Budapest, Vörösmarty tér 1.")).toBeInTheDocument();

    const google = screen.getByRole("link", { name: /Google Naptár/ });
    expect(google.getAttribute("href")).toContain("dates=20261224T170000Z%2F20261224T193000Z");
    expect(screen.getByRole("link", { name: /Outlook \(web\)/ }).getAttribute("href")).toContain(
      "startdt=2026-12-24T17%3A00%3A00.000Z",
    );
    for (const name of [/Apple Naptár/, /Outlook asztali/]) {
      const link = screen.getByRole("link", { name });
      expect(link).toHaveAttribute("href", `/events/${SLUG}/calendar.ics`);
      expect(link).toHaveAttribute("download");
    }
    expect(calendar.pageUrl).toBe(`https://qr.yourcodingbro.com/events/${SLUG}`);
  });

  it("adds the visitor's own time when their time zone differs", () => {
    vi.spyOn(Intl.DateTimeFormat.prototype, "resolvedOptions").mockReturnValue({
      ...new Intl.DateTimeFormat("en-US", { timeZone: "UTC" }).resolvedOptions(),
      timeZone: "America/New_York",
    });
    renderPage();
    const local = screen.getByTestId("visitor-local-time").textContent ?? "";
    expect(local).toMatch(/America\/New York \(GMT-05:00\)/);
    expect(local).toMatch(/12:00/); // 18:00 in Budapest = 12:00 in New York
  });

  it("does not repeat the time for visitors in the same zone", () => {
    vi.spyOn(Intl.DateTimeFormat.prototype, "resolvedOptions").mockReturnValue({
      ...new Intl.DateTimeFormat("en-US", { timeZone: "UTC" }).resolvedOptions(),
      timeZone: "Europe/Budapest",
    });
    renderPage();
    expect(screen.queryByTestId("visitor-local-time")).not.toBeInTheDocument();
  });
});

describe("owner's feedback section", () => {
  const pageHref = (n: number) => `/dashboard/qr-codes/q?valaszok=${n}`;

  it("shows the overall average, the count and one page of responses", () => {
    render(
      <FeedbackResponses
        summary={{ responseCount: 26, averageRating: 3.08 }}
        page={{
          page: 2,
          pageCount: 3,
          responses: [
            { id: 2, rating: 5, comment: "Szuper!", createdAt: "2026-11-29T09:00:00Z" },
            { id: 1, rating: 2, comment: null, createdAt: "2026-11-28T09:00:00Z" },
          ],
        }}
        pageHref={pageHref}
      />,
    );
    expect(screen.getByText("Átlagos értékelés").parentElement).toHaveTextContent("3,1 / 5");
    expect(screen.getByText("Válaszok száma").parentElement).toHaveTextContent("26");
    const items = screen.getAllByRole("listitem");
    expect(within(items[0]).getByRole("img", { name: "Értékelés: 5 / 5" })).toBeInTheDocument();
    expect(within(items[0]).getByText("Szuper!")).toBeInTheDocument();
    expect(within(items[1]).getByText("Megjegyzés nélkül")).toBeInTheDocument();
    expect(items[1].querySelector("time")?.textContent).toBe("Beküldve: 2026. nov. 28. 10:00");
    expect(screen.getByText("2. / 3 oldal")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Előző/ })).toHaveAttribute("href", pageHref(1));
    expect(screen.getByRole("link", { name: /Következő/ })).toHaveAttribute("href", pageHref(3));
  });

  it("shows zero responses and no average when empty", () => {
    render(
      <FeedbackResponses
        summary={{ responseCount: 0, averageRating: null }}
        page={{ page: 1, pageCount: 1, responses: [] }}
        pageHref={pageHref}
      />,
    );
    expect(screen.getByText("Átlagos értékelés").parentElement).toHaveTextContent("–");
    expect(screen.getByText("Válaszok száma").parentElement).toHaveTextContent("0");
    expect(screen.getByText("Még nincs visszajelzés")).toBeInTheDocument();
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
  });
});
