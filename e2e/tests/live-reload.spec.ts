import { readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";

const HERE = dirname(fileURLToPath(import.meta.url));
const GUIDE_PATH = resolve(HERE, "..", "fixtures", "docs", "guide.md");

test("page reloads when the underlying markdown file changes", async ({ page }) => {
  const original = await readFile(GUIDE_PATH, "utf8");

  try {
    await page.goto("/docs/guide.md");
    const body = page.locator(".markdown-body");
    await expect(body).toContainText("reload-sentinel-original");

    const updated = original.replace("reload-sentinel-original", "reload-sentinel-updated");
    const reloaded = page.waitForEvent("load", { timeout: 5_000 });
    await writeFile(GUIDE_PATH, updated, "utf8");
    await reloaded;

    await expect(body).toContainText("reload-sentinel-updated");
  } finally {
    await writeFile(GUIDE_PATH, original, "utf8");
  }
});

const CHANGELOG_PATH = resolve(HERE, "..", "fixtures", "docs", "changelog.md");
const REPORT_CSS_PATH = resolve(HERE, "..", "fixtures", "reports", "report.css");

test("page does not reload when an unrelated file changes", async ({ page }) => {
  const original = await readFile(CHANGELOG_PATH, "utf8");

  try {
    await page.goto("/docs/guide.md");
    await expect(page.locator(".markdown-body")).toContainText("reload-sentinel-original");
    await page.evaluate(() => {
      (globalThis as unknown as { __sentinel: boolean }).__sentinel = true;
    });

    await writeFile(CHANGELOG_PATH, `${original}\nunrelated edit\n`, "utf8");
    await page.waitForTimeout(1_000);

    const survived = await page.evaluate(
      () => (globalThis as unknown as { __sentinel?: boolean }).__sentinel === true,
    );
    expect(survived).toBe(true);
  } finally {
    await writeFile(CHANGELOG_PATH, original, "utf8");
  }
});

test("HTML report reloads when one of its subresources changes", async ({ page }) => {
  const original = await readFile(REPORT_CSS_PATH, "utf8");

  try {
    await page.goto("/reports/index.html");
    await expect(page.locator("h1")).toBeVisible();

    const reloaded = page.waitForEvent("load", { timeout: 5_000 });
    await writeFile(REPORT_CSS_PATH, `${original}\n/* edited */\n`, "utf8");
    await reloaded;
  } finally {
    await writeFile(REPORT_CSS_PATH, original, "utf8");
  }
});
