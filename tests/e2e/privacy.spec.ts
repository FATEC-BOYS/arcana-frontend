import { expect, Page, test } from "@playwright/test";
import { KEPT } from "../../src/app/features/legal/storage.list";

const person = { id: "user-1", name: "Marina", email: "marina@example.com", email_confirmed: false, terms_version: "1.0" as string | null, news_seen: "2099-01-01-x" as string | null };
const facts = { controller: null as object | null, order_hours: 24, days: { link: 7, abandoned: 30, mail: 3, usage: 90, events: 30 } };
type Call = { path: string; body: unknown };

/** The server as these pages need it. Answers what was sent to it. */
async function open(page: Page, url: string, { signed = false, me = {}, legal = facts as object | null } = {}) {
  const calls: Call[] = [];
  if (signed) await page.addInitScript(() => sessionStorage.getItem("arcana.session") || sessionStorage.setItem("arcana.session", JSON.stringify({ access_token: "a", refresh_token: "b", expires_in: 900 })));
  await page.route("**/api/v1/**", (route) => {
    const request = route.request(), path = new URL(request.url()).pathname.replace("/api/v1", "");
    if (request.method() === "POST") calls.push({ path, body: request.postDataJSON() });
    if (path === "/legal") return legal ? route.fulfill({ json: legal }) : route.fulfill({ status: 503, json: {} });
    if (path === "/me") return route.fulfill({ json: { ...person, ...me } });
    if (path === "/auth/register") return route.fulfill({ json: { access_token: "a", refresh_token: "b", expires_in: 900 } });
    if (path === "/me/usage") return route.fulfill({ json: { resets_at: 1792368000, quotas: {} } });
    if (request.method() === "POST") return route.fulfill({ status: 204 });
    return route.fulfill({ json: [] });
  });
  await page.goto(url);
  return calls;
}
const sheet = (page: Page) => page.getByRole("region", { name: "Termos de uso e compra" });
/** The text grows when the facts of the server arrive, so the end may move once. */
const toTheEnd = (page: Page) => expect(async () => {
  await sheet(page).evaluate((e) => e.scrollTo(0, e.scrollHeight));
  await expect(page.getByRole("button", { name: "Li e aceito" })).toBeEnabled({ timeout: 300 });
}).toPass();

for (const [url, name] of [["/termos", "Termos de uso e compra"], ["/privacidade", "Privacidade"], ["/cookies", "Cookies e navegador"]])
  test(`${url} opens without an account and fits the screen`, async ({ page }) => {
    await open(page, url);
    await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
    await expect(page.getByText("Rascunho em revisão")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    await expect(page.locator("footer").getByRole("link")).toHaveText(["Termos", "Privacidade", "Cookies"]);
    await page.getByRole("button", { name: "Menu", exact: true }).click();
    await page.getByRole("dialog", { name: "Menu" }).getByRole("link", { name: "Privacidade" }).click();
    await expect(page).toHaveURL("/privacidade");
  });

test("who answers for the Arcana comes from the server", async ({ page }) => {
  await open(page, "/termos", { legal: { ...facts, controller: { name: "Casa de Teste", document: "00.000", address: "Rua de Teste, 1", email: "privacy@example.com" } } });
  await expect(page.getByText("Casa de Teste")).toBeVisible();
  await expect(page.getByText("Rascunho em revisão")).toHaveCount(0);
});

test("without the server the page does not invent who answers for it", async ({ page }) => {
  await open(page, "/termos", { legal: null });
  await expect(page.getByText("Não conseguimos carregar estes dados agora.")).toBeVisible();
});

test("the terms are only accepted at their end, and the account keeps the version", async ({ page }) => {
  const calls = await open(page, "/cadastro");
  await page.getByLabel("Como podemos chamar você?").fill("Marina");
  await page.getByLabel("Seu e-mail", { exact: true }).fill(person.email);
  await page.getByLabel("Sua senha", { exact: true }).fill("a-long-password");
  const start = page.getByRole("button", { name: "Começar meu diário" }), box = page.getByRole("checkbox");
  await expect(start).toBeDisabled();
  await box.click();
  const yes = page.getByRole("button", { name: "Li e aceito" });
  await expect(page.getByText("Role o texto até o fim para liberar o botão.")).toBeVisible();
  await expect(yes).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(box).not.toBeChecked();
  await box.click();
  // The keyboard alone also gets there.
  await page.keyboard.press("End");
  await expect(yes).toBeEnabled();
  await yes.click();
  await expect(box).toBeChecked();
  await start.click();
  await expect(page).toHaveURL("/app/diario");
  expect(calls.find((c) => c.path === "/auth/register")?.body).toMatchObject({ terms_version: "1.0" });
  // For who has just arrived nothing is new.
  await expect.poll(() => calls.some((c) => c.path === "/me/news")).toBe(true);
});

test("who has an account accepts the terms once, and then reads what is new", async ({ page }) => {
  const calls = await open(page, "/app/conta", { signed: true, me: { terms_version: null, news_seen: null } });
  await expect(sheet(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await expect(sheet(page)).toBeVisible();
  await toTheEnd(page);
  await page.getByRole("button", { name: "Li e aceito" }).click();
  await expect(sheet(page)).toBeHidden();
  const news = page.getByRole("dialog", { name: "Novidade no Arcana" });
  await expect(news.getByRole("heading", { level: 3 })).toHaveCount(1);
  await news.getByRole("button", { name: "Li, obrigado" }).click();
  await expect(news).toBeHidden();
  expect(calls.filter((c) => c.path.startsWith("/me/"))).toEqual([{ path: "/me/terms", body: { version: "1.0" } }, { path: "/me/news", body: { seen: expect.stringMatching(/^\d{4}-\d{2}-\d{2}-/) } }]);
});

test("a correction of the words asks nothing, and read news do not come back", async ({ page }) => {
  await open(page, "/app/conta", { signed: true, me: { terms_version: "1.7" } });
  await expect(page.getByRole("heading", { name: "Minha conta", level: 1 })).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("the account says that the e-mail waits, sends the link and leads to the choices", async ({ page }) => {
  const calls = await open(page, "/app/conta", { signed: true });
  await expect(page.getByText("Ainda não confirmado")).toBeVisible();
  await page.getByRole("button", { name: "Enviar o link" }).click();
  await expect(page.getByText("Link enviado, vale por 24 horas")).toBeVisible();
  expect(calls.map((c) => c.path)).toContain("/auth/email-link");
  await expect(page.getByRole("button", { name: "Excluir minha conta" })).toBeVisible();
  await page.getByRole("link", { name: "Escolhas de privacidade" }).click();
  await expect(page).toHaveURL("/cookies#preferencias");
});

test("a confirmed e-mail asks for nothing", async ({ page }) => {
  await open(page, "/app/conta", { signed: true, me: { email_confirmed: true } });
  await expect(page.getByText("Confirmado", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Enviar o link" })).toHaveCount(0);
});

test("everything that stays in the browser is on the list, and the visit can be turned off", async ({ page }) => {
  const calls = await open(page, "/", { signed: true });
  await expect.poll(() => calls.filter((c) => c.path.includes("visit")).length).toBe(1);
  await page.goto("/app/conta");
  await page.goto("/cookies");
  const kept = () => page.evaluate(() => [...Object.keys(localStorage).map((k) => "localStorage " + k), ...Object.keys(sessionStorage).map((k) => "sessionStorage " + k)]);
  const listed = KEPT.map((k) => `${k.where} ${k.key}`);
  expect((await kept()).filter((k) => !listed.includes(k))).toEqual([]);
  expect(await page.context().cookies()).toEqual([]);
  await page.getByRole("checkbox", { name: /Contar minha visita/ }).click();
  expect(await kept()).toContain("localStorage arcana.uncounted");
  expect(await kept()).not.toContain("localStorage arcana.visit");
  await page.goto("/");
  await page.waitForTimeout(500);
  expect(calls.filter((c) => c.path.includes("visit")).length).toBe(1);
});

test("a browser that asks not to be followed is not counted", async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, "globalPrivacyControl", { value: true }));
  const calls = await open(page, "/cookies");
  await expect(page.getByText("Seu navegador pede para não ser acompanhado")).toBeVisible();
  expect(calls).toEqual([]);
});
