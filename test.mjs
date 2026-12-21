import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const b = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  const p = await b.newPage({ viewport: { width: 1360, height: 960 } });
  p.setDefaultTimeout(3500);
  p.on("pageerror", (e) => console.log(e.message));
  await p.goto(process.env.TEST_ORIGIN || "http://localhost:3000");
  const click = (text) => p.getByText(text, { exact: true }).first().click();
  await p.waitForSelector(".hero");
  await p.screenshot({ path: "desktop.png" });
  await p.locator(".box").first().click();
  await click("Add task");
  await p.fill("[name=title]", "Test task");
  await click("Save");
  await click("Notes");
  await p.click(".add");
  await p.fill("[name=title]", "New idea");
  await p.fill(".editor", "Testing");
  await click("Save");
  await p.reload();
  await click("Notes");
  await click("New idea");
  assert.equal(await p.innerText(".editor"), "Testing");
  await p.keyboard.press("Escape");
  await click("Calendar");
  await p.click(".add >> nth=0");
  await p.fill("[name=title]", "Test meeting");
  await p.fill("[name=time]", "16:00");
  await p.fill("[name=end]", "17:00");
  await click("Save");
  await p.getByText("Test meeting").waitFor();
  await click("Tasks");
  await p.getByText("Test task").waitFor();
  await click("Newsroom");
  await p.locator("article button").first().click();
  await click("Saved");
  assert.equal(await p.locator("article").count(), 1);
  await click("Admin");
  await click("Create community or channel");
  await p.fill("[name=name]", "study");
  await p.fill("[name=server]", "Campus");
  await click("Save");
  await click("Communities");
  await p.fill("[name=body]", "Hi there");
  await p.press("[name=body]", "Enter");
  await p.locator(".messages").getByText("Hi there").waitFor();
  for (const label of ["Friends", "Messages", "Settings"]) await click(label);
  await p.fill("[name=name]", "Jamie");
  await click("Save profile");
  await click("Home");
  await p.getByText(/Good .*Jamie/).waitFor();
  await p.click('[aria-label="Toggle theme"]');
  await p.click('[aria-label="Toggle sidebar"]');
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(450);
  await p.screenshot({ path: "mobile.png", fullPage: true });
  assert(await p.evaluate(() => document.documentElement.scrollWidth <= 390));
  console.log("Browser checks passed");
} finally {
  await b.close();
}
