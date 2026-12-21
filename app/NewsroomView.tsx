"use client";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  Bookmark,
  Newspaper,
  RefreshCw,
  SlidersHorizontal,
  TrendingUp,
} from "lucide-react";
import { archive, type Row } from "./data";
import { Button as B } from "./button";

let recent:
  | {
      token: string;
      at: number;
      stories: Row[];
      available: number;
      total: number;
    }
  | undefined;
const topics = ["World", "Technology", "Gaming", "AI", "Sports"];
const covers: Record<string, string> = {
  AI: "/148582.webp",
  Sports: "/sports.webp",
  ...Object.fromEntries(archive.map((x) => [x.category, x.image])),
};
function age(time: number, now: number) {
  const min = Math.max(0, Math.floor((now - time) / 60000));
  return min < 1
    ? "Just now"
    : min < 60
      ? min + "m ago"
      : min < 1440
        ? Math.floor(min / 60) + "h ago"
        : Math.floor(min / 1440) + "d ago";
}
type Props = {
  home: boolean;
  local: boolean;
  token: string;
  now: Date;
  items: Row[];
  view: () => void;
  save: (item: Row, id?: string, remove?: boolean) => void;
  busy: boolean;
};
export default function NewsroomView({
  home,
  local,
  token,
  now,
  items,
  view,
  save,
  busy,
}: Props) {
  const [news, setNews] = useState<Row[]>(local ? archive : []);
  const [filter, select] = useState("For you"),
    [prefs, show] = useState(false),
    [limit, more] = useState(12);
  const [status, setStatus] = useState({
      at: 0,
      available: 0,
      total: 0,
      failed: false,
    }),
    [loading, load] = useState(true),
    [retry, refresh] = useState(0);
  useEffect(() => {
    if (!local && !token) return;
    let alive = true,
      running = false,
      last = 0;
    const controller = new AbortController();
    async function update() {
      if (running) return;
      running = true;
      load(true);
      try {
        const r = await fetch("/api", {
          headers: local ? {} : { Authorization: "Bearer " + token },
          cache: "no-store",
          signal: controller.signal,
        });
        if (!r.ok) throw Error();
        const data = await r.json();
        if (!alive) return;
        if (!data.stories?.length) throw Error();
        last = Date.now();
        recent = {
          token,
          at: last,
          stories: data.stories,
          available: data.available,
          total: data.total,
        };
        setNews(data.stories);
        setStatus({
          at: last,
          available: data.available,
          total: data.total,
          failed: false,
        });
      } catch {
        if (alive) setStatus((s) => ({ ...s, failed: true }));
      } finally {
        running = false;
        if (alive) load(false);
      }
    }
    if (!retry && recent?.token === token && Date.now() - recent.at < 300000) {
      last = recent.at;
      setNews(recent.stories);
      setStatus({
        at: last,
        available: recent.available,
        total: recent.total,
        failed: false,
      });
      load(false);
    } else update();
    const tick = setInterval(() => {
      if (!document.hidden && Date.now() - last >= 299000) update();
    }, 30000);
    function resume() {
      if (!document.hidden && Date.now() - last >= 300000) update();
    }
    document.addEventListener("visibilitychange", resume);
    return () => {
      alive = false;
      controller.abort();
      clearInterval(tick);
      document.removeEventListener("visibilitychange", resume);
    };
  }, [token, retry, local]);
  const record = items.find((i) => i.kind === "NewsPreferences");
  const favorites: string[] = record?.data.topics || topics;
  const bookmarks = items.filter((i) => i.kind === "Bookmarks");
  const personal = news.filter((n) => favorites.includes(n.category));
  const list =
    home || filter === "For you"
      ? personal
      : filter === "All"
        ? news
        : filter === "Saved"
          ? bookmarks.map(
              (i) => news.find((n) => n.link === i.data.link) || i.data,
            )
          : news.filter((n) => n.category === filter);
  const trending = [...list]
    .filter((n) => n.published && now.getTime() - n.published < 86400000)
    .sort((a, b) => b.coverage - a.coverage || b.published - a.published)
    .slice(0, 3);
  const urgent = list.find(
    (n) => n.breaking && now.getTime() - n.published < 10800000,
  );
  const leads = list.filter(
    (n, i) => list.findIndex((x) => x.category === n.category) === i,
  );
  const ordered =
    home || filter === "For you"
      ? [...leads, ...list.filter((n) => !leads.includes(n))]
      : list;
  const visible = ordered.slice(0, home ? 3 : limit);
  return (
    <section className={home ? "news briefing" : "news fullNews"}>
      <div className="heading">
        <Newspaper />
        <h2>{home ? "Newsroom" : "Latest headlines"}</h2>
        <small
          className={status.at && !status.failed ? "liveDot" : ""}
          title={
            status.total
              ? status.available + " of " + status.total + " feeds available"
              : ""
          }
        >
          {status.failed ? "Offline" : status.at ? "Live" : "Updating…"}
        </small>
        {home ? (
          <button className="link" onClick={view}>
            View all <ArrowRight />
          </button>
        ) : (
          <>
            <button
              aria-label="Refresh news"
              disabled={loading}
              onClick={() => refresh((x) => x + 1)}
            >
              <RefreshCw className={loading ? "animate-spin" : ""} />
            </button>
            <button
              aria-expanded={prefs}
              aria-label="News preferences"
              onClick={() => show(!prefs)}
            >
              <SlidersHorizontal />
            </button>
          </>
        )}
      </div>
      {!home && (
        <>
          <div className="newsTime">
            {status.at
              ? "Last checked " +
                nowTime(status.at) +
                " · " +
                status.available +
                " of " +
                status.total +
                " feeds available"
              : "Connecting to publishers"}{" "}
            · Every 5 minutes
          </div>
          {prefs && (
            <form
              className="card stack prefs"
              onSubmit={(e) => {
                e.preventDefault();
                let recent:
                  | {
                      token: string;
                      at: number;
                      stories: Row[];
                      available: number;
                      total: number;
                    }
                  | undefined;
                const topics = new FormData(e.currentTarget).getAll("topic");
                if (!topics.length) {
                  e.currentTarget
                    .querySelector("small")
                    ?.setAttribute("role", "alert");
                  return;
                }
                save({ kind: "NewsPreferences", data: { topics } }, record?.id);
                show(false);
                select("For you");
                more(12);
              }}
            >
              <b>Choose topics for Home and For you</b>
              <div className="row flex-wrap">
                {topics.map((t) => (
                  <label key={t}>
                    <input
                      type="checkbox"
                      name="topic"
                      value={t}
                      defaultChecked={favorites.includes(t)}
                    />{" "}
                    {t}
                  </label>
                ))}
              </div>
              <small>Choose at least one topic.</small>
              <B disabled={busy}>Save preferences</B>
            </form>
          )}
          <div className="row flex-wrap">
            {["For you", "All", ...topics, "Saved"].map((t) => (
              <B
                key={t}
                variant={t === filter ? "default" : "outline"}
                aria-pressed={t === filter}
                onClick={() => {
                  select(t);
                  more(12);
                }}
              >
                {t}
              </B>
            ))}
          </div>
        </>
      )}
      {status.failed && filter !== "Saved" && (
        <p role="status">
          {status.at
            ? "Refresh failed. Showing the last available headlines."
            : local
              ? "Live feeds unavailable. Showing the local collection."
              : "Publishers are unavailable. Retrying in five minutes."}
        </p>
      )}
      {urgent && filter !== "Saved" && (
        <a
          className="urgent"
          target="_blank"
          rel="noreferrer"
          href={urgent.link}
        >
          <strong>Breaking</strong>
          {urgent.title} ↗
        </a>
      )}
      {!home && filter !== "Saved" && trending.length > 0 && (
        <section className="trends">
          <div className="row">
            <TrendingUp />
            <b>Trending</b>
            <small>By publisher coverage and recency · 24h</small>
          </div>
          <div className="trendLinks">
            {trending.map((n, i) => (
              <a key={n.link} href={n.link} target="_blank" rel="noreferrer">
                <b>0{i + 1}</b>
                <div>
                  {n.title}
                  <small>
                    {n.coverage > 1 ? n.coverage + " publishers" : n.source}
                  </small>
                </div>
              </a>
            ))}
          </div>
        </section>
      )}
      <div className="articles">
        {visible.map((n) => {
          const saved = bookmarks.find((i) => i.data.link === n.link);
          const cover =
            home || visible.find((x) => x.category === n.category) === n
              ? covers[n.category]
              : undefined;
          return (
            <article key={n.link}>
              <a href={n.link} target="_blank" rel="noreferrer">
                {(n.image || cover) && (
                  <img
                    loading="lazy"
                    decoding="async"
                    onLoad={(e) => {
                      const el = e.currentTarget;
                      el.classList.toggle(
                        "smallSource",
                        el.naturalWidth < 480 || el.naturalHeight < 240,
                      );
                    }}
                    referrerPolicy="no-referrer"
                    src={n.image || cover}
                    alt=""
                    onError={(e) => {
                      const el = e.currentTarget;
                      if (n.originalImage && el.getAttribute("src") === n.image)
                        el.src = n.originalImage;
                      else if (cover && el.getAttribute("src") !== cover)
                        el.src = cover;
                      else el.hidden = true;
                    }}
                  />
                )}
                <span>{n.category}</span>
                <small className="byline">
                  {n.logo && <img alt="" src={n.logo} />} {n.source}
                  {n.published && (
                    <time
                      dateTime={new Date(n.published).toISOString()}
                      title={new Date(n.published).toLocaleString()}
                    >
                      {age(n.published, now.getTime())}
                    </time>
                  )}
                </small>
                <h3>{n.title}</h3>
                {!home && n.description && <p>{n.description}</p>}
              </a>
              <button
                disabled={busy}
                aria-pressed={!!saved}
                aria-label="Bookmark"
                onClick={() =>
                  save({ kind: "Bookmarks", data: n }, saved?.id, !!saved)
                }
              >
                <Bookmark fill={saved ? "currentColor" : "none"} />
              </button>
            </article>
          );
        })}
      </div>
      {!visible.length && (
        <p>
          {filter === "Saved"
            ? "No saved stories."
            : loading
              ? "Checking the latest headlines…"
              : "No recent stories for these topics."}
        </p>
      )}
      {!home && list.length > limit && (
        <B
          className="mt-5"
          variant="outline"
          onClick={() => more((x) => x + 12)}
        >
          Show more stories
        </B>
      )}
    </section>
  );
}
function nowTime(at: number) {
  return new Date(at).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}
