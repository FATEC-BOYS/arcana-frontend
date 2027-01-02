import { expect, Page, test } from "@playwright/test";

const tokens = { access_token: "a", refresh_token: "r", token_type: "bearer", expires_in: 900 };
const reading = { id: "r1", kind: "tarot", chart_id: null, question: "O que pede cuidado?", facts: { spread: "daily", cards: [] }, status: "completed", result: { summary: "Calma.", reflections: [], sources: [] }, error_code: null, created_at: 1792270000 };

/** An account that used some of its five readings, and a day that turns at the midnight of São Paulo. */
async function account(page: Page, used: number, message = { used: 0, limit: 15 }, answers: Record<string, unknown> = {}) {
  const day = { used, limit: 5 };
  await page.addInitScript((t) => sessionStorage.setItem("arcana.session", JSON.stringify(t)), tokens);
  await page.route("**/api/v1/**", (route) => {
    const path = new URL(route.request().url()).pathname.replace("/api/v1", ""), post = route.request().method() === "POST";
    const quota = (q: { used: number; limit: number }) => ({ ...q, remaining: q.limit - q.used });
    if (post && path === "/readings") day.used++;
    const json =
      path === "/me/usage" ? { resets_at: Date.UTC(2027, 0, 3, 3) / 1000, messages_per_reading: 30, quotas: { reading: quota(day), message: quota(message) } }
      : path === "/me" ? { id: "u", email: "a@example.com", name: "Ana" }
      : path === "/readings" ? (post ? reading : [])
      : path === "/readings/r1" ? reading
      : path === "/journal/r1" ? { reading_id: "r1", note: "", favorite: false }
      : answers[path] ?? [];
    return route.fulfill({ json });
  });
}
test.use({ timezoneId: "America/Sao_Paulo" });

test("the stars light up as the readings of the day are used", async ({ page }) => {
  await account(page, 2);
  await page.goto("/app/leitura");
  const stars = page.getByRole("button", { name: "Consultas de hoje: 2 de 5" });
  await expect(stars.locator("svg")).toHaveCount(5);
  await expect(stars.locator("svg.used")).toHaveCount(2);
  await stars.click();
  await expect(page.getByText("Renovam à meia-noite.")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByLabel("Sua pergunta", { exact: true }).fill("O que pede cuidado?");
  await page.getByRole("button", { name: "Abrir as cartas" }).click();
  await expect(page).toHaveURL(/mesa\/r1/);
  await expect(page.getByRole("button", { name: "Consultas de hoje: 3 de 5" }).locator("svg.used")).toHaveCount(3);
});

test("the last one is announced, and without any the page says when they return", async ({ page }) => {
  await account(page, 4);
  await page.goto("/app/leitura");
  await expect(page.getByText("avisa: esta é a última consulta de hoje. Elas voltam à meia-noite.")).toBeVisible();
  await page.getByLabel("Sua pergunta", { exact: true }).fill("O que pede cuidado?");
  await page.getByRole("button", { name: "Abrir as cartas" }).click();
  await expect(page).toHaveURL(/mesa\/r1/);
  await page.goto("/app/leitura");
  await expect(page.getByRole("heading", { name: "Por hoje, as cartas descansam" })).toBeVisible();
});

test("a day that is over does not ask for a question", async ({ page }) => {
  await account(page, 5);
  await page.goto("/app/leitura");
  await expect(page.getByText("Você já fez as 5 consultas de hoje.")).toBeVisible();
  await expect(page.getByLabel("Sua pergunta", { exact: true })).toHaveCount(0);
  await page.getByRole("link", { name: "Abrir meu diário" }).click();
  await expect(page).toHaveURL(/diario/);
});

test("a conversation tells when the questions of the day are ending", async ({ page }) => {
  await account(page, 1, { used: 13, limit: 15 });
  await page.goto("/app/mesa/r1");
  const open = page.getByRole("button", { name: /Abrir a carta|Romper/ }).first();
  if (await open.isVisible()) await open.click();
  await page.getByRole("button", { name: "Conversa" }).click();
  await expect(page.getByText("Restam 2 perguntas de conversa hoje.")).toBeVisible();
});

test("the server decides if the card of a visitor still stands, and not the clock of the device", async ({ page }) => {
  const kept = { card_id: "major-00", name: "O Louco", claim: "major-00.1.2.x", next_night_at: 1 };
  const sent: unknown[] = [];
  await page.addInitScript((k) => localStorage.setItem("arcana.visitor-card", JSON.stringify(k)), kept);
  await page.route("**/api/v1/**", (route) => {
    const visitor = route.request().url().endsWith("/encounters/visitor");
    if (visitor) sent.push(route.request().postDataJSON());
    return route.fulfill({ json: visitor ? kept : [] });
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Virar a carta da noite" }).first().click();
  await expect.poll(() => sent).toEqual([{ timezone: "America/Sao_Paulo", claim: kept.claim }]);
});

test("on a phone the stars leave room for the menu", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await account(page, 2);
  await page.goto("/app/leitura");
  await expect(page.getByRole("button", { name: "Consultas de hoje: 2 de 5" })).toBeVisible();
  const menu = (await page.getByRole("button", { name: "Menu" }).boundingBox())!;
  expect(menu.x + menu.width).toBeLessThanOrEqual(360);
});
