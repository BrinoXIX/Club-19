import { useState, useEffect, useCallback } from "react";
import { Sparkles, X, ArrowUpRight } from "lucide-react";
import bundled from "../public/updates.json";

export function useUpdates(user: string, reading: boolean) {
  const [items, set] = useState(bundled);
  const [seen, mark] = useState("");
  const [popup, show] = useState("");
  const key = "club-releases:" + user;
  const id = String(items[0].id);
  useEffect(() => {
    if (!user) return;
    let busy = false;
    const controller = new AbortController();
    async function refresh() {
      if (document.hidden || busy) return;
      busy = true;
      try {
        const r = await fetch("/updates.json", {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!r.ok) return;
        const data = await r.json();
        if (
          Array.isArray(data) &&
          data.length &&
          data.every(
            (x) =>
              Number.isInteger(x?.id) &&
              ["kind", "title", "date", "body"].every(
                (k) => typeof x[k] === "string",
              ),
          )
        )
          set((prev) => (data[0].id > prev[0].id ? data : prev));
      } catch {
        /* Keep the bundled feed offline. */
      } finally {
        busy = false;
      }
    }
    refresh();
    const timer = setInterval(refresh, 300000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      controller.abort();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [user]);
  useEffect(() => {
    if (!user) return;
    function sync() {
      if (reading) {
        localStorage[key] = id;
        localStorage[key + ":shown"] = id;
      }
      mark(localStorage[key] || "");
      show(
        localStorage[key] === id || localStorage[key + ":shown"] === id
          ? ""
          : key + id,
      );
    }
    sync();
    const changed = (e: StorageEvent) => {
      if (e.key === key || e.key === key + ":shown") sync();
    };
    window.addEventListener("storage", changed);
    return () => window.removeEventListener("storage", changed);
  }, [key, id, reading, user]);
  const dismiss = useCallback(() => {
    localStorage[key + ":shown"] = id;
    show("");
  }, [key, id]);
  return { items, unread: seen !== id, popup: popup === key + id, dismiss };
}
export function UpdateToast({
  title,
  visit,
  dismiss,
}: {
  title: string;
  visit: () => void;
  dismiss: () => void;
}) {
  const [paused, pause] = useState(false);
  useEffect(() => {
    if (paused) return;
    const timer = setTimeout(dismiss, 9000);
    return () => clearTimeout(timer);
  }, [paused, dismiss]);
  return (
    <div
      className="releaseToast"
      role="status"
      onMouseEnter={() => pause(true)}
      onMouseLeave={() => pause(false)}
      onFocus={() => pause(true)}
      onBlur={() => pause(false)}
    >
      <button onClick={visit}>
        <Sparkles />
        <span>
          <small>New in CLUB 19</small>
          {title}
        </span>
        <ArrowUpRight />
      </button>
      <button aria-label="Dismiss update" onClick={dismiss}>
        <X />
      </button>
    </div>
  );
}
export function Updates({ items }: { items: typeof bundled }) {
  return (
    <div className="releaseList">
      {items.map((x, i) => (
        <article key={x.id} className="card">
          <div className="row">
            <strong>{x.kind}</strong>
            <time dateTime={x.date}>
              {new Date(x.date + "T12:00:00").toLocaleDateString(undefined, {
                dateStyle: "medium",
              })}
            </time>
            {!i && <small>Latest</small>}
          </div>
          <h2>{x.title}</h2>
          <p>{x.body}</p>
        </article>
      ))}
    </div>
  );
}
