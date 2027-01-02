import { expect, Page, test } from "@playwright/test";
import { instants } from "../../src/app/shared/sky/instant";
import { readFile } from "node:fs/promises";

/** Stands for the press of the server: keeps what was asked and answers with any picture. */
async function press(page: Page) {
  const asked: Record<string, unknown>[] = [], body = await readFile("public/images/book/paper.webp");
  await page.route("**/api/v1/sky/preview", (route) => {
    asked.push(route.request().postDataJSON());
    return route.fulfill({ contentType: "image/webp", body });
  });
  return asked;
}
const step = (page: Page, name: string) => page.getByRole("list", { name: "Etapas do quadro" }).getByRole("button", { name }).click();
const SAO_PAULO = { latitude: -23.55, longitude: -46.63, zone: "America/Sao_Paulo" };

test("finds the moment of a local hour, also when the clock changed", () => {
  const iso = (date: string, time: string, zone: string) => instants(date, time, zone).map((d) => d.toISOString());
  expect(iso("2019-07-13", "20:30", SAO_PAULO.zone)).toEqual(["2019-07-13T23:30:00.000Z"]);
  expect(iso("2018-11-04", "00:30", SAO_PAULO.zone)).toEqual([]);
  expect(iso("2018-02-17", "23:30", SAO_PAULO.zone)).toEqual(["2018-02-18T01:30:00.000Z", "2018-02-18T02:30:00.000Z"]);
  expect(iso("2020-01-01", "05:45", "Asia/Kathmandu")).toEqual(["2020-01-01T00:00:00.000Z"]);
});
test("the sky of a visitor is only ever the preview of the server", async ({ page }) => {
  const asked = await press(page), files: string[] = [];
  page.on("request", (r) => void files.push(r.url()));
  await page.goto("/ceu");
  const frame = page.getByRole("button", { name: "Ver o quadro de perto" }), picture = frame.locator("img");
  await expect(picture).toBeVisible();
  // The sky of now hangs here before any choice, without the name of anyone.
  expect(asked).toHaveLength(1);
  expect(asked[0]).toMatchObject({ model: "watch", palette: "wine", names: "", title: "O céu de agora" });
  const first = await picture.getAttribute("src");
  // The next step opens when this one is filled in.
  const on = page.getByRole("button", { name: "Continuar" }), date = page.getByLabel("Data"), now = page.locator("[aria-current='step']");
  await on.click();
  await expect(date).toBeFocused();
  await expect(page.getByRole("alert")).toHaveText("Escolha a data.");
  await expect(now).toHaveText("O dia");
  await date.fill("2018-11-04");
  await page.getByLabel("Hora", { exact: true }).fill("00:30");
  await expect(page.getByRole("alert")).toHaveCount(0);
  await on.click();
  await expect(now).toHaveText("O lugar");
  await expect(date).toBeHidden();
  await page.getByRole("combobox", { name: "Cidade" }).fill("sao paulo");
  await page.getByRole("option", { name: "São Paulo, SP", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("essa hora não existiu");
  await page.getByRole("button", { name: "Voltar", exact: true }).click();
  await page.getByLabel("Não sei a hora").check();
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect.poll(() => asked.at(-1)).toMatchObject({ date: "2018-11-04", time: null, title: "O céu do seu primeiro dia" });
  await expect(picture).not.toHaveAttribute("src", first!);
  await step(page, "O quadro");
  await page.getByRole("radio", { name: "Rubi" }).check();
  await expect.poll(() => asked.at(-1)!["palette"]).toBe("ruby");
  for (const [name, model] of [["Linha", "line"], ["Atlas", "atlas"]]) {
    await page.getByRole("radio", { name }).check();
    await expect.poll(() => asked.at(-1)!["model"]).toBe(model);
  }
  // Typing asks for one drawing at the end, not for one at each letter.
  const before = asked.length;
  await step(page, "Dedicatória");
  await page.getByLabel("Nomes").click();
  await page.getByLabel("Nomes").pressSequentially("Marina", { delay: 30 });
  await expect.poll(() => asked.at(-1)!["names"]).toBe("Marina");
  expect(asked.length).toBe(before + 1);
  // Nothing may pass the edge, not even where it would be cut instead of scrolling.
  expect(await page.evaluate(() => Math.max(...[...document.querySelectorAll("main .frame, main .letter, main .letter *")].map((e) => e.getBoundingClientRect().right)) <= innerWidth)).toBe(true);
  await frame.click();
  // From close it is the same file, not a better one.
  await expect(page.getByRole("dialog").getByRole("img")).toHaveAttribute("src", (await picture.getAttribute("src"))!);
  await page.getByRole("button", { name: "Fechar" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  // The page has nothing to draw a clean frame with.
  await expect(page.locator("main canvas")).toHaveCount(0);
  expect(files.filter((url) => /sky\.json|milky-way/.test(url))).toEqual([]);
  // Without an open sale nobody is invited to buy.
  await expect(page.getByRole("button", { name: /^Quero imprimir/ })).toHaveCount(0);
});
test("says when the server cannot draw and tries again", async ({ page }) => {
  let open = false;
  await page.route("**/api/v1/sky/preview", async (route) => route.fulfill(open ? { contentType: "image/webp", body: await readFile("public/images/book/paper.webp") } : { status: 503, json: { detail: "press_unavailable" } }));
  await page.goto("/ceu");
  await expect(page.getByRole("alert")).toContainText("Muita gente olhando para o céu agora");
  open = true;
  await page.getByRole("button", { name: "Tentar de novo" }).click();
  await expect(page.getByRole("button", { name: "Ver o quadro de perto" }).locator("img")).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
});
test("says when the cities cannot be loaded and tries again", async ({ page }) => {
  await press(page);
  let open = false;
  await page.route("**/data/places.json", (route) => (open ? route.continue() : route.abort()));
  await page.goto("/ceu");
  await expect(page.getByRole("alert")).toContainText("Tente novamente");
  open = true;
  await page.getByRole("button", { name: "Tentar de novo" }).click();
  await expect(page.getByRole("button", { name: "Ver o quadro de perto" }).locator("img")).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
});
test("sells the file by Pix and hands it over only after the release", async ({ page }) => {
  const recipe = {
    model: "line", palette: "wine", date: "2019-07-13", time: "20:30", second: false,
    place: { label: "São Paulo, SP", latitude: -23.5475, longitude: -46.63611, timezone: "America/Sao_Paulo" },
    title: "O céu do nosso sim", names: "",
  };
  let status = "waiting";
  const calls: { path: string; body: unknown }[] = [];
  const order = () => ({ id: "order", number: 7, price_cents: 1490, hours: 24, email: "a@example.com", recipe, status, pix: status === "waiting" ? { code: "00020126PIX", receiver: "Estúdio" } : null, link_expires: status === "released" ? 1801569600 : null });
  await page.route("**/api/v1/orders**", (route) => route.fulfill({ status: 201, json: { ...order(), key: "buyer" } }));
  await press(page);
  const clean = Buffer.from("the clean file");
  await page.route("**/api/v1/orders/*", (route) => {
    const path = new URL(route.request().url()).pathname.split("/").at(-1)!;
    calls.push({ path, body: route.request().postDataJSON() });
    if (path === "offer") return route.fulfill({ json: { available: true, price_cents: 1490, hours: 24 } });
    if (path === "file") return route.fulfill({ contentType: "application/pdf", body: clean });
    if (path === "paid") status = "checking";
    if (path === "release") status = "released";
    if (path === "approve") status = "waiting";
    if (path === "refund") status = "refunded";
    return route.fulfill({ json: ["review", "release", "approve", "refund"].includes(path) ? { number: 7, price_cents: 1490, email: "a@example.com", title: recipe.title, status, pix_id: "ARCANA7", created_at: 1799020800 } : order() });
  });
  await page.goto("/ceu");
  await step(page, "O quadro");
  await expect(page.getByText(/R\$\s14,90/)).toBeVisible();
  // While something is missing, the invitation leads to it.
  const want = page.getByRole("button", { name: /^Quero imprimir/ });
  await want.click();
  await expect(page.getByLabel("Data")).toBeFocused();
  await page.getByRole("radio", { name: "Casamento" }).check();
  await page.getByLabel("Data").fill(recipe.date);
  await page.getByLabel("Hora", { exact: true }).fill(recipe.time);
  await step(page, "O lugar");
  await page.getByRole("combobox", { name: "Cidade" }).fill("sao paulo");
  await page.getByRole("option", { name: "São Paulo, SP", exact: true }).click();
  await step(page, "O quadro");
  await page.getByRole("radio", { name: "Linha" }).check();
  await want.click();
  // Before the payment, everything that goes to the paper is read once more, and can still change.
  const check = page.getByRole("dialog", { name: "Está tudo certo?" });
  for (const text of [recipe.title, "Sem nomes", "13 de julho de 2019", recipe.time, recipe.place.label, "Linha, Vinho"]) await expect(check.getByText(text, { exact: true })).toBeVisible();
  await check.getByRole("button", { name: "Quero mudar algo" }).click();
  await expect(check).toBeHidden();
  // While the new art does not arrive, the old one cannot be confirmed.
  await page.route("**/api/v1/sky/preview", (route) => route.fulfill({ status: 503, json: { detail: "press_unavailable" } }));
  await step(page, "Dedicatória");
  // An older art may fail before this one is asked, and its warning goes away by itself.
  const failed = page.waitForResponse((r) => r.url().endsWith("/sky/preview") && r.status() === 503 && r.request().postDataJSON().names === "Marina");
  await page.getByLabel("Nomes").fill("Marina");
  await step(page, "O quadro");
  await want.click();
  await check.getByLabel("E-mail que vai receber o arquivo").fill("a@example.com");
  await expect(check.getByRole("button", { name: "Desenhando…" })).toBeDisabled();
  await failed;
  await expect(check.getByRole("alert")).toBeVisible();
  await page.unroute("**/api/v1/sky/preview");
  await press(page);
  await check.getByRole("button", { name: "Tentar de novo" }).click();
  await expect(check.getByRole("button", { name: "Ir para o Pix" })).toBeEnabled();
  await check.getByRole("button", { name: "Quero mudar algo" }).click();
  await expect(check).toBeHidden();
  await step(page, "Dedicatória");
  await page.getByLabel("Nomes").fill("");
  await step(page, "O quadro");
  await want.click();
  await page.getByLabel("E-mail que vai receber o arquivo").fill("a@example.com");
  const [created] = await Promise.all([page.waitForRequest((r) => r.method() === "POST" && r.url().endsWith("/orders")), page.getByRole("button", { name: "Ir para o Pix" }).click()]);
  const sent = created.postDataJSON();
  expect(sent).toMatchObject({ email: "a@example.com", recipe: { ...recipe, place: { label: recipe.place.label, timezone: recipe.place.timezone } } });
  // The server refuses any field that it does not know.
  expect(Object.keys(sent.recipe).sort()).toEqual(Object.keys(recipe).sort());
  expect(Object.keys(sent.recipe.place).sort()).toEqual(Object.keys(recipe.place).sort());
  await expect(page).toHaveURL("/ceu/pedido#order.buyer");
  await expect(page.getByRole("heading", { name: "Pague com Pix" })).toBeVisible();
  await expect(page.getByRole("img", { name: "QR code do Pix" })).toBeVisible();
  await expect(page.getByLabel("Pix copia e cola")).toHaveValue("00020126PIX");
  await expect(page.getByText(/R\$\s14,90/)).toBeVisible();
  await page.getByRole("button", { name: "Já paguei" }).click();
  await expect(page.getByRole("heading", { name: "Pix em análise" })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Baixar/ })).toHaveCount(0);

  await page.goto("/ceu/liberar#order.seller");
  await page.getByRole("button", { name: "Liberar o arquivo" }).click();
  await expect(page.getByRole("status")).toContainText("Arquivo liberado");
  expect(calls.at(-1)).toEqual({ path: "release", body: { id: "order", key: "seller" } });

  await page.goto("/ceu/pedido#order.buyer");
  await expect(page.getByText(/Este link vale até 2 de fevereiro de 2027/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Criar conta" })).toHaveAttribute("href", "/cadastro?returnUrl=%2Fapp%2Fcompras");
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Baixar A3 em PDF" }).click()]);
  expect(await readFile(await file.path())).toEqual(clean);
  expect(file.suggestedFilename()).toBe("arcana-quadro-2019-07-13-a3.pdf");
  expect(calls.at(-1)).toEqual({ path: "file", body: { id: "order", key: "buyer", file: "a3-pdf" } });

  // The seller sends the money back: the file is gone for the buyer.
  await page.goto("/ceu/liberar#order.seller");
  await page.getByRole("button", { name: "Registrar devolução" }).click();
  await page.getByRole("button", { name: "Já devolvi o Pix" }).click();
  await expect(page.getByRole("status")).toContainText("Valor devolvido");
  expect(calls.at(-1)).toEqual({ path: "refund", body: { id: "order", key: "seller" } });
  await page.goto("/ceu/pedido#order.buyer");
  await expect(page.getByRole("heading", { name: "Valor devolvido" })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Baixar/ })).toHaveCount(0);

  // The next order of that person shows no Pix until the seller accepts it.
  status = "held";
  await page.reload();
  await expect(page.getByRole("heading", { name: "Pedido em análise" })).toBeVisible();
  await expect(page.getByLabel("Pix copia e cola")).toHaveCount(0);
  await page.goto("/ceu/liberar#order.seller");
  await page.getByRole("button", { name: "Aprovar o pedido" }).click();
  await expect(page.getByRole("button", { name: "Liberar o arquivo" })).toBeVisible();
});

const sky = {
  model: "watch", palette: "wine", date: "2019-07-13", time: "20:30", second: false, title: "O céu do nosso sim", names: "",
  place: { label: "Santo André, SP", latitude: -23.66, longitude: -46.53, timezone: SAO_PAULO.zone },
};
test("a link that expired asks for another, which goes by mail", async ({ page }) => {
  await press(page);
  const calls: unknown[] = [];
  let late = false;
  await page.route("**/api/v1/orders/*", (route) => {
    const path = new URL(route.request().url()).pathname.split("/").at(-1)!;
    calls.push([path, route.request().postDataJSON()]);
    if (path === "renew") return route.fulfill({ status: 202, json: { detail: "Sent" } });
    if (late) return route.fulfill({ status: 410, json: { detail: "order_link_expired" } });
    return route.fulfill({ json: { id: "order", number: 7, price_cents: 1490, hours: 24, email: "a@example.com", recipe: sky, status: "released", pix: null, link_expires: 1801612800 } });
  });
  await page.goto("/ceu/pedido#order.buyer");
  await expect(page.getByRole("button", { name: "Baixar A4 em PDF" })).toBeVisible();
  // The time ends with the page open.
  late = true;
  await page.getByRole("button", { name: "Baixar A4 em PDF" }).click();
  await expect(page.getByRole("heading", { name: "Este link venceu" })).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Enviar link novo" }).click();
  await expect(page.getByRole("status")).toContainText("Mandamos um link novo para o e-mail do pedido");
  expect(calls.at(-1)).toEqual(["renew", { id: "order", key: "buyer" }]);
});
test("the account keeps what was bought, once the e-mail is confirmed", async ({ page }) => {
  await press(page);
  let confirmed = false, opened = "first";
  const clean = Buffer.from("the clean file"), calls: unknown[] = [];
  await page.addInitScript(() => sessionStorage.getItem("arcana.session") || sessionStorage.setItem("arcana.session", JSON.stringify({ access_token: "first", refresh_token: "r" })));
  await page.route("**/api/v1/**", (route) => {
    const req = route.request(), path = new URL(req.url()).pathname.replace("/api/v1", "");
    if (path === "/sky/preview") return route.fallback();
    if (path === "/auth/refresh") return route.fulfill({ json: { access_token: (opened = "second"), refresh_token: "r" } });
    // Everything here belongs to the account.
    if (req.headers()["authorization"] !== "Bearer " + opened) return route.fulfill({ status: 401, json: { detail: "x" } });
    if (req.method() === "POST") calls.push([path, req.postDataJSON()]);
    if (path === "/me") return route.fulfill({ json: { id: "u", email: "a@example.com", name: "Ale" } });
    if (path === "/auth/email-link") return route.fulfill({ status: 202, json: { detail: "Sent" } });
    if (path === "/auth/confirm-email") {
      if (req.postDataJSON().token !== "good") return route.fulfill({ status: 400, json: { detail: "x" } });
      confirmed = true;
      return route.fulfill({ status: 204 });
    }
    const order = { id: "order", number: 7, status: "released", recipe: sky };
    if (path === "/orders/mine") return route.fulfill({ json: { email_confirmed: confirmed, orders: confirmed ? [order] : [] } });
    if (path === "/orders/mine/order") return route.fulfill({ json: { ...order, price_cents: 1490, hours: 24, email: "a@example.com", pix: null, link_expires: 1 } });
    if (path === "/orders/mine/order/file") return route.fulfill({ contentType: "application/pdf", body: clean });
    return route.fulfill({ status: 404, json: { detail: "x" } });
  });
  await page.goto("/app/compras");
  await expect(page.getByRole("heading", { name: "Confirme seu e-mail" })).toBeVisible();
  await page.getByRole("button", { name: "Enviar o link" }).click();
  await expect(page.getByRole("status")).toContainText("a@example.com");
  await page.goto("/app/compras?old#token=late");
  await expect(page.getByRole("alert")).toContainText("venceu ou já foi usado");
  await page.goto("/app/compras?new#token=good");
  const bought = page.getByRole("link", { name: /O céu do nosso sim.*13 de julho de 2019.*Pronto para baixar/ });
  await expect(bought).toBeVisible();
  await expect(bought.getByRole("img")).toBeVisible();
  // The address does not keep the token.
  expect(await page.evaluate(() => location.href)).not.toContain("token");
  await bought.click();
  await expect(page.getByText("fica guardado na sua conta")).toBeVisible();
  // The session may end while the page is open: it is renewed also for a file.
  opened = "none";
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Baixar A4 em PDF" }).click()]);
  expect(await readFile(await file.path())).toEqual(clean);
  expect(calls.at(-1)).toEqual(["/orders/mine/order/file", { file: "a4-pdf" }]);
  await page.getByRole("link", { name: "Voltar às compras" }).click();
  await expect(page.getByRole("heading", { name: "Minhas compras" })).toBeVisible();
});

/** A chart kept in the account. The coordinates are the ones that the list gives to the city. */
async function keptChart(page: Page, place: object) {
  const birth_input = { birth_date: "1994-06-12", birth_time: "14:30:00", fold: 0, ...place };
  const data = { birth_time_known: true, limitations: [], ascendant: { sign: "Lib", position: 3 }, planets: { sun: { sign: "Gem", position: 21.5 } }, aspects: [] };
  const sent: { recipe: object; email: string }[] = [];
  await page.addInitScript(() => sessionStorage.setItem("arcana.session", JSON.stringify({ access_token: "a", refresh_token: "r" })));
  await page.route("**/api/v1/**", (route) => {
    const req = route.request(), path = new URL(req.url()).pathname.replace("/api/v1", "");
    if (path === "/astrology/charts") return route.fulfill({ json: [{ id: "c", created_at: 1, birth_input }] });
    if (path === "/astrology/charts/c") return route.fulfill({ json: { id: "c", created_at: 1, data, birth_input } });
    if (path === "/orders/offer") return route.fulfill({ json: { available: true, price_cents: 1490, hours: 24 } });
    if (path === "/orders") {
      sent.push(req.postDataJSON());
      return route.fulfill({ status: 201, json: { id: "order", key: "buyer" } });
    }
    return route.fulfill({ status: 404, json: { detail: "x" } });
  });
  return { asked: await press(page), sent };
}

test("a birth chart goes from the account to the wall by the same order", async ({ page }) => {
  const birth = { latitude: -23.547, longitude: -46.636, timezone: "America/Sao_Paulo" };
  const { asked, sent } = await keptChart(page, birth);
  await page.goto("/app/mapa");
  await page.getByRole("button", { name: /12\/06\/1994/ }).click();
  await page.getByRole("link", { name: /Este céu na sua parede.*14,90/ }).click();
  await expect(page.getByRole("button", { name: "Ver o quadro de perto" }).locator("img")).toBeVisible();
  const recipe = { model: "natal", palette: "wine", date: "1994-06-12", time: "14:30", second: false, place: { label: "São Paulo, SP", ...birth }, title: "O céu em que você chegou", names: "" };
  expect(asked).toEqual([recipe]);
  // The birth was already told: nothing about it is asked again.
  await expect(page.getByLabel(/Cidade|Data|Hora/)).toHaveCount(0);
  await page.getByLabel("Nome", { exact: true }).fill("Marina");
  await page.getByRole("radio", { name: "Carta" }).check();
  await expect.poll(() => asked.at(-1)).toEqual({ ...recipe, names: "Marina", palette: "letter" });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole("button", { name: "Quero imprimir" }).click();
  await expect(page.getByText("Mapa natal, Carta")).toBeVisible();
  await page.getByLabel("E-mail que vai receber o arquivo").fill("a@example.com");
  await page.getByRole("button", { name: "Ir para o Pix" }).click();
  await expect(page).toHaveURL("/ceu/pedido#order.buyer");
  expect(sent).toEqual([{ email: "a@example.com", recipe: { ...recipe, names: "Marina", palette: "letter" } }]);
  // The way back opens the same chart.
  await page.goto("/app/mapa/c/quadro");
  await page.getByRole("link", { name: "Voltar ao mapa" }).click();
  await expect(page.getByText("As posições do seu nascimento.")).toBeVisible();
});

test("asks which city to write when the chart stands on none of the list, and keeps its sky", async ({ page }) => {
  const birth = { latitude: -23.1, longitude: -46.1, timezone: "America/Sao_Paulo" };
  const { asked } = await keptChart(page, birth);
  await page.goto("/app/mapa/c/quadro");
  await page.getByRole("button", { name: "Quero imprimir" }).click();
  await expect(page.getByRole("alert")).toHaveText("Escolha a cidade na lista.");
  expect(asked).toEqual([]);
  await page.getByRole("combobox", { name: "Cidade escrita no quadro" }).fill("santos");
  await page.getByRole("option", { name: "Santos, SP", exact: true }).click();
  await expect.poll(() => asked.at(-1)).toMatchObject({ place: { label: "Santos, SP", ...birth } });
  await page.goto("/app/mapa/gone/quadro");
  await expect(page.getByRole("heading", { name: "Mapa não encontrado" })).toBeVisible();
});

test("the link of the seller leads to the administration once it has a phone", async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem("arcana.session", JSON.stringify({ access_token: "a", refresh_token: "b", expires_in: 900 })));
  await page.route("**/api/v1/**", (route) => route.fulfill({ json: {} }));
  await page.route("**/api/v1/admin/access", (route) => route.fulfill({ json: { status: "code", until: null, recovery_left: 0 } }));
  await page.route("**/api/v1/orders/review", (route) => route.fulfill({ status: 403, json: { detail: "admin_only" } }));
  await page.goto("/ceu/liberar#order.seller");
  await expect(page).toHaveURL("/app/administracao?pedido=order");
  await expect(page.getByLabel("Código do aplicativo, ou um dos de reserva")).toBeVisible();
});
