import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const b = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
const origin = process.env.TEST_ORIGIN || "http://localhost:3101";
try {
  const p = await b.newPage();
  await p.goto(origin);
  await p.getByText("Welcome back").waitFor({ timeout: 6000 });
  await p.getByText("Register").click();
  await p.getByText("Create account").waitFor();
  assert.equal(await p.locator("input[name=pass]").count(),0);
  assert.equal(await p.locator(".hero").count(), 0);
  for (const method of ["GET", "POST"]) {
    const res = await fetch(origin + "/api?category=World", { method });
    assert.equal(res.status, 403);
  }
  console.log("Signed-out checks passed");
} finally {
  await b.close();
}
