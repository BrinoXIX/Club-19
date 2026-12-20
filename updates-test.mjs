import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  for (const width of [320, 1280]) {
    const p = await browser.newPage({ viewport: { width, height: 760 } });
    p.setDefaultTimeout(5000);
    await p.route("**/api", (r) => r.fulfill({ status: 503, json: {} }));
    await p.goto(process.env.TEST_ORIGIN || "http://localhost:3000");
    await p.click('[aria-label="Dismiss update"]');
    await p.reload({ waitUntil: "networkidle" });
    await p.waitForSelector("header button i");
    assert.equal(await p.locator(".releaseToast").count(), 0);
    await p.click('[aria-label="Notifications"]');
    await p
      .locator(".overlay")
      .getByText("Updates Center", { exact: true })
      .click();
    await p.waitForSelector(".releaseList");
    await p.waitForSelector(".releaseDot", { state: "detached" });
    await p.reload({ waitUntil: "networkidle" });
    await p.waitForSelector(".hero");
    await p.route("**/updates.json", (r) =>
      r.fulfill({
        json: [
          {
            id: 9999,
            date: "2026-12-21",
            title: "Next release",
            body: "Details",
            kind: "New",
          },
        ],
      }),
    );
    await p.evaluate(() =>
      document.dispatchEvent(new Event("visibilitychange")),
    );
    await p.locator(".releaseToast").getByText("Next release").click();
    await p.waitForSelector(".releaseList h2");
    assert.equal(
      await p.locator(".releaseList h2").innerText(),
      "Next release",
    );
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    console.log("Updates passed", width);
    await p.close();
  }
} finally {
  await browser.close();
}
