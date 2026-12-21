import { useState } from "react";
import { MessageCircle, Check, Users, ChevronRight } from "lucide-react";
import type { Row } from "./data";
import { Avatar, type Client } from "./photos";
import { Button } from "./button";
export default function ConversationPicker({
  people,
  db,
  busy,
  start,
}: {
  people: Row[];
  db: Client;
  busy: boolean;
  start: (ids: string[], title?: string) => void;
}) {
  const [group, mode] = useState(false),
    [selected, pick] = useState<string[]>([]),
    [query, search] = useState(""),
    [title, label] = useState("");
  const matches = people.filter((p) =>
    p.name.toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <div className="stack peoplePicker">
      <div className="modes">
        {["Direct message", "Group"].map((text, i) => (
          <button
            type="button"
            key={text}
            aria-pressed={group === !!i}
            onClick={() => {
              mode(!!i);
              search("");
            }}
          >
            {i ? <Users /> : <MessageCircle />}
            {text}
          </button>
        ))}
      </div>
      {group && (
        <input
          aria-label="Group name"
          placeholder="Group name (optional)"
          maxLength={80}
          value={title}
          onChange={(e) => label(e.target.value)}
        />
      )}
      <input
        type="search"
        placeholder="Search members"
        aria-label="Search members"
        value={query}
        onChange={(e) => search(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            if (!group && !busy && matches.length === 1) start([matches[0].id]);
          }
        }}
      />
      <div className="peopleResults">
        {matches.map((p) => (
          <button
            type="button"
            key={p.id}
            aria-label={p.name}
            disabled={busy}
            aria-pressed={group ? selected.includes(p.id) : undefined}
            onClick={() =>
              group
                ? pick((ids) =>
                    ids.includes(p.id)
                      ? ids.filter((id) => id !== p.id)
                      : [...ids, p.id],
                  )
                : start([p.id])
            }
          >
            <Avatar db={db} person={p} />
            <strong>{p.name}</strong>
            {group ? (
              selected.includes(p.id) ? (
                <Check />
              ) : (
                <i />
              )
            ) : (
              <ChevronRight />
            )}
          </button>
        ))}
        {!matches.length && <p>No matching members.</p>}
      </div>
      {group ? (
        <>
          <small>
            {selected.length < 2
              ? "Select at least two people."
              : selected.length + " people selected"}
          </small>
          <Button
            type="button"
            disabled={busy || selected.length < 2}
            onClick={() => start(selected, title.trim())}
          >
            Create group
          </Button>
        </>
      ) : (
        <small>Choose someone to open your conversation.</small>
      )}
    </div>
  );
}
