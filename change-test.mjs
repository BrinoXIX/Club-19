import assert from "node:assert/strict";
import { changed } from "./app/changes.ts";
const start = { posts: [], rooms: [{ id: "r" }], items: [{ id: "d" }] };
const row = { id: "p", room: "r", body: "message" };
const state = changed(start, "posts", row);
assert.equal(state.items, start.items);
assert.equal(changed(state, "posts", row), state);
assert.equal(
  changed(state, "posts", { ...row, body: "updated" }).posts[0].body,
  "updated",
);
assert.equal(changed(state, "rooms", { id: "r" }, true).posts.length, 0);
assert.equal(changed(state, "posts", row, true).posts.length, 0);
assert.equal(start.posts.length, 0);
console.log("Realtime update tests passed");
