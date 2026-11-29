import { expect, test } from "@playwright/test";

// Requires a running Supabase backend; see playwright.config.ts.
test.skip(!process.env.E2E, "Set E2E=1 with a running Supabase stack to run end-to-end tests");

const BROWSER_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36";

test("unauthenticated dashboard access redirects to login", async ({ page }) => {
  await page.goto("/dashboard/qr-codes");
  await expect(page).toHaveURL(/\/login\?next=%2Fdashboard%2Fqr-codes/);
  await expect(page.getByRole("heading", { name: "Bejelentkezés" })).toBeVisible();
});

test("register, create a QR code, edit its destination, open the redirect, view analytics", async ({
  page,
  playwright,
}) => {
  const email = `e2e-${Date.now()}@example.com`;
  const password = "e2e-password-123";

  // Registration (local Supabase has email confirmation disabled by default).
  await page.goto("/register");
  await page.getByLabel("E-mail-cím").fill(email);
  await page.getByLabel("Jelszó", { exact: true }).fill(password);
  await page.getByLabel("Jelszó megerősítése").fill(password);
  await page.getByRole("button", { name: "Regisztráció" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);

  // Create (Dynamic URL): the code encodes the /r/ short link shown before saving.
  await page.goto("/dashboard/qr-codes/new?type=url");
  await page.getByLabel("Név").fill("E2E névjegy");
  await page.getByLabel("Cél URL").fill("https://yourcodingbro.com/contact");
  await expect(page.getByTestId("preview-url")).toHaveText(/\/r\/[A-Za-z0-9]{10}$/);
  const redirectUrl = (await page.getByTestId("preview-url").textContent())?.trim() ?? "";
  await page.getByRole("button", { name: "QR-kód létrehozása" }).first().click();
  await expect(page).toHaveURL(/\/dashboard\/qr-codes\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { name: "E2E névjegy" })).toBeVisible();
  await expect(page.getByRole("img", { name: `Előnézet: ${redirectUrl}` })).toBeVisible();

  // Edit destination: the encoded URL must stay the same.
  const destination = page.getByLabel("Cél URL");
  await destination.fill("https://yourcodingbro.com/offer");
  await page.getByRole("button", { name: "Mentés" }).first().click();
  await expect(page.getByText("Módosítások elmentve.")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("img", { name: `Előnézet: ${redirectUrl}` })).toBeVisible();

  // Open the redirect as a human browser (fresh context, no visitor cookie).
  const visitor = await playwright.request.newContext({ userAgent: BROWSER_UA });
  const response = await visitor.get(redirectUrl, { maxRedirects: 0 });
  expect(response.status()).toBe(302);
  expect(response.headers()["location"]).toBe("https://yourcodingbro.com/offer");
  expect(response.headers()["cache-control"]).toBe("no-store");
  expect(response.headers()["set-cookie"]).toContain("qr_visitor=");
  await visitor.dispose();

  // Analytics (recording runs after the response, so allow a short delay).
  await page.goto(`${page.url()}/analytics`);
  await expect(async () => {
    await page.reload();
    await expect(page.getByTestId("metric-Összes megnyitás")).toHaveText("1");
  }).toPass({ timeout: 15_000 });
  await expect(page.getByTestId("metric-Egyedi látogatók")).toHaveText("1");
  await expect(page.getByRole("link", { name: /Látogató #[0-9A-F]{6}/ })).toBeVisible();
});

test("Event and Feedback codes encode and open their public pages directly", async ({
  page,
  playwright,
}) => {
  const email = `e2e-pages-${Date.now()}@example.com`;
  const password = "e2e-password-123";
  await page.goto("/register");
  await page.getByLabel("E-mail-cím").fill(email);
  await page.getByLabel("Jelszó", { exact: true }).fill(password);
  await page.getByLabel("Jelszó megerősítése").fill(password);
  await page.getByRole("button", { name: "Regisztráció" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);

  // Event: the code encodes /events/<slug>; the preview follows the form before saving.
  await page.goto("/dashboard/qr-codes/new?type=event");
  await page.getByLabel("Név").fill("E2E vásár");
  await page.getByLabel("Esemény címe").fill("Karácsonyi vásár – Győr");
  await expect(page.getByTestId("page-preview")).toContainText("Karácsonyi vásár – Győr");
  await expect(page.getByTestId("preview-url")).toHaveText(/\/events\/[A-Za-z0-9]{10}$/);
  const eventUrl = (await page.getByTestId("preview-url").textContent())?.trim() ?? "";
  await page.getByRole("button", { name: "QR-kód létrehozása" }).first().click();
  await expect(page).toHaveURL(/\/dashboard\/qr-codes\/[0-9a-f-]{36}$/);

  // The hosted page opens directly (no redirect) and records a scan.
  const visitor = await playwright.request.newContext({ userAgent: BROWSER_UA });
  const eventPage = await visitor.get(eventUrl, {
    maxRedirects: 0,
    headers: { "sec-fetch-dest": "document" },
  });
  expect(eventPage.status()).toBe(200);
  expect(await eventPage.text()).toContain("Karácsonyi vásár – Győr");
  expect(eventPage.headers()["set-cookie"]).toContain("qr_visitor=");
  const ics = await visitor.get(`${eventUrl}/calendar.ics`);
  expect(ics.headers()["content-type"]).toContain("text/calendar");
  await visitor.dispose();

  // Feedback: a visitor rates on /feedback/<slug>; the owner sees the response.
  await page.goto("/dashboard/qr-codes/new?type=feedback");
  await page.getByLabel("Név").fill("E2E pult");
  const feedbackUrl = (await page.getByTestId("preview-url").textContent())?.trim() ?? "";
  expect(feedbackUrl).toMatch(/\/feedback\/[A-Za-z0-9]{10}$/);
  await page.getByRole("button", { name: "QR-kód létrehozása" }).first().click();
  await expect(page).toHaveURL(/\/dashboard\/qr-codes\/[0-9a-f-]{36}$/);
  const detailUrl = page.url();

  const guest = await page.context().browser()!.newPage();
  await guest.goto(feedbackUrl);
  await guest.getByRole("radio", { name: "4 csillag az 5-ből" }).check({ force: true });
  await guest.getByLabel("Megjegyzés (opcionális)").fill("Kedves kiszolgálás");
  await guest.getByRole("button", { name: "Küldés" }).click();
  await expect(guest.getByRole("status")).toContainText("Köszönjük a visszajelzést!");
  await guest.close();

  await page.goto(detailUrl);
  await expect(page.getByText("Kedves kiszolgálás")).toBeVisible();
});
