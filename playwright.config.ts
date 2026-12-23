import { defineConfig } from "@playwright/test";

// Each test gets a fresh browser context, so it also starts with an empty IndexedDB.
export default defineConfig({
  testDir: "./tests",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  reporter: "list",
  use: {
    baseURL: "http://localhost:3000",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", use: { viewport: { width: 1440, height: 900 } } },
    {
      name: "phone",
      use: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true },
    },
  ],
  webServer: {
    command: "npm run dev",
    url: "http://localhost:3000/harborline-demo/jobs/addendums",
    reuseExistingServer: !process.env.CI,
  },
});
