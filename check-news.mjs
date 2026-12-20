import { newsroom, sources, parseFeed, rank } from "./app/news.ts";
import assert from "node:assert/strict";
const item = (title, url) =>
  "<item><title>" +
  title +
  "</title><link>" +
  url +
  "</link><pubDate>" +
  new Date().toUTCString() +
  "</pubDate></item>";
const fixture =
  "<rss><channel>" +
  item(
    "Breaking news: Space mission launches today",
    "https://example.org/story",
  ) +
  item("Repeat", "https://example.org/story?utm_source=abc") +
  item("Unsafe", "javascript:alert(1)") +
  "</channel></rss>";
const stories = parseFeed(fixture, "World", sources.World[0]);
assert.equal(stories.length, 2);
assert(stories[0].breaking);
assert.equal(
  rank([
    ...stories,
    { ...stories[0], source: "Other", link: "https://example.org/copy" },
  ]).length,
  1,
);
const result = await newsroom();
console.log("FEEDS", result.available, result.total);
for (const cat in sources) {
  const rows = result.stories.filter((s) => s.category === cat);
  console.log(
    "CATEGORY",
    cat,
    rows.length,
    [...new Set(rows.map((x) => x.source))].join(", "),
  );
  if (!rows.length) process.exitCode = 1;
}
