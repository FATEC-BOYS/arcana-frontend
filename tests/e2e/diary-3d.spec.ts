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
  // The papers get their places in the first drawing after the table opens.
  await expect.poll(async () => (await ticket.boundingBox())!.x).toBeGreaterThan(0);
  const box = (await ticket.boundingBox())!;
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

test("shows help in front of the person, and not across the table", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() =>
    sessionStorage.setItem("arcana.session", JSON.stringify({ access_token: "a", refresh_token: "b", expires_in: 900 })),
  );
  const reading = {
    id: "reading-1", kind: "tarot", chart_id: null, question: "Uma pergunta difícil", status: "failed", error_code: "guard_crisis", created_at: 1792270000, result: null,
    facts: { spread: "daily", cards: [{ card_id: "major-00", name: "O Louco", position: "Reflexão do dia", reversed: false }] },
  };
  await page.route("**/api/v1/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/messages")) return route.fulfill({ json: [] });
    return path.endsWith("/readings/reading-1") ? route.fulfill({ json: reading }) : route.fulfill({ status: 404, json: {} });
  });
  await page.goto("/app/mesa/reading-1");
  await expect(page.locator("main.open")).toBeVisible(SLOW);
  await expect(page.getByRole("link", { name: "Ligar para o CVV, 188" })).toBeInViewport(SLOW);
});

test("pulls a card from the deck to the open pile, and back", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const cards = ["O Louco", "O Mago"].map((name, i) => ({
    id: `major-0${i}`, name, arcana: "major", suit: null, meaning: `Sentido de ${name}.`, reversed: "Avesso.", love: "Amor.", work: "Trabalho.", question: "Pergunta?",
  }));
  await page.route("**/api/v1/cards", (route) => route.fulfill({ json: cards }));
  await page.goto("/biblioteca");
  await expect(page.locator("main.open")).toBeVisible(SLOW);
  const paper = page.getByRole("region", { name: "Significado" });
  await expect(paper).toContainText("Sentido de O Louco.");
  const pull = async (name: RegExp, way: number) => {
    const box = (await page.getByRole("button", { name }).boundingBox())!;
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + way * 40, y, { steps: 3 });
    await page.mouse.move(x + way * 130, y, { steps: 3 });
    await page.mouse.up();
  };
  await expect(async () => {
    await pull(/^Próxima carta/, 1);
    await expect(paper).toContainText("Sentido de O Mago.", { timeout: 1500 });
  }).toPass(SLOW);
  await expect(async () => {
    await pull(/Inverter a carta/, -1);
    await expect(paper).toContainText("Sentido de O Louco.", { timeout: 1500 });
  }).toPass(SLOW);
});

test("gives the note back when the question could not be sent", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() =>
    sessionStorage.setItem("arcana.session", JSON.stringify({ access_token: "a", refresh_token: "b", expires_in: 900 })),
  );
  let answer = () => {};
  const waiting = new Promise<void>((done) => (answer = done));
  await page.route("**/api/v1/readings", async (route) => {
    await waiting;
    await route.fulfill({ status: 429, json: { detail: "Limit" } });
  });
  await page.goto("/app/leitura");
  await expect(page.locator("main.open")).toBeVisible(SLOW);
  await page.getByRole("radio", { name: "Uma carta" }).check();
  await expect(page.getByText("Uma reflexão para hoje")).toBeVisible(SLOW);
  const question = page.getByLabel("Sua pergunta", { exact: true });
  await question.fill("O que pede minha atenção?");
  await page.getByRole("button", { name: "Abrir as cartas" }).click();
  await expect(page.locator("main.sealed")).toBeVisible(SLOW);
  await expect(question).toBeDisabled();
  answer();
  await expect(page.getByRole("alert")).toContainText("limite de uso", SLOW);
  await expect(page.locator("main.sealed")).toHaveCount(0);
  await expect(question).toHaveValue("O que pede minha atenção?");
  expect(errors).toEqual([]);
});
test("brings a card to the front, and lays it back", async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem("arcana.session", JSON.stringify({ access_token: "a", refresh_token: "b", expires_in: 900 })));
  const reading = {
    id: "r", kind: "tarot", chart_id: null, question: "O que muda hoje?", status: "processing", result: null, error_code: null, created_at: 1799020800,
    facts: { spread: "daily", cards: [{ card_id: "major-17", name: "A Estrela", position: "Reflexão do dia", reversed: false }] },
  };
  await page.route("**/api/v1/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/messages")) return route.fulfill({ json: [] });
    if (path.includes("/journal/")) return route.fulfill({ status: 404, json: {} });
    return route.fulfill({ json: path.includes("/readings/") ? reading : { id: "u", name: "Marina", email: "t@example.com" } });
  });
  await page.goto("/app/mesa/r");
  await page.locator("main.open").waitFor(SLOW);
  await page.getByRole("button", { name: "Revelar carta 1" }).click(SLOW);
  const front = page.locator("main .spoken");
  await expect(front).toContainText("Estrela", SLOW);
  await front.click(SLOW);
  await expect(front).toHaveCount(0, SLOW);
  await expect(page.getByRole("button", { name: "Carta revelada: A Estrela" })).toBeVisible();
});
