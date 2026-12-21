import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    reducedMotion: "reduce",
  });
  p.setDefaultTimeout(7000);
  await p.route("**/api", (r) => r.fulfill({ status: 503, json: {} }));
  await p.goto(process.env.TEST_ORIGIN || "http://localhost:3000");
  const tap = (title) =>
    p.getByRole("button", { name: title, exact: true }).first().tap();
  await tap("Dismiss update");
  await tap("Appearance");
  const modes = new Set();
  for (const mode of ["Dark", "Light"]) {
    await tap(mode);
    for (const tone of [
      "Aurora",
      "Rose",
      "Ocean",
      "Graphite",
      "Ember",
      "Iris",
    ]) {
      await tap(tone);
      modes.add(
        await p
          .locator(".shell")
          .evaluate((el) => getComputedStyle(el).getPropertyValue("--accent")),
      );
    }
  }
  assert.equal(modes.size, 12);
  await tap("Close dialog");
  await p.reload();
  await p.waitForSelector(".hero");
  await p.waitForFunction(
    () =>
      document.querySelector(".shell")?.style.getPropertyValue("--accent") ===
      "#6542bf",
  );
  await tap("New task");
  await p.fill("[name=title]", "Review design");
  await tap("Save");
  await tap("Tasks");
  await p.locator(".filters button").filter({ hasText: "Pending" }).click();
  await p.getByText("Review design", { exact: true }).waitFor();
  await p.locator(".filters button").filter({ hasText: "Completed" }).click();
  assert.equal(await p.getByText("Review design", { exact: true }).count(), 0);
  console.log(
    "Twelve theme combinations, persistence, quick creation and filters passed",
  );
} finally {
  await browser.close();
}
