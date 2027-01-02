import { expect, test } from "@playwright/test";

test.use({ launchOptions: { args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] }, viewport: { width: 640, height: 360 } });

/** Each frame takes a second or more on a machine without a graphics card. */
const SLOW = { timeout: 25_000 };

test.slow();
test("draws the diary in 3D and keeps its controls over the papers", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route("**/api/v1/cards", (route) =>
    route.fulfill({ json: [{ id: "major-00", name: "O Louco", arcana: "major", suit: null, meaning: "recomeço" }] }),
  );
  await page.route("**/api/v1/encounters/visitor", (route) =>
    route.fulfill({ json: { card_id: "major-00", name: "O Louco", claim: "signed", next_night_at: Math.floor(Date.now() / 1000) + 3600 } }),
  );
  await page.goto("/");
  await expect(page.locator("main.open")).toBeVisible(SLOW);
  const ticket = page.getByRole("button", { name: "Virar a carta da noite" });
  const box = (await ticket.boundingBox())!;
  expect(box.x).toBeGreaterThan(0);
  expect(box.y + box.height).toBeLessThan(360);
  await ticket.click();
  await expect(page.getByRole("heading", { name: "O Louco" })).toBeVisible(SLOW);
  await expect(page.getByText("1 de 1")).toBeVisible();
  expect(errors).toEqual([]);
});

test("turns a page of the personal diary in 3D", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() =>
    sessionStorage.setItem("arcana.session", JSON.stringify({ access_token: "a", refresh_token: "b", expires_in: 900 })),
  );
  const readings = ["Primeira pergunta?", "Segunda pergunta?"].map((question, i) => ({
    id: `reading-${i}`, kind: "tarot", chart_id: null, question, status: "completed", error_code: null, created_at: 1792270000,
    facts: { spread: "daily", cards: [{ card_id: "major-00", name: "O Louco", position: "Reflexão do dia", reversed: false }] },
    result: { summary: "Um recomeço.", reflections: [], sources: [], reviewed: true },
  }));
  await page.route("**/api/v1/**", (route) =>
    route.request().url().includes("/readings?") ? route.fulfill({ json: readings }) : route.fulfill({ status: 404, json: {} }),
  );
  await page.goto("/app/diario");
  await expect(page.locator("main.open")).toBeVisible(SLOW);
  await expect(page.getByRole("heading", { name: readings[0].question })).toBeVisible(SLOW);
  await page.getByRole("button", { name: "Próxima leitura" }).click();
  await expect(page.getByRole("heading", { name: readings[1].question })).toBeVisible(SLOW);
  await expect(page.locator("main.turning")).toHaveCount(0, SLOW);
  await expect(page.getByRole("button", { name: /O Louco. Virar carta/ })).toBeVisible();
  expect(errors).toEqual([]);
});
