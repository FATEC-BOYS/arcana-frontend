import { test, expect, Page } from "@playwright/test";
const tokens = {
  access_token: "test-access",
  refresh_token: "test-refresh",
  expires_in: 900,
};
const user = { id: "user-1", name: "Ale", email: "ale@example.com" };
const sources = [
  {
    source_id: "source-1",
    source: "Acervo de teste",
    text: "Uma evidência sintética para verificar a interface.",
    document_version: "2",
    license: "CC0",
  },
];
const result = {
  summary: "Um instante para olhar seu momento com atenção.",
  reflections: ["O que merece seu cuidado?"],
  sources,
  reviewed: true,
};
const reading = {
  id: "reading-1",
  kind: "tarot",
  chart_id: null,
  question: "Como olhar para meu trabalho?",
  facts: {
    cards: [
      {
        card_id: "major-00",
        name: "O Louco",
        position: "Reflexão do dia",
        reversed: false,
      },
    ],
  },
  status: "completed",
  result,
  error_code: null,
  created_at: 1792270000,
};
async function session(page: Page) {
  await page.addInitScript(
    (value) => sessionStorage.setItem("arcana.session", JSON.stringify(value)),
    tokens,
  );
}
async function mock(page: Page) {
  await page.route(
    "https://hebbkx1anhila5yf.public.blob.vercel-storage.com/**",
    (route) => route.abort(),
  );
  let note = { reading_id: "reading-1", note: "", favorite: false };
  let hasNote = false;
  let messages: unknown[] = [];
  await page.route("**/api/v1/**", async (route) => {
    const req = route.request(),
      url = new URL(req.url()),
      path = url.pathname.replace("/api/v1", "");
    let data: unknown;
    let status = 200;
    if (
      path === "/auth/login" ||
      path === "/auth/register" ||
      path === "/auth/refresh"
    )
      data = tokens;
    else if (path === "/me") data = user;
    else if (path === "/me/usage")
      data = {
        resets_at: 1792368000,
        quotas: { reading: { used: 1, limit: 20, remaining: 19 } },
      };
    else if (path === "/cards")
      data = [
        {
          id: "major-00",
          name: "O Louco",
          arcana: "major",
          suit: null,
          keywords: ["Começo", "Leveza", "Confiança"],
          meaning: "Começos e abertura.",
          reversed: "O salto trava.",
          love: "Conhecer de novo.",
          work: "Um projeto novo.",
          question: "O que você faria sem saber fazer?",
        },
      ];
    else if (path === "/readings")
      data = req.method() === "POST" ? reading : [reading];
    else if (path === "/readings/reading-1") data = reading;
    else if (path === "/readings/reading-1/messages") {
      if (req.method() === "POST") {
        const q = req.postDataJSON();
        const item = {
          id: "message-1",
          sequence: 1,
          question: q.question,
          status: "completed",
          result,
          error_code: null,
        };
        messages = [item];
        data = item;
      } else data = messages;
    } else if (path === "/journal/reading-1") {
      if (req.method() === "PUT") {
        note = { reading_id: "reading-1", ...req.postDataJSON() };
        hasNote = true;
        data = note;
      } else if (hasNote) data = note;
      else {
        status = 404;
        data = { detail: "Not found" };
      }
    } else if (path === "/journal") data = hasNote ? [note] : [];
    else if (path === "/astrology/charts") {
      data =
        req.method() === "POST"
          ? {
              id: "chart-1",
              created_at: 1792270000,
              data: {
                birth_time_known: false,
                planets: { moon: { sign: "Can", position: 12.3 } },
                limitations: ["Horário desconhecido: posições aproximadas."],
              },
            }
          : [];
    } else if (path === "/auth/reset-password" || path === "/auth/logout") {
      status = 204;
    } else {
      status = 404;
      data = { detail: "Unexpected mock route: " + path };
    }
    await route.fulfill({ status, ...(status === 204 ? {} : { json: data }) });
  });
}
/** The places of the site are on the plaques that hang from the seal. */
async function signUp(page: Page) {
  await page.getByLabel("Como podemos chamar você?").fill(user.name);
  await page.getByLabel("Seu e-mail", { exact: true }).fill(user.email);
  await page.getByLabel("Sua senha", { exact: true }).fill("a-long-password");
  await agree(page);
  await page.locator("form button.button").click();
}
/** The terms are only accepted at the end of them. */
async function agree(page: Page) {
  await page.getByText("Ler e aceitar os termos de uso").click();
  const yes = page.getByRole("button", { name: "Li e aceito" });
  // The text grows when the facts of the server arrive, so the end may move once.
  await expect(async () => {
    await page.getByRole("region", { name: "Termos de uso e compra" }).evaluate((sheet) => sheet.scrollTo(0, sheet.scrollHeight));
    await expect(yes).toBeEnabled({ timeout: 300 });
  }).toPass();
  await yes.click();
}
async function openMenu(page: Page) {
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  const menu = page.getByRole("dialog", { name: "Menu" });
  await expect(menu).toBeVisible();
  return menu;
}
test("protects personal pages and offers a working menu", async ({
  page,
}) => {
  await mock(page);
  await page.goto("/diario");
  await expect(page).toHaveURL(/entrar/);
  await openMenu(page);
  const plaque = page.getByRole("dialog").getByRole("link", { name: "As cartas" });
  await expect(plaque).toBeInViewport();
  await page.keyboard.press("Escape");
  await expect(plaque).toBeHidden();
  await expect(
    page.getByRole("heading", { name: "Volte ao seu livro" }),
  ).toBeVisible();
});
test("registers and opens the persisted diary", async ({ page }) => {
  await mock(page);
  await page.goto("/cadastro");
  await page.getByLabel("Como podemos chamar você?").fill("Ale");
  await page.getByLabel("Seu e-mail", { exact: true }).fill(user.email);
  await page.getByLabel("Sua senha", { exact: true }).fill("a-long-password");
  await agree(page);
  await page.getByRole("button", { name: "Começar meu diário" }).click();
  await expect(page).toHaveURL(/diario/);
  await expect(
    page.getByRole("heading", { name: reading.question }),
  ).toBeVisible();
});
test("creates a reading, reveals the actual draw, saves a note and chats", async ({
  page,
}) => {
  await session(page);
  await mock(page);
  await page.goto("/leitura");
  await page.getByLabel("Sua pergunta", { exact: true }).fill(reading.question);
  await page.getByRole("radio", { name: "Uma carta" }).check();
  const request = page.waitForRequest(
    (req) => req.url().endsWith("/readings") && req.method() === "POST",
  );
  await page.getByRole("button", { name: "Abrir as cartas" }).click();
  expect((await request).headers()["idempotency-key"]).toBeTruthy();
  expect((await request).postDataJSON()).toMatchObject({ spread: "daily", allow_reversed: true });
  await expect(page).toHaveURL(/app\/mesa\/reading-1/);
  await page.getByRole("button", { name: "Revelar carta 1" }).click();
  await expect(
    page.getByRole("button", { name: "Carta revelada: O Louco" }),
  ).toBeVisible();
  // The interpretation waits in its envelope until the person opens it.
  await expect(page.getByText(result.summary)).toHaveCount(0);
  await page.getByRole("button", { name: "Abrir a carta" }).click();
  await page.getByText("Conhecer as fontes desta leitura").click();
  await expect(page.getByText(sources[0].text)).toBeVisible();
  await page.getByRole("button", { name: "Notas" }).click();
  await page
    .getByLabel("Suas anotações privadas")
    .fill("Quero guardar esta reflexão.");
  await page.getByLabel("Guardar entre minhas favoritas").check();
  await page.getByRole("button", { name: "Salvar no diário" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Sua página foi guardada." }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Conversa" }).click();
  await page.getByLabel("Sua próxima pergunta").fill("a".repeat(480));
  await expect(page.getByText("480/500")).toBeVisible();
  await expect(page.getByText("Restam 20 caracteres")).toHaveCount(1);
  await page
    .getByLabel("Sua próxima pergunta")
    .fill("Como posso aprofundar essa reflexão?");
  await page.getByRole("button", { name: "Abrir a conversa" }).click();
  await expect(page.locator(".message-question")).toHaveText(
    "Como posso aprofundar essa reflexão?",
  );
  await page.reload();
  await page.getByRole("button", { name: "Abrir a carta" }).click();
  await page.getByRole("button", { name: "Notas" }).click();
  await expect(page.getByLabel("Suas anotações privadas")).toHaveValue(
    "Quero guardar esta reflexão.",
  );
});
test("confirms reading deletion in a dialog outside the scrollable paper", async ({ page }) => {
  await session(page);
  await mock(page);
  let deletes = 0;
  await page.route("**/api/v1/readings/reading-1", async (route) => {
    if (route.request().method() !== "DELETE") return route.fallback();
    deletes++;
    if (deletes === 1) return route.fulfill({ status: 503, json: { detail: "Unavailable" } });
    return route.fulfill({ status: 204 });
  });
  await page.goto("/app/mesa/reading-1");
  await page.getByRole("button", { name: "Abrir a carta" }).click();
  await page.getByRole("button", { name: "Notas" }).click();
  const note = page.getByLabel("Suas anotações privadas");
  await expect(note).toBeEnabled();
  const trigger = page.getByRole("button", { name: "Excluir esta leitura" });
  const paper = page.locator("section.page");
  const height = await paper.evaluate((element) => element.scrollHeight);
  await trigger.click();
  const dialog = page.getByRole("dialog", { name: "Excluir esta leitura" });
  await expect(dialog).toBeInViewport();
  expect(await paper.evaluate((element) => element.scrollHeight)).toBe(height);
  await expect(dialog.getByRole("button", { name: "Cancelar" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  expect(deletes).toBe(0);
  await note.fill("Rascunho para exclusão.");
  await trigger.click();
  await dialog.getByRole("button", { name: "Cancelar" }).click();
  await expect(dialog).toBeHidden();
  await expect(note).toHaveValue("Rascunho para exclusão.");
  expect(deletes).toBe(0);
  await trigger.click();
  await dialog.getByRole("button", { name: "Sim, excluir leitura" }).click();
  await expect(dialog.getByRole("alert")).toBeVisible();
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Sim, excluir leitura" }).click();
  await expect(page).toHaveURL(/app\/diario$/);
  expect(deletes).toBe(2);
});
test("refreshes concurrent expired requests only once", async ({ page }) => {
  await session(page);
  await mock(page);
  let refreshes = 0;
  await page.route("**/api/v1/**", async (route) => {
    const req = route.request();
    if (req.url().endsWith("/auth/refresh")) {
      refreshes++;
      await new Promise((r) => setTimeout(r, 200));
      await route.fulfill({ json: { ...tokens, access_token: "renewed" } });
    } else if (req.headers()["authorization"] === "Bearer test-access")
      await route.fulfill({ status: 401, json: { detail: "Expired" } });
    else await route.fallback();
  });
  await page.goto("/mesa/reading-1");
  await expect(page.getByText(reading.question, { exact: true })).toBeVisible();
  expect(refreshes).toBe(1);
});
test("retains idempotency after a failed request and shows quota errors", async ({
  page,
}) => {
  await session(page);
  await mock(page);
  const keys: string[] = [];
  await page.route("**/api/v1/readings", async (route) => {
    if (route.request().method() === "POST") {
      keys.push(route.request().headers()["idempotency-key"]);
      await route.fulfill({ status: 429, json: { detail: "Daily reading limit reached" } });
    } else await route.fallback();
  });
  await page.goto("/leitura");
  await page.getByLabel("Sua pergunta", { exact: true }).fill(reading.question);
  await page.getByRole("button", { name: "Abrir as cartas" }).click();
  await expect(page.getByRole("alert")).toContainText("acabaram");
  await page.getByRole("button", { name: "Abrir as cartas" }).click();
  await expect.poll(() => keys.length).toBe(2);
  expect(keys[0]).toBe(keys[1]);
  await expect(page.getByLabel("Sua pergunta", { exact: true })).toHaveValue(reading.question);
});
test("consumes reset tokens from the fragment without sending them in a URL", async ({
  page,
}) => {
  await mock(page);
  await page.goto("/redefinir-senha#token=synthetic-recovery-token");
  await expect(page).not.toHaveURL(/token=/);
  await page.getByLabel("Sua nova senha").fill("a-new-long-password");
  await page.getByRole("button", { name: "Salvar nova senha" }).click();
  await expect(page.getByRole("status")).toContainText("Senha atualizada");
});
test("keeps the destination between the doors and writes the name on the ticket", async ({ page }) => {
  await mock(page);
  await page.goto("/app/conta");
  await expect(page).toHaveURL("/entrar?returnUrl=%2Fapp%2Fconta");
  await page.locator(".account-switch").getByRole("link", { name: "Criar conta" }).click();
  await expect(page).toHaveURL("/cadastro?returnUrl=%2Fapp%2Fconta");
  await page.getByLabel("Como podemos chamar você?").fill(user.name);
  await expect(page.locator("arcana-ticket")).toContainText(new RegExp("Em nome de\\s*" + user.name));
  await page.getByLabel("Seu e-mail", { exact: true }).fill(user.email);
  const password = page.getByLabel("Sua senha", { exact: true });
  await password.fill("a-long-password");
  await page.getByRole("button", { name: "Mostrar a senha" }).click();
  await expect(password).toHaveAttribute("type", "text");
  await page.getByRole("button", { name: "Esconder a senha" }).click();
  await expect(password).toHaveAttribute("type", "password");
  await agree(page);
  await page.getByRole("button", { name: "Começar meu diário" }).click();
  await expect(page).toHaveURL("/app/conta");
});
test("the account shows the arcana found and keeps a new name", async ({ page }) => {
  await session(page);
  await mock(page);
  await nameless(page, [night(0), night(1)]);
  await page.goto("/app/conta");
  await expect(page.getByRole("list", { name: "Arcanos que já vieram até você" }).getByRole("listitem")).toHaveCount(2);
  const name = page.getByLabel("Como podemos chamar você?");
  await expect(name).toHaveValue(user.name);
  await expect(page.getByRole("button", { name: "Salvar nome" })).toHaveCount(0);
  await name.fill("Outro nome");
  const [saved] = await Promise.all([page.waitForRequest((r) => r.method() === "PATCH"), page.getByRole("button", { name: "Salvar nome" }).click()]);
  expect(saved.postDataJSON()).toEqual({ name: "Outro nome" });
  await expect(page.getByRole("status")).toContainText("Nome atualizado");
  await page.getByRole("button", { name: "Excluir minha conta" }).click();
  const remove = page.getByRole("button", { name: "Excluir definitivamente" });
  await expect(remove).toBeDisabled();
  await page.getByLabel("Sua senha").fill("a-long-password");
  await expect(remove).toBeEnabled();
  // What goes wrong is said where the person is.
  await page.route("**/api/v1/auth/delete-account", (route) => route.fulfill(route.request().postDataJSON().password === "right-password" ? { status: 204 } : { status: 403, json: { detail: "wrong_password" } }));
  await remove.click();
  await expect(page.getByRole("dialog", { name: "Excluir minha conta" }).getByRole("alert")).toContainText("Senha incorreta");
  await page.getByLabel("Sua senha").fill("right-password");
  await remove.click();
  await expect(page).toHaveURL("/");
});
test("a tab opened before a new publication still reaches the other pages", async ({ page }) => {
  await session(page);
  await mock(page);
  await page.goto("/app/conta");
  await expect(page.getByRole("heading", { name: "Minha conta", level: 1 })).toBeVisible();
  // The files of the old version are gone: the server answers with the page of the site.
  let gone = true;
  page.on("request", (r) => r.isNavigationRequest() && (gone = false));
  await page.route("**/*.js", (route) => (gone ? route.fulfill({ contentType: "text/html", body: "<!doctype html>" }) : route.continue()));
  await (await openMenu(page)).getByRole("link", { name: "Quadro do céu" }).click();
  await expect(page).toHaveURL("/ceu");
  await expect(page.getByRole("heading", { name: "Quadro do céu", level: 1 })).toBeVisible();
});
test("the cards can only be opened when there is a question", async ({ page }) => {
  await session(page);
  await mock(page);
  await page.goto("/app/leitura");
  const open = page.getByRole("button", { name: "Abrir as cartas" }), question = page.getByLabel("Sua pergunta", { exact: true });
  await expect(question).toBeVisible();
  await expect(open).toHaveCount(0);
  await question.fill("O que merece minha atenção?");
  await expect(open).toBeEnabled();
  await question.fill("");
  await expect(open).toHaveCount(0);
});
test("account pages do not link to themselves", async ({ page }) => {
  await mock(page);
  const switches = page.locator(".account-switch");
  await page.goto("/recuperar-senha");
  await expect(switches.getByRole("link", { name: "Esqueci minha senha" })).toHaveCount(0);
  await expect(switches.getByRole("link", { name: "Entrar", exact: true })).toBeVisible();
  await page.goto("/entrar");
  await expect(switches.getByRole("link", { name: "Entrar", exact: true })).toHaveCount(0);
  await expect(switches.getByRole("link", { name: "Esqueci minha senha" })).toBeVisible();
});
test("calculates an unknown-time chart without invented houses or ascendant", async ({
  page,
}) => {
  await session(page);
  await mock(page);
  await page.goto("/mapa");
  await page.getByLabel("Data de nascimento").fill("1990-07-15");
  await page.getByLabel("Não sei a hora").check();
  const city = page.getByRole("combobox", { name: "Cidade de nascimento" });
  await city.fill("sao paulo");
  await expect(page.getByRole("button", { name: "Abrir meu céu" })).toBeDisabled();
  await page.getByRole("option", { name: "São Paulo, SP", exact: true }).click();
  await expect(city).toHaveValue("São Paulo, SP");
  const request = page.waitForRequest(
    (req) => req.url().endsWith("/astrology/charts") && req.method() === "POST",
  );
  await page.getByRole("button", { name: "Abrir meu céu" }).click();
  expect((await request).postDataJSON()).toMatchObject({
    birth_time: null,
    timezone: "America/Sao_Paulo",
    fold: null,
  });
  await expect(page.getByText("Um retrato aproximado do céu.")).toBeVisible();
  await expect(page.locator(".planet-grid").getByText("Lua", { exact: true })).toBeVisible();
  await expect(page.locator(".natal-chart")).toHaveCount(0);
});
test("follows the threads between the planets of a chart", async ({ page }) => {
  await session(page);
  await mock(page);
  const place = (sign: string, position: number) => ({ sign, position });
  const tie = (p1_name: string, aspect: string, p2_name: string, orbit: number) => ({ p1_name, aspect, p2_name, orbit });
  const data = {
    birth_time_known: true, limitations: [], ascendant: place("Lib", 3),
    planets: { sun: place("Gem", 21.5), moon: place("Leo", 0.5), venus: place("Can", 27), jupiter: place("Sco", 5.3) },
    // The node has no medal here, and the last angle has no name.
    aspects: [tie("Moon", "square", "Jupiter", 4.8), tie("Moon", "conjunction", "Venus", -3.6), tie("Moon", "trine", "Mean_Node", 1), tie("Sun", "quintile", "Jupiter", 0.2)],
  };
  await page.route("**/astrology/charts?*", (route) => route.fulfill({ json: [{ id: "c", created_at: 1, birth_input: { birth_date: "1994-06-12", birth_time: "14:30:00" } }] }));
  await page.route("**/astrology/charts/c", (route) => route.fulfill({ json: { id: "c", created_at: 1, data } }));
  await page.goto("/app/mapa");
  await page.getByRole("button", { name: /12\/06\/1994/ }).click();
  const ties = page.locator(".ties li");
  const planet = (name: string) => page.locator(".planet-grid").getByRole("button", { name });
  // The whole chart fits the screen of a computer: nothing waits further down.
  if (page.viewportSize()!.width > 860) {
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeLessThanOrEqual(0);
    // Without 3D the drawing of the sky also stays clear of the sheet.
    const wheel = (await page.locator("arcana-sky-wheel").boundingBox())!, sheet = (await page.locator(".found").boundingBox())!;
    expect(wheel.x + wheel.width).toBeLessThanOrEqual(sheet.x);
  }
  await page.getByRole("button", { name: "Os fios do céu" }).click();
  // The closest to the exact angle comes first.
  await expect(ties).toHaveText([/Lua e Vênus.*Conjunção/, /Lua e Júpiter.*Quadratura/]);
  const positions = page.getByRole("button", { name: "Planetas" });
  await positions.click();
  await planet("Vênus").click();
  await page.getByRole("button", { name: "Os fios de Vênus" }).click();
  await expect(ties).toHaveText([/Vênus e Lua.*Conjunção/]);
  await positions.click();
  await expect(planet("Vênus")).toHaveAttribute("aria-pressed", "true");
  await planet("Sol").click();
  await page.getByRole("button", { name: "Os fios do Sol" }).click();
  await expect(ties).toHaveText([/Nenhum fio/]);
});
test("asks which hour it was when the clock went back on the day of birth", async ({
  page,
}) => {
  await session(page);
  await mock(page);
  await page.route("**/astrology/charts", (route) =>
    route.request().method() === "POST" && route.request().postDataJSON().fold === null
      ? route.fulfill({ status: 422, json: { detail: [{ msg: "Value error, Ambiguous local time; specify fold=0 (first) or 1 (second)" }] } })
      : route.fallback(),
  );
  await page.goto("/app/mapa");
  await page.getByLabel("Data de nascimento").fill("1999-02-28");
  await page.getByLabel("Hora", { exact: true }).fill("23:30");
  const city = page.getByRole("combobox", { name: "Cidade de nascimento" });
  await city.fill("sao paulo");
  await expect(page.getByRole("option").first()).toBeVisible();
  await city.press("ArrowDown");
  await city.press("Enter");
  await page.getByRole("button", { name: "Abrir meu céu" }).click();
  const request = page.waitForRequest(
    (req) => req.url().endsWith("/astrology/charts") && req.method() === "POST",
  );
  await page.getByRole("button", { name: "A segunda" }).click();
  expect((await request).postDataJSON()).toMatchObject({ birth_time: "23:30", fold: 1 });
  await expect(page.locator(".planet-grid")).toBeVisible();
});
test("catalogue search uses server cards and pages fit the viewport", async ({
  page,
}) => {
  await mock(page);
  await page.goto("/biblioteca");
  await expect(page.getByRole("heading", { name: "O Louco" })).toBeVisible();
  await page.getByRole("searchbox", { name: "Buscar uma carta ou um tema" }).fill("inexistente");
  await expect(
    page.getByText("Nenhuma carta encontrada"),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});

/** A small deck with two parts, and words that only one card has. */
async function smallDeck(page: Page) {
  await mock(page);
  const card = (id: string, name: string, suit: string | null) => ({
    id, name, suit, arcana: suit ? "minor" : "major", keywords: [`Palavra de ${name}`], meaning: `Sentido de ${name}.`, reversed: `Avesso de ${name}.`, love: `Amor em ${name}.`, work: `Trabalho em ${name}.`, question: `Pergunta de ${name}?`,
  });
  const majors = Array.from({ length: 22 }, (_, i) => card(`major-${String(i).padStart(2, "0")}`, `Arcano ${i}`, null));
  const deck = [...majors, card("cups-ace", "Ás de Copas", "cups"), { ...card("cups-queen", "Rainha de Copas", "cups"), love: "Um farol aceso.", keywords: ["Empatia"] }];
  await page.route("**/api/v1/cards", (route) => route.fulfill({ json: deck }));
  await page.goto("/biblioteca");
  return { sheet: page.getByRole("region", { name: "Significado" }), chosen: page.getByRole("radio", { checked: true }) };
}

test("brings a card from the fan to the table and tells all that it says", async ({ page }) => {
  const { sheet, chosen } = await smallDeck(page);
  await expect(sheet).toContainText("Arcano Maior");
  await expect(sheet).toContainText("Sentido de Arcano 0.");
  // The fan has to be open and still before a card is touched by its place.
  await page.waitForFunction(() => document.querySelector("arcana-card-fan li") && !document.getAnimations().length);
  // The next card covers its right side, as in a hand of cards.
  const second = (await page.getByRole("radio", { name: "II, Arcano 2" }).boundingBox())!;
  await page.mouse.click(second.x + second.width * 0.42, second.y + second.height * 0.3);
  await expect(sheet.getByRole("heading", { name: "Arcano 2" })).toBeVisible();
  await expect(chosen).toHaveAccessibleName("II, Arcano 2");
  // The card that was on the table went back to the fan.
  await expect(page.locator(".stage arcana-card-face")).toHaveCount(1);
  await sheet.getByRole("button", { name: "Ver detalhes" }).click();
  for (const text of ["Avesso de Arcano 2.", "Amor em Arcano 2.", "Trabalho em Arcano 2.", "Pergunta de Arcano 2?"]) await expect(sheet).toContainText(text);
  await sheet.getByRole("button", { name: "Voltar" }).click();
  await page.keyboard.press("ArrowRight");
  await expect(sheet).toContainText("Sentido de Arcano 3.");
  await sheet.getByRole("link", { name: "Nova leitura" }).click();
  await expect(page).toHaveURL(/\/entrar/);
});

test("changes the suit and finds a card by its name or by what it says", async ({ page }) => {
  const { sheet, chosen } = await smallDeck(page);
  const suits = page.getByRole("group", { name: "Partes do baralho" }), search = page.getByRole("searchbox");
  await suits.getByRole("button", { name: /Copas/ }).click();
  await expect(chosen).toHaveAccessibleName("I, Ás de Copas");
  await expect(page.locator("arcana-card-fan li")).toHaveCount(2);
  await suits.getByRole("button", { name: /Maiores/ }).click();
  await expect(page.locator("arcana-card-fan li")).toHaveCount(22);
  // Only from the start of a word, with or without accents.
  await search.fill("arol");
  await expect(page.getByText("Nenhuma carta encontrada")).toBeVisible();
  await search.fill("farol");
  await page.getByRole("button", { name: "Rainha de Copas" }).click();
  await expect(sheet.getByRole("heading", { name: "Rainha de Copas" })).toBeVisible();
  await expect(sheet).toContainText("Empatia");
  await search.fill("empat");
  await expect(page.getByText("1 carta encontrada")).toBeVisible();
  await expect(suits.getByRole("button", { name: /Copas/ })).toHaveAttribute("aria-pressed", "true");
  await search.fill("arcano 21");
  await search.press("Enter");
  await expect(chosen).toHaveAccessibleName("XXI, Arcano 21");
  await expect(chosen).toBeInViewport();
});

test("slides along the fan without choosing a card", async ({ page }) => {
  const { sheet } = await smallDeck(page);
  const last = page.getByRole("radio", { name: "XXI, Arcano 21" }), fan = (await page.locator("arcana-card-fan").boundingBox())!;
  await expect(last).toBeHidden();
  const y = fan.y + fan.height * 0.6;
  // On every screen the fan is seen without rolling the page.
  expect(fan.y + fan.height * 0.75).toBeLessThan(page.viewportSize()!.height);
  // Enough to reach the end of the fan even when no pull is fast.
  for (let i = 0; i < 9; i++) {
    await page.mouse.move(fan.width * 0.8, y);
    await page.mouse.down();
    await page.mouse.move(fan.width * 0.2, y, { steps: 5 });
    await page.mouse.up();
  }
  await expect(last).toBeInViewport();
  // The chosen card is out of sight, and the keyboard still enters the fan by one that is not.
  await expect(page.locator('arcana-card-fan [tabindex="0"]')).toBeVisible();
  await expect(sheet).toContainText("Sentido de Arcano 0.");
  await page.mouse.wheel(0, -4000);
  await expect(last).toBeHidden();
});

for (const size of [{ width: 1280, height: 800 }, { width: 900, height: 1000 }, { width: 390, height: 844 }]) {
  test(`the deck fits a screen of ${size.width} by ${size.height}`, async ({ page }) => {
    await page.setViewportSize(size);
    const { sheet } = await smallDeck(page);
    await sheet.getByRole("button", { name: "Ver detalhes" }).click();
    await expect(page.getByRole("radio", { checked: true })).toBeInViewport();
    const wrong = await page.evaluate(() => ({
      wide: document.documentElement.scrollWidth - innerWidth,
      out: [...document.querySelectorAll(".sheet, .stage, .suits")].filter((e) => e.getBoundingClientRect().right > innerWidth).length,
      inner: [...document.querySelectorAll("main *")].filter((e) => /auto|scroll/.test(getComputedStyle(e).overflowY)).length,
    }));
    expect(wrong).toEqual({ wide: 0, out: 0, inner: 0 });
  });
}

test("public navigation hides private destinations and private layout has its own routes", async ({
  page,
}) => {
  await mock(page);
  await page.goto("/cadastro");
  await openMenu(page);
  const nav = page.getByRole("dialog", { name: "Menu" });
  await expect(nav.getByRole("link", { name: "Meu diário" })).toHaveCount(0);
  await expect(
    nav.getByRole("link", { name: "Entrar", exact: true }),
  ).toBeVisible();
  await page.goto("/app/mapa");
  await expect(page).toHaveURL(/entrar\?returnUrl=%2Fapp%2Fmapa/);
  await page.getByLabel("Seu e-mail", { exact: true }).fill(user.email);
  await page.getByLabel("Sua senha", { exact: true }).fill("a-long-password");
  await page.getByRole("button", { name: "Entrar no meu livro" }).click();
  await expect(page).toHaveURL("/app/mapa");
  await openMenu(page);
  await expect(nav.getByRole("link", { name: "Meu diário" })).toBeVisible();
  await expect(
    nav.getByRole("link", { name: "Entrar", exact: true }),
  ).toHaveCount(0);
  await page.goto("/entrar");
  await expect(page).toHaveURL("/app/diario");
  await page.goto("/app/conta");
  await expect(page.getByRole("heading", { name: "Minha conta", level: 1 })).toBeVisible();
});

test("the salon keeps the menu in sight and a way back from the conversation", async ({ page }) => {
  await mock(page);
  await page.goto("/ritual");
  await page.getByRole("button", { name: "Sentar à mesa" }).click();
  await page.getByRole("button", { name: "Voltar ao salão" }).click();
  await expect(page.getByRole("button", { name: "Sentar à mesa" })).toBeVisible();
  await (await openMenu(page)).getByRole("link", { name: "Início" }).click();
  await expect(page).toHaveURL("/");
});

test("signs out of this device only, from the bar or from the menu", async ({ page }) => {
  await session(page);
  await mock(page);
  const asked: unknown[] = [];
  await page.route("**/api/v1/auth/logout", async (route) => {
    asked.push(route.request().postDataJSON());
    await route.fulfill({ status: 204 });
  });
  await page.goto("/app/diario");
  const note = page.getByLabel("Anotação privada");
  await note.fill("Ainda não guardei.");
  page.once("dialog", (dialog) => dialog.dismiss());
  // On a phone only the menu has the way out: the bar is for the stars.
  const phone = page.viewportSize()!.width <= 480;
  await (phone ? await openMenu(page) : page.locator("arcana-top-bar")).getByRole("button", { name: "Sair", exact: true }).first().click();
  await expect(note).toHaveValue("Ainda não guardei.");
  expect(asked).toEqual([]);
  page.once("dialog", (dialog) => dialog.accept());
  await (await openMenu(page)).getByRole("button", { name: "Sair" }).click();
  await expect(page).toHaveURL("/entrar");
  expect(asked).toEqual([{ everywhere: false }]);
  await expect(page.getByRole("button", { name: "Sair", exact: true })).toHaveCount(0);
});

test("warns before abandoning private diary changes", async ({ page }) => {
  await session(page);
  await mock(page);
  await page.goto("/app/diario");
  const note = page.getByLabel("Anotação privada");
  await expect(note).toBeVisible();
  await note.fill("Rascunho ainda não salvo.");
  page.once("dialog", (dialog) => dialog.dismiss());
  await page.getByRole("button", { name: /Favoritas/ }).click();
  await expect(note).toHaveValue("Rascunho ainda não salvo.");
  page.once("dialog", (dialog) => dialog.dismiss());
  await (await openMenu(page)).getByRole("link", { name: "Nova leitura" }).click();
  await expect(page).toHaveURL(/app\/diario/);
  page.once("dialog", (dialog) => dialog.accept());
  await (await openMenu(page)).getByRole("link", { name: "Nova leitura" }).click();
  await expect(page).toHaveURL(/app\/leitura/);
});

test("preserves reading-room drafts until saved or explicitly discarded", async ({
  page,
}) => {
  await session(page);
  await mock(page);
  await page.goto("/app/mesa/reading-1");
  await page.getByRole("button", { name: "Abrir a carta" }).click();
  await page.getByRole("button", { name: "Notas" }).click();
  const note = page.getByLabel("Suas anotações privadas");
  await expect(note).toBeEnabled();
  await note.fill("Quero voltar a esta reflexão.");
  page.once("dialog", (dialog) => dialog.dismiss());
  await (await openMenu(page)).getByRole("link", { name: "Nova leitura" }).click();
  await expect(page).toHaveURL(/app\/mesa\/reading-1/);
  await expect(note).toHaveValue("Quero voltar a esta reflexão.");
  await page.getByRole("button", { name: "Salvar no diário" }).click();
  await expect(page.getByRole("status").filter({ hasText: "guardada" })).toBeVisible();
  await (await openMenu(page)).getByRole("link", { name: "Nova leitura" }).click();
  await expect(page).toHaveURL(/app\/leitura/);
});

test("ignores a stale unauthorized response after a newer login", async ({
  page,
}) => {
  await session(page);
  await mock(page);
  let releaseOldRequest: (() => void) | undefined;
  let startedOldRequest: (() => void) | undefined;
  const started = new Promise<void>((resolve) => (startedOldRequest = resolve));
  let refreshCalls = 0;
  await page.route("**/api/v1/auth/refresh", async (route) => {
    refreshCalls++;
    await route.fallback();
  });
  await page.route("**/api/v1/readings/reading-1", async (route) => {
    startedOldRequest?.();
    await new Promise<void>((resolve) => (releaseOldRequest = resolve));
    await route.fulfill({ status: 401, json: { detail: "expired-old-session" } });
  });
  await page.goto("/app/mesa/reading-1");
  await started;
  await (await openMenu(page)).getByRole("link", { name: "Minha conta" }).click();
  await expect(page.getByRole("heading", { name: "Minha conta", level: 1 })).toBeVisible();
  await page.getByRole("button", { name: "Sair de todos os dispositivos" }).click();
  await expect(page).toHaveURL("/entrar");
  await (await openMenu(page)).getByRole("link", { name: "Entrar", exact: true }).click();
  await page.getByLabel("Seu e-mail", { exact: true }).fill(user.email);
  await page.getByLabel("Sua senha", { exact: true }).fill("a-long-password");
  await page.getByRole("button", { name: /Entrar no meu livro/ }).click();
  await expect(page).toHaveURL("/app/diario");
  releaseOldRequest?.();
  await openMenu(page);
  await expect(page.getByRole("link", { name: "Minha conta" })).toBeVisible();
  expect(refreshCalls).toBe(0);
});

test("the reception is only for who arrives", async ({ page }) => {
  await session(page);
  await mock(page);
  await page.goto("/ritual");
  await expect(page).toHaveURL("/app/diario");
  const menu = await openMenu(page);
  await expect(menu.getByRole("link", { name: "Nova leitura" })).toBeVisible();
  await expect(menu.getByRole("link", { name: "O salão" })).toHaveCount(0);
  // The table of the home is the one of the readings.
  await page.goto("/");
  await page.getByRole("button", { name: "A mesa" }).click();
  await page.getByRole("link", { name: "Sentar à mesa" }).click();
  await expect(page).toHaveURL("/app/leitura");
  // So is the one on the film of the diary.
  await page.goto("/app/diario");
  await expect(page.getByLabel("Lugares do Arcana").getByRole("link", { name: "A mesa" })).toHaveAttribute("href", "/app/leitura");
  // The way out of the observatory is the diary, not the reception.
  await page.goto("/ritual?cena=observatorio");
  await page.getByRole("button", { name: "Voltar ao diário" }).click();
  await expect(page).toHaveURL("/app/diario");
});

test("an account made from the reception goes to the diary", async ({ page }) => {
  await mock(page);
  await page.goto("/cadastro?returnUrl=%2Fritual");
  await signUp(page);
  await expect(page).toHaveURL("/app/diario");
});

test("asks for the birth data in the observatory and reads the chart", async ({
  page,
}) => {
  await session(page);
  await mock(page);
  await page.goto("/ritual?cena=observatorio");
  const skip = page.getByRole("button", { name: "Pular" });
  await skip.click();
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByRole("button", { name: "Vamos" }).click();
  await page.getByLabel("Data de nascimento").fill("1990-07-15");
  await page.getByRole("button", { name: "Foi neste dia" }).click();
  await page.getByRole("button", { name: "Não sei a hora" }).click();
  await page.getByLabel("Cidade de nascimento").fill("sao paulo");
  const chart = page.waitForRequest(
    (req) => req.url().endsWith("/astrology/charts") && req.method() === "POST",
  );
  await page.getByRole("button", { name: "São Paulo, SP", exact: true }).click();
  expect((await chart).postDataJSON()).toMatchObject({
    birth_date: "1990-07-15",
    birth_time: null,
    timezone: "America/Sao_Paulo",
    fold: null,
  });
  const spoken = page.locator(".box [aria-live]");
  await expect(spoken).toContainText("Achei.");
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(spoken).toContainText("12,3 graus de Câncer");
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(spoken).toContainText("Sem a hora");
  await page.getByRole("button", { name: "Continuar" }).click();
  const request = page.waitForRequest(
    (req) => req.url().endsWith("/readings") && req.method() === "POST",
  );
  await page.getByRole("button", { name: "Como eu costumo amar?" }).click();
  expect((await request).postDataJSON()).toMatchObject({ kind: "astrology", chart_id: "chart-1" });
  await expect(spoken).toContainText(result.summary);
});

test("answers a question in crisis with care instead of a reading", async ({
  page,
}) => {
  await session(page);
  await mock(page);
  const blocked = { ...reading, status: "failed", result: null, error_code: "guard_crisis" };
  await page.route("**/readings", (route) =>
    route.request().method() === "POST"
      ? route.fulfill({ status: 202, json: { ...blocked, status: "pending", error_code: null } })
      : route.fallback(),
  );
  await page.route("**/readings/reading-1", (route) => route.fulfill({ json: blocked }));
  await page.route("**/astrology/charts?**", (route) => route.fulfill({ json: [{ id: "chart-1", created_at: 1, birth_input: { birth_date: "1990-07-15", birth_time: null } }] }));
  await page.route("**/astrology/charts/chart-1", (route) => route.fulfill({ json: { id: "chart-1", created_at: 1, data: { birth_time_known: false, planets: { moon: { sign: "Can", position: 12.3 } }, limitations: [] } } }));
  await page.goto("/ritual?cena=observatorio");
  const skip = page.getByRole("button", { name: "Pular" }), on = page.getByRole("button", { name: "Continuar" });
  await skip.click();
  await on.click();
  await page.getByRole("button", { name: "Rever o céu de 15/07/1990" }).click();
  const told = page.locator(".box [aria-live]");
  for (const line of ["Achei.", "E a sua Lua", "Sem a hora"]) {
    await expect(told).toContainText(line);
    await on.click();
  }
  await page.getByRole("button", { name: "Quero dizer com as minhas palavras" }).click();
  await page.getByLabel("Sua pergunta").fill("Uma pergunta difícil");
  await page.getByRole("button", { name: "Perguntar" }).click();
  const spoken = page.locator(".box [aria-live]");
  await expect(spoken).toContainText("você importa mais do que qualquer leitura");
  await skip.click();
  await expect(page.getByRole("button", { name: "Ligar para o CVV, 188" })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Virar/ })).toHaveCount(0);
  await page.goto("/app/mesa/reading-1");
  await expect(page.getByRole("link", { name: "Ligar para o CVV, 188" })).toHaveAttribute("href", "tel:188");
  await expect(page.getByRole("button", { name: "Tentar a interpretação novamente" })).toHaveCount(0);
});

const majors = ["O Louco", "O Mago", "A Sacerdotisa"].map((name, i) => ({
  id: `major-0${i}`,
  name,
  arcana: "major",
  suit: null,
  keywords: ["Começo", "Leveza", "Confiança"],
  meaning: `Sentido de ${name}.`,
  reversed: `Avesso de ${name}.`,
  love: `Amor em ${name}.`,
  work: `Trabalho em ${name}.`,
  question: `Pergunta de ${name}?`,
}));
const claim = { card_id: "major-01", name: "O Mago", claim: "major-01.1.signed" };
const soon = () => Math.floor(Date.now() / 1000) + 3600;
const night = (i: number, words = "") => ({ card_id: majors[i].id, name: majors[i].name, night: `2026-10-1${i}`, words });
/** The API of the nameless card, with a catalogue of three arcana. */
async function nameless(page: Page, start: ReturnType<typeof night>[] = [], portrait: object = reading) {
  // Without the typewriter, each touch moves exactly one line.
  await page.emulateMedia({ reducedMotion: "reduce" });
  const calls: { method: string; path: string; body: unknown }[] = [];
  let found = start;
  let tonight: ReturnType<typeof night> | null = null;
  const state = () => ({ total: majors.length, found, tonight, next_night_at: soon(), portrait_id: null });
  await page.route("**/api/v1/cards", (route) => route.fulfill({ json: majors }));
  await page.route(/\/api\/v1\/encounters/, async (route) => {
    const req = route.request(), path = new URL(req.url()).pathname.replace("/api/v1", "");
    const body = req.postDataJSON();
    calls.push({ method: req.method(), path, body });
    if (path === "/encounters/visitor") return route.fulfill({ json: { ...claim, next_night_at: soon() } });
    if (path === "/encounters/portrait") return route.fulfill({ status: 202, json: portrait });
    if (req.method() === "POST") {
      tonight = body.claim ? night(1) : night(found.length);
      found = [...found, tonight];
    }
    if (req.method() === "PUT") {
      const saved = { ...found.find((x) => path.endsWith(x.card_id))!, words: body.words };
      found = found.map((x) => (x.card_id === saved.card_id ? saved : x));
      return route.fulfill({ json: saved });
    }
    return route.fulfill({ json: state() });
  });
  return calls;
}
/** Reads every line of the host to the end and returns what was said. */
async function listen(page: Page) {
  const line = page.locator(".note .sr").first();
  const more = page.getByRole("button", { name: "Continuar" });
  const heard: string[] = [];
  await more.waitFor();
  while (await more.count()) {
    const current = (await line.textContent()) ?? "";
    heard.push(current);
    await more.click();
    await expect(line).not.toHaveText(current);
  }
  return heard.join(" ");
}

test("a visitor turns a card and the diary receives that same card", async ({ page }) => {
  await mock(page);
  const calls = await nameless(page);
  await page.goto("/");
  await expect(page.getByText("0 de 3")).toBeVisible();
  await page.getByRole("button", { name: "Virar a carta da noite" }).click();
  await expect(page.getByRole("heading", { name: "O Mago" })).toBeVisible();
  await listen(page);
  await page.getByRole("button", { name: "Criar meu diário" }).click();
  await page.getByLabel("Como podemos chamar você?").fill("Ale");
  await page.getByLabel("Seu e-mail", { exact: true }).fill(user.email);
  await page.getByLabel("Sua senha", { exact: true }).fill("a-long-password");
  await agree(page);
  await page.getByRole("button", { name: "Começar meu diário" }).click();
  await expect(page).toHaveURL("/");
  await expect(page.getByText("1 de 3")).toBeVisible();
  await expect(page.getByRole("button", { name: "Rever a carta de hoje" })).toBeEnabled();
  const turns = calls.filter((x) => x.method === "POST" && x.path === "/encounters");
  expect(turns).toHaveLength(1);
  expect(turns[0].body).toMatchObject({ claim: claim.claim });
  expect(await page.evaluate(() => localStorage.getItem("arcana.visitor-card"))).toBeNull();
});

/** In the salon, goes on with the talk until the choice appears. */
async function until(page: Page, name: string) {
  const choice = page.getByRole("button", { name, exact: true }), on = page.getByRole("button", { name: "Continuar" });
  await expect(async () => {
    // The last touch takes the button away as the choices come.
    if (!(await choice.count())) await on.click({ timeout: 300 });
    await expect(choice).toBeVisible({ timeout: 100 });
  }).toPass({ intervals: [50] });
  return choice;
}

test("a question in crisis gets care before any card, and only the visitor's own words are read", async ({ page }) => {
  await mock(page);
  const calls = await nameless(page);
  const read: unknown[] = [];
  let code: string | null = "guard_crisis";
  await page.route("**/api/v1/care", (route) => {
    read.push(route.request().postDataJSON());
    return code === "off" ? route.fulfill({ status: 503, json: { detail: "care_unavailable" } }) : route.fulfill({ json: { code } });
  });
  await page.goto("/ritual");
  await page.getByRole("button", { name: "Sentar à mesa" }).click();
  await page.getByRole("button", { name: "Pular para a escolha" }).click();
  const own = page.getByRole("button", { name: "Quero dizer com as minhas palavras" });
  const ask = async (question: string) => {
    await own.click();
    await expect(page.getByRole("link", { name: "188" })).toHaveAttribute("href", "tel:188");
    await page.getByLabel("Sua pergunta").fill(question);
    await page.getByRole("button", { name: "Perguntar" }).click();
  };
  await ask("Por que eu ainda estou aqui?");
  await until(page, "Ligar para o CVV, 188");
  await expect(page.getByRole("button", { name: "Conversar por chat no CVV" })).toBeVisible();
  // No card was spent, and no account is offered.
  expect(calls.filter((x) => x.path === "/encounters/visitor")).toHaveLength(0);
  await expect(page.getByRole("button", { name: "Criar meu diário" })).toHaveCount(0);
  await page.getByRole("button", { name: "Fazer outra pergunta" }).click();
  // When the server cannot tell, the help comes before the card, and the person decides.
  code = "off";
  await ask("O que eu quero aprender?");
  await until(page, "Ligar para o CVV, 188");
  expect(calls.filter((x) => x.path === "/encounters/visitor")).toHaveLength(0);
  await page.getByRole("button", { name: "Seguir para a carta" }).click();
  await until(page, "Virar a carta");
  await page.getByRole("button", { name: "Mudar a pergunta" }).click();
  await page.getByRole("button", { name: "O trabalho" }).click();
  await page.getByRole("button", { name: "Que passo eu estou adiando na minha carreira?" }).click();
  await until(page, "Criar meu diário");
  expect(read).toEqual([{ question: "Por que eu ainda estou aqui?" }, { question: "O que eu quero aprender?" }]);
});

test("who arrives turns a card in the salon before any account, and finds it there after signing up", async ({ page }) => {
  await mock(page);
  const calls = await nameless(page);
  await page.goto("/ritual");
  await page.getByRole("button", { name: "Sentar à mesa" }).click();
  // The skip stops at the next choice, and says so.
  await page.getByRole("button", { name: "Pular para a escolha" }).click();
  await page.getByRole("button", { name: "O trabalho" }).click();
  // One choice back, and out of the free text, without starting over.
  await page.getByRole("button", { name: "Mudar de assunto" }).click();
  await page.getByRole("button", { name: "O trabalho" }).click();
  await page.getByRole("button", { name: "Quero dizer com as minhas palavras" }).click();
  await page.getByRole("button", { name: "Ver as perguntas prontas" }).click();
  const question = "Que passo eu estou adiando na minha carreira?";
  await page.getByRole("button", { name: question }).click();
  const diary = page.getByRole("button", { name: "Criar meu diário" });
  await (await until(page, "Virar a carta")).click();
  const told = page.locator(".box [aria-live]");
  await expect(told).toContainText("O Mago, o arcano I.");
  await expect(diary).toHaveCount(0);
  // Skipping the reading ends in the reading, never in the invitation.
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(told).toContainText("Trabalho em O Mago.");
  await page.getByRole("button", { name: "Pular para o fim da fala" }).click();
  await expect(told).toContainText("Pergunta de O Mago?");
  await expect(diary).toHaveCount(0);
  // Another question looks at the same card of the night.
  await page.getByRole("button", { name: "Mudar a pergunta" }).click();
  await page.getByRole("button", { name: question }).click();
  await expect(told).toContainText("já está virada: O Mago");
  await (await until(page, "Criar meu diário")).click();
  await signUp(page);
  await expect(page).toHaveURL("/ritual");
  await expect(told).toContainText("O Mago já está guardada");
  expect(calls.filter((x) => x.path === "/encounters/visitor")).toHaveLength(1);
  expect(calls.find((x) => x.path === "/encounters" && x.method === "POST")?.body).toMatchObject({ claim: claim.claim });
  const asked = page.waitForRequest((req) => req.url().endsWith("/readings") && req.method() === "POST");
  await (await until(page, "Três cartas")).click();
  expect((await asked).postDataJSON()).toMatchObject({ question, spread: "three_cards", kind: "tarot" });
  await expect(page.getByRole("button", { name: /^Virar/ })).toBeVisible();
  // The salon is not a place to come back to: the next visit goes to the diary.
  await page.goto("/ritual");
  await expect(page).toHaveURL("/app/diario");
});

test("one touch in the middle of a line goes on with the talk", async ({ page }) => {
  await mock(page);
  await page.goto("/ritual");
  await page.getByRole("button", { name: "Sentar à mesa" }).click();
  const told = page.locator(".box [aria-live]");
  await expect(told).toContainText("Você veio.");
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(told).toContainText("Sente-se perto de mim.");
});

test("the fan of the deck says how many cards are out of sight, and brings them", async ({ page }) => {
  await mock(page);
  const deck = Array.from({ length: 22 }, (_, i) => ({ ...majors[0], id: `major-${String(i).padStart(2, "0")}`, name: `Arcano ${i}` }));
  await page.route("**/api/v1/cards", (route) => route.fulfill({ json: deck }));
  await page.goto("/biblioteca");
  const more = page.getByRole("button", { name: /^Ver mais \d+ cartas? à direita$/ });
  await expect(more).toBeVisible();
  await expect(page.getByRole("button", { name: /à esquerda$/ })).toHaveCount(0);
  await expect(async () => {
    if (await more.count()) await more.click({ timeout: 500 });
    await expect(more).toHaveCount(0, { timeout: 100 });
  }).toPass();
  await page.getByRole("radio", { name: "XXI, Arcano 21" }).click();
  await expect(page.getByRole("heading", { name: "Arcano 21" })).toBeVisible();
  await expect(page.getByRole("button", { name: /à esquerda$/ })).toBeVisible();
});

test("keeps the words of the night and shows the card again without another draw", async ({ page }) => {
  await session(page);
  await mock(page);
  const calls = await nameless(page, [night(0, "Recomecei.")]);
  await page.goto("/");
  await page.getByRole("button", { name: "Virar a carta da noite" }).click();
  await listen(page);
  await page.getByLabel("Suas palavras sobre a carta").fill("Nas minhas mãos.");
  await page.getByRole("button", { name: "Guardar" }).click();
  await page.getByRole("button", { name: "Rever a carta de hoje" }).click();
  await listen(page);
  await expect(page.getByLabel("Suas palavras sobre a carta")).toHaveValue("Nas minhas mãos.");
  await page.getByRole("button", { name: "Guardar" }).click();
  await expect(page.getByRole("button", { name: "Rever a carta de hoje" })).toBeEnabled();
  await page.getByRole("button", { name: "Rever O Louco" }).press("Enter");
  await listen(page);
  await expect(page.getByLabel("Suas palavras sobre a carta")).toHaveValue("Recomecei.");
  expect(calls.filter((x) => x.method === "POST")).toHaveLength(1);
});

test("after the last arcana the nameless card shows the person", async ({ page }) => {
  await session(page);
  await mock(page);
  await nameless(page, [night(0), night(1), night(2)]);
  await page.goto("/");
  await page.getByRole("button", { name: "Olhar de novo para a carta" }).click();
  await expect(page.getByRole("heading", { name: user.name })).toBeVisible();
  expect(await listen(page)).toContain(result.summary);
  await page.getByRole("button", { name: "Abrir no meu diário" }).click();
  await expect(page).toHaveURL("/app/mesa/reading-1");
});

test("a portrait stopped for care opens help and lets the person rewrite", async ({ page }) => {
  await session(page);
  await mock(page);
  await nameless(page, [night(0), night(1), night(2)], { ...reading, status: "failed", result: null, error_code: "guard_crisis" });
  await page.goto("/");
  await page.getByRole("button", { name: "Olhar de novo para a carta" }).click();
  await listen(page);
  await expect(page.getByRole("button", { name: "Ligar para o CVV, 188" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Rever O Mago" })).toBeVisible();
});

test("the diary leads to every place and survives an unavailable API", async ({ page }) => {
  await mock(page);
  await page.route("**/api/v1/cards", (route) => route.abort());
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Tentar de novo" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Virar a carta da noite" })).toBeDisabled();
  await page.getByRole("button", { name: "Baralho" }).click();
  await page.getByRole("link", { name: "Ver o baralho" }).click();
  await expect(page).toHaveURL("/biblioteca");
  await page.goto("/");
  await page.getByRole("button", { name: "Observatório" }).click();
  await page.getByRole("button", { name: "Observatório" }).click();
  await expect(page).toHaveURL("/ritual?cena=observatorio");
});

test("the person chooses who receives them on the first screen", async ({ page }) => {
  await mock(page);
  await page.goto("/");
  await expect(page.getByRole("region", { name: "O Anfitrião" })).toBeVisible();
  await page.getByRole("button", { name: "Chamar a Anfitriã" }).last().click();
  await expect(page.getByRole("region", { name: "A Anfitriã" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("region", { name: "A Anfitriã" })).toBeVisible();
});

test("turns the pages of the diary, by the corners and by the index", async ({ page }) => {
  await session(page);
  await mock(page);
  const questions = ["Primeira pergunta guardada?", "Segunda pergunta guardada?"];
  await page.route("**/api/v1/readings?**", (route) =>
    route.fulfill({ json: questions.map((question, i) => ({ ...reading, id: "reading-" + (i + 1), question })) }),
  );
  await page.goto("/app/diario");
  await expect(page.getByRole("heading", { name: questions[0] })).toBeVisible();
  await expect(page.getByRole("button", { name: "Leitura anterior" })).toHaveCount(0);
  await page.getByRole("button", { name: "Próxima leitura" }).click();
  await expect(page.getByRole("heading", { name: questions[1] })).toBeVisible();
  await page.getByRole("button", { name: "Índice" }).click();
  await page.getByRole("button", { name: new RegExp(questions[0].replace("?", "")) }).click();
  await expect(page.getByRole("heading", { name: questions[0] })).toBeVisible();
  await expect(page.getByLabel("Anotação privada")).toBeEnabled();
});

test("counts a visit once a day, without saying who came", async ({ page }) => {
  await session(page);
  await mock(page);
  let answer = 503;
  const sent: { body: string | null; account: string | undefined }[] = [];
  await page.route("**/api/v1/visits", (route) => {
    const request = route.request();
    sent.push({ body: request.postData(), account: request.headers()["authorization"] });
    return route.fulfill({ status: answer });
  });
  await page.goto("/");
  await expect.poll(() => sent.length).toBe(1);
  answer = 204;
  await page.reload();
  await expect.poll(() => page.evaluate(() => localStorage.getItem("arcana.visit"))).toBeTruthy();
  await page.reload();
  await expect(page.getByRole("region", { name: "O Anfitrião" })).toBeVisible();
  expect(sent).toEqual(Array(2).fill({ body: null, account: undefined }));
});

test("two tabs that open together are one visit", async ({ page, context }) => {
  const other = await context.newPage(), sent: string[] = [];
  for (const tab of [page, other]) {
    await mock(tab);
    await tab.route("**/api/v1/visits", async (route) => {
      sent.push(route.request().url());
      await new Promise((done) => setTimeout(done, 600));
      await route.fulfill({ status: 204 });
    });
  }
  await Promise.all([page.goto("/"), other.goto("/")]);
  await expect.poll(() => page.evaluate(() => localStorage.getItem("arcana.visit"))).toBeTruthy();
  await page.waitForTimeout(900);
  expect(sent.length).toBe(1);
});

/** The administration of who runs the house. */
async function house(page: Page, start: string, at = "/app/administracao") {
  await session(page);
  await mock(page);
  let status = start;
  const order = { id: "order-7", number: 7, price_cents: 1490, email: "buyer@example.com", title: "O céu do nosso sim", status: "released", pix_id: "ARCANA7", created_at: 1792270000 };
  const access = () => ({ status, until: status === "open" ? soon() : null, recovery_left: 8 });
  await page.route("**/api/v1/admin/**", (route) => {
    const req = route.request(), path = new URL(req.url()).pathname.replace("/api/v1/admin", ""), body = req.postDataJSON();
    if (status === "none") return route.fulfill({ status: 404, json: { detail: "Not Found" } });
    if (path === "/factor") return route.fulfill(body.password === "right" ? { json: { secret: "ABCDEFGH", uri: "otpauth://totp/Arcana:a?secret=ABCDEFGH" } } : { status: 403, json: { detail: "wrong_password" } });
    if (path === "/factor/confirm" || path === "/enter") {
      if (body.code !== "123456") return route.fulfill({ status: 403, json: { detail: "wrong_code" } });
      status = "open";
      return route.fulfill({ json: path === "/enter" ? access() : { codes: ["aaaa-bbbb-cccc", "dddd-eeee-ffff"] } });
    }
    if (path === "/leave") { status = "code"; return route.fulfill({ status: 204 }); }
    if (path === "/orders") return route.fulfill(status === "open" ? { json: { totals: [{ status: "released", count: 1, cents: 1490 }, { status: "checking", count: 2, cents: 2980 }], orders: [order] } } : { status: 403, json: { detail: "admin_closed" } });
    return route.fulfill({ json: access() });
  });
  const decided: string[] = [];
  await page.route("**/api/v1/admin/orders/**", (route) => {
    const [, what] = new URL(route.request().url()).pathname.split("/admin/orders/order-7/");
    if (status !== "open") return route.fulfill({ status: 403, json: { detail: "admin_closed" } });
    if (what) {
      decided.push(what);
      order.status = { release: "released", refund: "refunded" }[what]!;
    }
    return route.fulfill({ json: order });
  });
  await page.goto(at);
  return { decided, order, expire: () => (status = "code") };
}

test("who runs the house ties a phone before seeing any sale", async ({ page }) => {
  const door = await house(page, "setup");
  await page.getByLabel("Sua senha").fill("wrong");
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page.getByRole("alert")).toContainText("Senha incorreta");
  await page.getByLabel("Sua senha").fill("right");
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page.getByRole("img", { name: "QR code para o aplicativo autenticador" })).toBeVisible();
  await expect(page.getByText("ABCD EFGH")).toBeVisible();
  await page.getByLabel("Código que apareceu no aplicativo").fill("000000");
  await page.getByRole("button", { name: "Ligar" }).click();
  await expect(page.getByRole("alert")).toContainText("Este código não confere");
  await page.getByLabel("Código que apareceu no aplicativo").fill("123456");
  await page.getByRole("button", { name: "Ligar" }).click();
  await expect(page.getByText("dddd-eeee-ffff")).toBeVisible();
  await page.getByRole("button", { name: "Já guardei" }).click();
  await expect(page.getByRole("heading", { name: "Vendas" })).toBeVisible();
  await expect(page.getByText("em 1 venda")).toBeVisible();
  await expect(page.getByText("buyer@example.com")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  // The time ran out: the sales leave the screen and the code is asked again.
  door.expire();
  await page.getByRole("button", { name: "Atualizar" }).click();
  await expect(page.getByText("buyer@example.com")).toHaveCount(0);
  await page.getByLabel("Código do aplicativo, ou um dos de reserva").fill("123456");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByText("buyer@example.com")).toBeVisible();
  await page.getByRole("button", { name: "Fechar", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Código do celular" })).toBeVisible();
});

test("an order is released and refunded inside the administration", async ({ page }) => {
  // The link of an old mail arrives here, and waits for the code of the phone.
  const door = await house(page, "code", "/app/administracao?pedido=order-7");
  door.order.status = "checking";
  await page.getByLabel("Código do aplicativo, ou um dos de reserva").fill("123456");
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.getByRole("button", { name: "Liberar o arquivo" }).click();
  await expect(page.getByRole("status")).toContainText("Arquivo liberado");
  await page.getByRole("button", { name: "Voltar às vendas" }).click();
  await expect(page).toHaveURL("/app/administracao");
  await page.getByRole("button", { name: "Abrir o pedido 7" }).click();
  await page.getByRole("button", { name: "Registrar devolução" }).click();
  // The time ran out with the order open: nothing is decided, and the code is asked again.
  door.expire();
  await page.getByRole("button", { name: "Já devolvi o Pix" }).click();
  await page.getByLabel("Código do aplicativo, ou um dos de reserva").fill("123456");
  await page.getByRole("button", { name: "Entrar" }).click();
  expect(door.decided).toEqual(["release"]);
  await page.getByRole("button", { name: "Registrar devolução" }).click();
  await page.getByRole("button", { name: "Já devolvi o Pix" }).click();
  await expect(page.getByRole("status")).toContainText("Valor devolvido");
  expect(door.decided).toEqual(["release", "refund"]);
});

test("no page asks for what the security policy forbids", async ({ page }) => {
  const refused: string[] = [];
  page.on("console", (line) => line.text().includes("Content Security Policy") && refused.push(line.text()));
  await session(page);
  await mock(page);
  for (const path of ["/", "/ritual", "/biblioteca", "/ceu", "/app/diario", "/app/leitura", "/app/conta", "/app/mapa"]) {
    const answer = await page.goto(path);
    expect(answer!.headers()["content-security-policy"]).toContain("script-src 'self' https://challenges.cloudflare.com;");
    await page.waitForTimeout(700);
    // The styles of the house arrived.
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--wine"))).toBeTruthy();
  }
  // And a script that somebody puts in the page does not run.
  await page.evaluate(() => {
    const s = document.createElement("script");
    s.textContent = "window.broken = true";
    document.body.append(s);
  });
  expect(await page.evaluate(() => "broken" in window)).toBe(false);
  expect(refused.length).toBe(1);
});

test("the sales leave the screen when the time ends, also without a connection", async ({ page }) => {
  await page.clock.install();
  await house(page, "open");
  await expect(page.getByText("buyer@example.com")).toBeVisible();
  await page.route("**/api/v1/**", (route) => route.abort());
  await page.clock.fastForward("01:00:01");
  await expect(page.getByLabel("Código do aplicativo, ou um dos de reserva")).toBeVisible();
  await expect(page.getByText("buyer@example.com")).toHaveCount(0);
});

test("the administration does not exist for any other account", async ({ page }) => {
  await house(page, "none");
  await expect(page).toHaveURL("/app/diario");
});
