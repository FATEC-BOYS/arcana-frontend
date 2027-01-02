import { expect, test } from "@playwright/test";

test.use({ launchOptions: { args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] }, viewport: { width: 640, height: 360 } });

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
  await expect(page.locator("main.open")).toBeVisible({ timeout: 25_000 });
  const ticket = page.getByRole("button", { name: "Virar a carta da noite" });
  const box = (await ticket.boundingBox())!;
  expect(box.x).toBeGreaterThan(0);
  expect(box.y + box.height).toBeLessThan(360);
  await ticket.click();
  await expect(page.getByRole("heading", { name: "O Louco" })).toBeVisible();
  await expect(page.getByText("1 de 1")).toBeVisible();
  expect(errors).toEqual([]);
});
