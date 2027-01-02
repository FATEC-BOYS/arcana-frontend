import { expect, test } from "@playwright/test";
import { firmament, phaseName } from "../../src/app/shared/sky/firmament";
import { instants } from "../../src/app/shared/sky/instant";
import { readFile } from "node:fs/promises";

const height = (up: number) => (Math.asin(up) * 180) / Math.PI;
const SAO_PAULO = { latitude: -23.55, longitude: -46.63, zone: "America/Sao_Paulo" };

test("finds the moment of a local hour, also when the clock changed", () => {
  const iso = (date: string, time: string, zone: string) => instants(date, time, zone).map((d) => d.toISOString());
  expect(iso("2019-07-13", "20:30", SAO_PAULO.zone)).toEqual(["2019-07-13T23:30:00.000Z"]);
  expect(iso("2018-11-04", "00:30", SAO_PAULO.zone)).toEqual([]);
  expect(iso("2018-02-17", "23:30", SAO_PAULO.zone)).toEqual(["2018-02-18T01:30:00.000Z", "2018-02-18T02:30:00.000Z"]);
  expect(iso("2020-01-01", "05:45", "Asia/Kathmandu")).toEqual(["2020-01-01T00:00:00.000Z"]);
});
test("puts the sky where astronomy says it was", () => {
  // The pole star stands as high as the latitude, always to the north.
  const north = firmament(new Date("2024-03-01T03:00:00Z"), 51.5, 0), polaris = north.spot(37.95, 89.26);
  expect(Math.abs(height(polaris.up) - 51.5)).toBeLessThan(1);
  expect(polaris.y).toBeLessThan(0);
  expect(firmament(new Date("2024-03-01T03:00:00Z"), SAO_PAULO.latitude, SAO_PAULO.longitude).spot(37.95, 89.26).up).toBeLessThan(0);
  // Total eclipse of 2 July 2019 near La Serena: the Moon over the Sun, 13 degrees over the north-west.
  const eclipse = firmament(new Date("2019-07-02T20:39:30Z"), -29.9, -71.25), sun = eclipse.planets.find((p) => p.key === "sun")!;
  expect(Math.hypot(sun.x - eclipse.moon.x, sun.y - eclipse.moon.y)).toBeLessThan(0.01);
  expect(Math.abs(height(sun.up) - 13)).toBeLessThan(1);
  expect(sun.y).toBeLessThan(0);
  expect(sun.x).toBeGreaterThan(0);
  expect(phaseName(eclipse.moon.phase)).toBe("Nova");
  // The way back from the disc to the stars.
  const sky = firmament(new Date("2019-07-13T23:30:00Z"), SAO_PAULO.latitude, SAO_PAULO.longitude), { x, y } = sky.spot(200, -40);
  expect(sky.seen(x, y)[0]).toBeCloseTo(200, 5);
  expect(sky.seen(x, y)[1]).toBeCloseTo(-40, 5);
});
test("a visitor makes the frame of a night without sending anything", async ({ page }) => {
  const sent: string[] = [];
  page.on("request", (r) => void (r.url().includes("/api/v1/") && !r.url().endsWith("/orders/offer") && sent.push(r.url())));
  await page.goto("/ceu");
  const frame = page.getByRole("button", { name: "Ver o quadro de perto" }), canvas = frame.locator("canvas");
  await expect(frame).toHaveClass(/ready/);
  const look = () => canvas.evaluate((c: HTMLCanvasElement) => c.toDataURL("image/jpeg", 0.3));
  const before = await look();
  sent.length = 0;
  await page.getByLabel("Data").fill("2018-11-04");
  await page.getByLabel("Hora", { exact: true }).fill("00:30");
  await page.getByRole("combobox", { name: "Cidade" }).fill("sao paulo");
  await page.getByRole("option", { name: "São Paulo, SP", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("essa hora não existiu");
  await page.getByLabel("Não sei a hora").check();
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect.poll(look).not.toBe(before);
  const night = await look();
  await page.getByRole("radio", { name: "Vinho" }).check();
  await expect.poll(look).not.toBe(night);
  for (const model of ["Linha", "Atlas"]) {
    const last = await look();
    await page.getByRole("radio", { name: model }).check();
    await expect.poll(look).not.toBe(last);
  }
  // Nothing may pass the edge, not even where it would be cut instead of scrolling.
  expect(await page.evaluate(() => Math.max(...[...document.querySelectorAll("main .frame, main .letter, main .letter *")].map((e) => e.getBoundingClientRect().right)) <= innerWidth)).toBe(true);
  await frame.click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("button", { name: "Fechar" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  // The picture for the phone is made here too.
  const [picture] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Guardar imagem" }).click()]);
  expect(picture.suggestedFilename()).toBe("arcana-ceu-2018-11-04.jpg");
  // Without an open sale nobody is invited to buy.
  await expect(page.getByRole("button", { name: "Quero o arquivo" })).toHaveCount(0);
  expect(sent).toEqual([]);
});
test("sells the file by Pix and hands it over only after the release", async ({ page }) => {
  const recipe = {
    model: "line", palette: "night", date: "2019-07-13", time: "20:30", second: false,
    place: { label: "São Paulo, SP", latitude: -23.5475, longitude: -46.63611, timezone: "America/Sao_Paulo" },
    title: "O céu do nosso sim", names: "",
  };
  let status = "waiting";
  const calls: { path: string; body: unknown }[] = [];
  const order = () => ({ id: "order", number: 7, price_cents: 1490, hours: 24, email: "a@example.com", recipe, status, pix: status === "waiting" ? { code: "00020126PIX", receiver: "Estúdio" } : null });
  await page.route("**/api/v1/orders**", (route) => route.fulfill({ status: 201, json: { ...order(), key: "buyer" } }));
  await page.route("**/api/v1/orders/*", (route) => {
    const path = new URL(route.request().url()).pathname.split("/").at(-1)!;
    calls.push({ path, body: route.request().postDataJSON() });
    if (path === "offer") return route.fulfill({ json: { available: true, price_cents: 1490, hours: 24 } });
    if (path === "paid") status = "checking";
    if (path === "release") status = "released";
    return route.fulfill({ json: path === "review" || path === "release" ? { number: 7, price_cents: 1490, email: "a@example.com", title: recipe.title, status, pix_id: "ARCANA7", created_at: 1799020800 } : order() });
  });
  await page.goto("/ceu");
  await expect(page.getByRole("button", { name: "Quero o arquivo" })).toBeDisabled();
  await page.getByRole("radio", { name: "Linha" }).check();
  await page.getByRole("radio", { name: "Casamento" }).check();
  await page.getByLabel("Data").fill(recipe.date);
  await page.getByLabel("Hora", { exact: true }).fill(recipe.time);
  await page.getByRole("combobox", { name: "Cidade" }).fill("sao paulo");
  await page.getByRole("option", { name: "São Paulo, SP", exact: true }).click();
  await page.getByRole("button", { name: "Quero o arquivo" }).click();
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
  await expect(page.getByRole("button", { name: "Baixar o arquivo" })).toHaveCount(0);

  await page.goto("/ceu/liberar#order.seller");
  await page.getByRole("button", { name: "Liberar o arquivo" }).click();
  await expect(page.getByRole("status")).toContainText("Arquivo liberado");
  expect(calls.at(-1)).toEqual({ path: "release", body: { id: "order", key: "seller" } });

  await page.goto("/ceu/pedido#order.buyer");
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Baixar o arquivo" }).click()]);
  const bytes = await readFile(await file.path()), size = bytes.indexOf(Buffer.from([0xff, 0xc0]));
  expect([bytes.readUInt16BE(size + 7), bytes.readUInt16BE(size + 5), bytes.readUInt16BE(14)]).toEqual([3543, 4724, 300]);
});
