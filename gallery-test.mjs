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
      const key = path.split("club-gallery/")[1];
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
  await p.goto("http://localhost:3195");
  await p.fill("[name=email]", "test@example.invalid");
  await p.fill("[name=password]", "fixture-only");
  const tap = (t) =>
    p.getByRole("button", { name: t, exact: true }).first().tap();
  await tap("Sign in");
  await tap("Toggle sidebar");
  await tap("Gallery");
  await p.getByText("No photos yet").waitFor();
  await p
    .locator(".gallery input")
    .setInputFiles(
      ["public/147077-sm.webp", "public/147344-sm.webp"].map((name) => ({
        name: name.split("/").pop(),
        mimeType: "image/webp",
        buffer: readFileSync(name),
      })),
    );
  await p.waitForFunction(
    () =>
      document.querySelectorAll(".galleryGrid img").length === 2 &&
      [...document.querySelectorAll(".galleryGrid img")].every(
        (i) => i.naturalWidth > 0,
      ),
  );
  assert.equal(files.size, 4);
  await tap("Preview photo 1");
  await p.waitForFunction(
    () => document.querySelector(".lightbox img")?.naturalWidth === 800,
  );
  await tap("Zoom photo");
  await tap("Next photo");
  await p.waitForFunction(
    () => document.querySelector(".lightbox img")?.naturalWidth === 800,
  );
  const pending = p.waitForEvent("download");
  await tap("Download original");
  const download = await pending;
  assert.deepEqual(
    readFileSync(await download.path()),
    readFileSync("public/147344-sm.webp"),
  );
  await tap("Delete photo");
  await p.waitForSelector(".galleryGrid button:only-child");
  assert.equal(files.size, 2);
  await tap("Home");
  user.gallery_owner = false;
  await p.reload();
  await tap("Toggle sidebar");
  assert.equal(
    await p.locator("aside").getByText("Gallery", { exact: true }).count(),
    0,
  );
  console.log(
    "Owner-only gallery, multiple uploads, preview, zoom, navigation, download, delete passed",
  );
} finally {
  await b.close();
}
