import { defineConfig } from "@playwright/test"
import os from "node:os"
import path from "node:path"

const BASE_URL = process.env.E2E_BASE_URL ?? "http://localhost:3200"
// Keep all artifacts OUTSIDE the Next.js project — otherwise the dev server
// watches screenshot/video writes and reloads the page mid-test.
const ARTIFACTS = path.join(os.tmpdir(), "chatio-e2e")

export default defineConfig({
  testDir: "./tests/e2e",
  outputDir: path.join(ARTIFACTS, "artifacts"),
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [
    ["list"],
    ["html", { outputFolder: path.join(ARTIFACTS, "html"), open: "never" }],
    ["json", { outputFile: path.join(ARTIFACTS, "results.json") }],
  ],
  use: {
    baseURL: BASE_URL,
    browserName: "chromium",
    headless: false,
    launchOptions: { args: ["--disable-gpu"] },
    viewport: { width: 1280, height: 800 },
    screenshot: "only-on-failure",
    video: "off",
    trace: "off",
    actionTimeout: 12_000,
    navigationTimeout: 30_000,
  },
})
