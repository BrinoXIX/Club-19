import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  for (const width of [320, 1280]) {
    const p = await browser.newPage({ viewport: { width, height: 840 } });
    p.setDefaultTimeout(6500);
    await p.route("**/api", (r) => r.fulfill({ status: 503, json: {} }));
    await p.goto(process.env.TEST_ORIGIN || "http://localhost:3000");
    await p.waitForFunction(() => !!localStorage.club);
    await p.evaluate(() => {
      const s = JSON.parse(localStorage.club);
      s.people.push({ id: "other", name: "Alex", active: true });
      s.rooms.push({ id: "dm", name: "Alex", members: ["local", "other"] });
      for (const room of ["dm", "general"]) {
        for (const [i, body] of [
          "Are you around?",
          "Hey!",
          "Just got here",
          "x".repeat(90),
        ].entries()) {
          s.posts.push({
            id: room + i,
            owner: i === 0 || i === 3 ? "other" : "local",
            body,
            room,
            created: new Date(
              Date.now() - (i === 0 ? 86400000 : 0),
            ).toISOString(),
          });
        }
      }
      localStorage.club = JSON.stringify(s);
      localStorage.theme = innerWidth === 320 ? "dark" : "light";
    });
    await p.reload();
    await p.click('[aria-label="Dismiss update"]');
    for (const page of ["Messages", "Communities"]) {
      if (width < 800) await p.click('[aria-label="Toggle sidebar"]');
      await p.locator("aside").getByText(page, { exact: true }).click();
      const incoming = await p
        .locator(".incoming .chatBubble")
        .first()
        .boundingBox();
      const outgoing = await p
        .locator(".outgoing .chatBubble")
        .first()
        .boundingBox();
      assert(outgoing.x > incoming.x);
      assert.equal(await p.locator(".continued").count(), 1);
      assert.equal(await p.locator(".chatDate").count(), 2);
      assert(
        await p
          .locator(".messages")
          .evaluate((e) => e.scrollWidth <= e.clientWidth),
      );
    }
    console.log("Chat alignment passed", width);
    await p.close();
  }
} finally {
  await browser.close();
}
