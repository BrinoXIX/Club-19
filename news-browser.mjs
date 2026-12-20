import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  const p = await browser.newPage();
  p.setDefaultTimeout(5500);
  await p.clock.install();
  let count = 0,
    offline = false;
  await p.route("**/api", (route) => {
    count++;
    if (offline) return route.fulfill({ status: 503, json: {} });
    const stories = ["World", "Sports", "AI", "Gaming", "Technology"].map(
      (category, i) => ({
        category,
        title: category + " test " + count,
        source: "Publisher",
        link: "https://example.com/" + i,
        published: Date.now(),
        breaking: i === 0,
        coverage: 5 - i,
      }),
    );
    return route.fulfill({ json: { stories, available: 5, total: 6 } });
  });
  const click = (t) =>
    p.getByRole("button", { name: t, exact: true }).first().click();
  await p.goto(process.env.TEST_ORIGIN || "http://localhost:3000");
  await click("Newsroom");
  await p.locator(".urgent").waitFor();
  assert.equal(await p.locator(".trendLinks a").count(), 3);
  const prev = count;
  await p.clock.fastForward(300001);
  await p
    .getByText("AI test " + (prev + 1), { exact: true })
    .first()
    .waitFor();
  await click("News preferences");
  for (const topic of ["World", "Sports", "Gaming", "Technology"])
    await p.getByLabel(topic, { exact: true }).uncheck();
  await click("Save preferences");
  await p.locator(".articles article:only-child").waitFor();
  await click("Bookmark");
  await click("Saved");
  assert.match(await p.innerText("article h3"), /AI test/);
  await p.reload();
  await click("Newsroom");
  await p.locator(".articles article:only-child").waitFor();
  await click("All");
  await p.locator("article:nth-child(5)").waitFor();
  offline = true;
  await click("Refresh news");
  await p.getByText(/Refresh failed/).waitFor();
  assert.equal(await p.locator("article").count(), 5);
  await click("Toggle sidebar");
  await p.setViewportSize({ width: 375, height: 810 });
  await p.waitForTimeout(400);
  assert(await p.evaluate(() => document.documentElement.scrollWidth <= 375));
  console.log(
    "Refresh, breaking, trending, preferences, bookmarks, fallback and mobile checks passed",
  );
} finally {
  await browser.close();
}
