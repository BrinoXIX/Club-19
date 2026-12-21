import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const b = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
const origin = process.env.TEST_ORIGIN || "http://localhost:3000";
try {
  for (const width of [320, 390, 768]) {
    const p = await b.newPage({
      isMobile: true,
      hasTouch: true,
      viewport: { width, height: 740 },
    });
    p.setDefaultTimeout(3500);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.route("**/api", (r) => r.fulfill({ status: 503, json: {} }));
    await p.goto(origin);
    await p.waitForSelector(".mobileNav");
    const tap = async (name) =>
      p.locator("main,nav,.overlay").getByRole("button", { name, exact: true }).first().tap();
    async function check(label) {
      await p.waitForTimeout(90);
      const overflow = await p.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      );
      assert(overflow <= 0, label + " overflow " + overflow + " on " + width);
    }
    await check("home");
    await tap("Next photo");
    await tap("Toggle task");
    await tap("Notes");
    await tap("Add Notes");
    await p.fill("input[name=title]", "Touch note");
    await p.fill(".editor", "Mobile test");
    await p.locator(".editor").selectText();
    await tap("bold");
    assert(await p.locator(".editor b,.editor strong").count(), "bold");
    await tap("Save");
    await tap("Tasks");
    await tap("Add Tasks");
    await check("task modal");
    await p.fill("input[name=title]", "LongTitle".repeat(16));
    await tap("Save");
    await check("tasks");
    for (const page of [
      "Calendar",
      "Friends",
      "Admin",
      "Settings",
      "Communities",
    ]) {
      await tap("Toggle sidebar");
      await p
        .locator("aside")
        .getByRole("button", { name: page, exact: true })
        .tap();
      await check(page);
    }
    await p.fill("[name=body]", "Mobile message");
    await tap("Send message");
    await p.locator(".messages").getByText("Mobile message", { exact: true }).waitFor();
    await tap("Messages");
    await tap("Newsroom");
    await tap("News preferences");
    await check("news");
    await tap("Home");
    await p.setViewportSize({ width: 1024, height: 740 });
    await p.locator("aside:not([inert])").waitFor();
    await p.setViewportSize({ width, height: 740 });
    await p.waitForSelector(".mobileNav");
    assert.deepEqual(errors, []);
    await p.close();
    console.log("Mobile passed", width);
  }
} finally {
  await b.close();
}
