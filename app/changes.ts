import type { Row, State } from "./data";
// Writes and realtime echoes may arrive in either order.
export function changed(
  prev: State,
  table: string,
  row: Row,
  remove = false,
): State {
  const rows = prev[table];
  const index = rows.findIndex((x) => x.id === row.id);
  if (remove && index < 0) return prev;
  if (
    !remove &&
    index >= 0 &&
    JSON.stringify(rows[index]) === JSON.stringify(row)
  )
    return prev;
  let next = rows.slice();
  if (remove) next.splice(index, 1);
  else if (index >= 0) next[index] = row;
  else next.push(row);
  if (table === "posts" && next.length > 1000) next = next.slice(-1000);
  const state = { ...prev, [table]: next };
  if (remove && table === "rooms")
    state.posts = prev.posts.filter((p) => p.room !== row.id);
  return state;
}
