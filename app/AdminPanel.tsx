import { useState } from "react";
import { Ban, Pencil, UserMinus, Undo2, Search } from "lucide-react";
import { Avatar, type Client } from "./photos";
import type { Row, State } from "./data";
import { Button as B } from "./button";

type Props = {
  db: Client;
  uid: string;
  s: State;
  run: (fn: () => Promise<void>) => void;
  busy: boolean;
  update: (id: string, changes: Row) => Promise<void>;
  moderate: (id: string, action: string) => Promise<void>;
  profile: () => void;
};
export default function AdminPanel({
  db,
  uid,
  s,
  run,
  busy,
  update,
  moderate,
  profile,
}: Props) {
  const [query, search] = useState(""),
    [filter, select] = useState("All"),
    [editing, edit] = useState("");
  const active = s.people.filter((p) => p.active).length;
  const people = s.people.filter(
    (p) =>
      p.name.toLowerCase().includes(query.trim().toLowerCase()) &&
      (filter === "All" || p.active === (filter === "Active")),
  );
  const stats = [
    ["Active members", active],
    ["Banned", s.people.length - active],
    [
      "Open invites",
      s.passes.filter((p) => Date.parse(p.expires) > Date.now()).length,
    ],
    ["Communities", new Set(s.rooms.map((r) => r.server).filter(Boolean)).size],
  ];
  return (
    <>
      <div className="adminStats">
        {stats.map(([label, value]) => (
          <div className="card" key={label}>
            <small>{label}</small>
            <strong>{value}</strong>
          </div>
        ))}
      </div>
      <section className="card stack directory">
        <div className="heading">
          <h2>Manage members</h2>
          <small>{people.length} results</small>
        </div>
        <div className="row">
          <Search />
          <input
            type="search"
            placeholder="Find a member"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          <select
            aria-label="Member status"
            value={filter}
            onChange={(e) => select(e.target.value)}
          >
            {["All", "Active", "Banned"].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </div>
        {people.map((p) => (
          <div key={p.id} className="memberEntry">
            <div className="row">
              <Avatar db={db} person={p} />
              <div className="identity">
                <b>{p.name}</b>
                <small>
                  {p.gallery_owner
                    ? "Owner"
                    : p.admin
                      ? "Administrator"
                      : p.active
                        ? "Member"
                        : "Banned"}
                  {p.id === uid ? " · You" : ""}
                </small>
              </div>
              {p.id === uid ? (
                <B variant="outline" onClick={profile}>
                  Edit profile
                </B>
              ) : (
                !p.admin &&
                !p.gallery_owner && (
                  <div className="row memberActions">
                    <B
                      disabled={busy}
                      variant="outline"
                      onClick={() => edit(p.id === editing ? "" : p.id)}
                    >
                      <Pencil />
                      Edit
                    </B>
                    <B
                      disabled={busy}
                      variant="outline"
                      onClick={() => {
                        if (
                          confirm(
                            p.active
                              ? "Ban " +
                                  p.name +
                                  " from this workspace until restored?"
                              : "Restore access for " + p.name + "?",
                          )
                        )
                          run(() => moderate(p.id, p.active ? "ban" : "unban"));
                      }}
                    >
                      {p.active ? <Ban /> : <Undo2 />}
                      {p.active ? "Ban" : "Unban"}
                    </B>
                    <B
                      disabled={busy}
                      variant="ghost"
                      className="danger"
                      onClick={() => {
                        if (
                          confirm(
                            "Remove " +
                              p.name +
                              " from CLUB 19? Friendships and private chat access will be removed. Messages remain. A new invitation will be required to rejoin.",
                          )
                        )
                          run(() => moderate(p.id, "remove"));
                      }}
                    >
                      <UserMinus />
                      Remove
                    </B>
                  </div>
                )
              )}
            </div>
            {editing === p.id && (
              <form
                className="stack"
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  run(async () => {
                    const name = String(f.get("name")).trim();
                    if (!name) throw Error("Enter a display name.");
                    await update(p.id, {
                      name,
                      bio: String(f.get("bio")).trim(),
                      ...(f.has("clear") ? { avatar: null } : {}),
                    });
                    edit("");
                  });
                }}
              >
                <label>
                  Display name
                  <input
                    name="name"
                    maxLength={64}
                    required
                    defaultValue={p.name}
                  />
                </label>
                <label>
                  About me
                  <textarea name="bio" maxLength={240} defaultValue={p.bio} />
                </label>
                {p.avatar && (
                  <label>
                    <input name="clear" type="checkbox" /> Remove profile photo
                  </label>
                )}
                <div className="row">
                  <B disabled={busy}>Save changes</B>
                  <B type="button" variant="ghost" onClick={() => edit("")}>
                    Cancel
                  </B>
                </div>
              </form>
            )}
          </div>
        ))}
        {!people.length && <p>No matching members.</p>}
      </section>
    </>
  );
}
