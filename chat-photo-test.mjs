// Isolated test build only. Use fixture.invalid as NEXT_PUBLIC_SUPABASE_URL.
import { chromium } from "playwright-core";
import { readFileSync } from "node:fs";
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
  const files = new Map();
  const user = {
    id: "11111111-1111-4111-8111-111111111111",
    name: "Example",
    gallery_owner: true,
    admin: true,
    active: true,
  };
  await p.route("https://fixture.invalid/**", async (route) => {
    const request = route.request(),
      url = new URL(request.url()),
      path = url.pathname,
      method = request.method();
    function json(data) {
      return route.fulfill({ json: data });
    }
    if (path.startsWith("/auth/v1/token"))
      return json({
        access_token: "dummy",
        refresh_token: "fixture",
        expires_in: 3600,
        token_type: "bearer",
        user,
      });
    if (path.endsWith("club_rooms"))
      return json([{ id: "room", name: "Photo test", members: [user.id] }]);
    if (path.endsWith("club_posts") && method === "POST")
      return json({
        ...request.postDataJSON(),
        id: crypto.randomUUID(),
        owner: user.id,
        created: new Date().toISOString(),
      });
    if (path.startsWith("/rest/v1/"))
      return json(path.endsWith("club_people") ? [user] : []);
    if (path.includes("/object/list/"))
      return json(
        [...files.keys()]
          .filter((x) => x.includes("/full/"))
          .map((name) => ({
            name: name.split("/").pop(),
            created_at: new Date().toISOString(),
          })),
      );
    if (path.includes("/object/")) {
      const key = path.split("club19/")[1];
      if (method === "POST") {
        const form = await new Response(request.postDataBuffer(), {
          headers: { "Content-Type": request.headers()["content-type"] },
        }).formData();
        files.set(key, Buffer.from(await form.get("").arrayBuffer()));
        return json({ Key: key });
      }
      if (method === "DELETE") {
        for (const k of request.postDataJSON().prefixes) files.delete(k);
        return json([]);
      }
      if (files.has(key))
        return route.fulfill({
          contentType: key.endsWith("jpg") ? "image/jpeg" : "image/webp",
          body: files.get(key),
        });
    }
    return route.fulfill({ status: 404, json: { error: "Missing" } });
  });
  await p.goto("http://localhost:3236");
  await p.fill("[name=email]", "test@example.invalid");
  await p.fill("[name=password]", "fixture-only");
  const tap = (t) =>
    p.getByRole("button", { name: t, exact: true }).first().tap();
  await tap("Sign in");
  await tap("Dismiss update");
  await tap("Messages");
  const choose = p.locator(".composer input[type=file]");
  const image = {
    name: "IMG_5062.jpeg",
    mimeType: "image/jpeg",
    buffer: readFileSync("public/144677.jpg"),
  };
  await choose.setInputFiles(image);
  await p.waitForSelector(".pendingFile img");
  assert.equal(files.size, 0);
  await tap("Remove attachment");
  await choose.setInputFiles(image);
  await p.waitForSelector(".pendingFile img");
  await p.fill(".composer [name=body]", "A photo");
  await tap("Send message");
  await p.waitForFunction(
    () => document.querySelector(".chatPhoto img")?.naturalWidth > 0,
  );
  assert.equal(files.size, 1);
  await tap("View photo");
  await p.waitForSelector("dialog[open] img");
  await tap("Close photo");
  await choose.setInputFiles({
    name: "notes.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("sample"),
  });
  await p.waitForSelector(".pendingFile");
  await tap("Send message");
  await p.locator(".chatBubble").getByText("notes.pdf").waitFor();
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  console.log(
    "Preview, cancel, reselect, caption, inline image, viewer and document passed",
  );
} finally {
  await b.close();
}
