import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { parseFeed } from "./app/news.ts";
const sample = (images) =>
  parseFeed(
    "<rss><channel><item><title>Sample</title><link>https://example.org</link><pubDate>" +
      new Date().toUTCString() +
      "</pubDate>" +
      images +
      "</item></channel></rss>",
    "World",
    ["Test", "", "example.org"],
  )[0];
assert.equal(
  sample(
    '<media:content width="140" url="https://example.org/low"/><media:content width="700" url="https://example.org/high"/>',
  ).image,
  "https://example.org/high",
);
assert.equal(
  sample(
    '<media:thumbnail width="240" url="https://ichef.bbci.co.uk/ace/standard/240/photo.jpg"/>',
  ).image,
  "https://ichef.bbci.co.uk/ace/standard/1024/photo.jpg",
);
const b = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  for (const width of [1440, 360]) {
    const p = await b.newPage({ viewport: { width, height: 850 } });
    p.setDefaultTimeout(6000);
    await p.route("**/api", (r) => r.fulfill({ status: 503, json: {} }));
    await p.goto(process.env.TEST_ORIGIN || "http://localhost:3250");
    await p.waitForFunction(() => !!localStorage.club);
    await p.evaluate(() => {
      const s = JSON.parse(localStorage.club);
      s.people.push(
        ...["Mira", "Lena"].map((id) => ({ id, name: id, active: true })),
      );
      localStorage.club = JSON.stringify(s);
      localStorage.theme = "light";
      localStorage.clubPalette = "Iris";
    });
    await p.reload();
    const click = (name) =>
      p.getByRole("button", { name, exact: true }).first().click();
    await click("Dismiss update");
    const shot = async (name) => {
      if (process.env.SHOTS) {
        await p.waitForTimeout(500);
        await p.screenshot({
          path: "../" + name + width + ".png",
          fullPage: true,
          animations: "disabled",
        });
      }
    };
    await shot("revised");
    await click("Messages");
    await click("New conversation");
    await shot("direct");
    assert.equal(await p.locator("[name=name]").count(), 0);
    await click("Mira");
    await p.locator(".thread h2").getByText("Mira").waitFor();
    await click("New conversation");
    await click("Mira");
    await p.waitForSelector(".overlay", { state: "hidden" });
    assert.equal(await p.locator(".roomChoice").count(), 1);
    await click("New conversation");
    await click("Group");
    await click("Mira");
    await click("Lena");
    await click("Create group");
    await p
      .locator(".thread h2")
      .getByText(/Mira, Lena/)
      .waitFor();
    assert.equal(await p.locator(".roomChoice").count(), 2);
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await p.close();
    console.log("DM reuse and unnamed groups passed", width);
  }
} finally {
  await b.close();
}
