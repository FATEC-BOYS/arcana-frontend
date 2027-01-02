import { expect, test } from "@playwright/test";
import { firmament, phaseName } from "../../src/app/shared/sky/firmament";
import { instants } from "../../src/app/shared/sky/instant";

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
  page.on("request", (r) => void (r.url().includes("/api/v1/") && sent.push(r.url())));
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
  expect(sent).toEqual([]);
});
