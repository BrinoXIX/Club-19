import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const b = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  const p = await b.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  p.setDefaultTimeout(6000);
  p.on("pageerror", (e) => console.log(e.message));
  p.on("dialog", (d) => d.accept());
  await p.route("**/api", (r) => r.fulfill({ status: 503, json: {} }));
  await p.goto(process.env.TEST_ORIGIN || "http://localhost:3000");
  const tap = (t) =>
    p.getByRole("button", { name: t, exact: true }).first().tap();
  await p.waitForSelector(".mobileNav");
  await p.waitForFunction(() => !!localStorage.club);
  await p.evaluate(() => {
    const s = JSON.parse(localStorage.club);
    s.people.push({
      id: "member",
      name: "Test Member",
      admin: false,
      active: true,
    });
    localStorage.club = JSON.stringify(s);
  });
  await p.reload();
  await tap("Edit profile");
  await p.locator(".portrait input").setInputFiles("public/147077-sm.webp");
  await p.waitForSelector(".cropStage img");
  await p.waitForFunction(
    () => document.querySelector(".cropStage img").naturalWidth > 0,
  );
  await tap("Rotate right");
  await p.locator("input[type=range]").fill("1.6");
  await p.selectOption("select", "256");
  await p.waitForTimeout(300);
  await tap("Use photo");
  await p.waitForFunction(
    () => document.querySelector(".portrait img")?.naturalWidth === 256,
  );
  await p.fill("textarea", "Hello, CLUB 19");
  await tap("Save profile");
  await p.getByText("Profile saved").waitFor();
  await p.reload();
  await p.waitForFunction(
    () => document.querySelector("header .avatar img")?.naturalWidth === 256,
  );
  await tap("Toggle sidebar");
  await tap("Admin");
  await tap("Edit");
  await p.fill(".directory [name=name]", "Jamie");
  await tap("Save changes");
  await p.getByText("Jamie", { exact: true }).waitFor();
  await tap("Ban");
  await tap("Unban");
  await tap("Remove");
  await p.getByText("Jamie", { exact: true }).waitFor({ state: "detached" });
  await tap("Toggle sidebar");
  await tap("Communities");
  const input = p.locator(".composer input[name=body]");
  await input.fill("Testing keyboard");
  await p.evaluate(() => {
    Object.defineProperties(visualViewport, {
      height: { value: 415, configurable: true },
      offsetTop: { value: 118, configurable: true },
    });
    visualViewport.dispatchEvent(new Event("resize"));
  });
  await p.waitForSelector("html.typingChat");
  const bounds = await input.boundingBox();
  assert(bounds.y >= 118 && bounds.y + bounds.height <= 533);
  await tap("Send message");
  await p.locator(".messages").getByText("Testing keyboard", { exact: true }).waitFor();
  await input.blur();
  await p.waitForSelector("html:not(.typingChat)");
  console.log(
    "Profile crop, rotation, resolution, persistence, moderation, offset keyboard and send passed",
  );
} finally {
  await b.close();
}
