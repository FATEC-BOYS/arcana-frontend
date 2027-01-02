import { defineConfig, devices } from "@playwright/test";
export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  use: {
    // Without a GPU each 3D frame takes seconds: the rules are tested on the flat diary, which has
    // the same controls, and diary-3d.spec.ts opens the real one.
    launchOptions: { args: ["--disable-3d-apis"] }, baseURL: "http://127.0.0.1:4200", trace: "retain-on-failure" },
  webServer: {
    command: "node scripts/serve-preview.mjs",
    url: "http://127.0.0.1:4200",
    reuseExistingServer: !process.env["CI"],
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    {
      name: "mobile",
      use: { ...devices["iPhone 13"], defaultBrowserType: "chromium" },
    },
  ],
});
