"use client";
import ConversationPicker from "./ConversationPicker";
import Reminders, { disconnectPush } from "./Reminders";
import { ChatPhoto, DraftPhoto, prepare, isPhoto } from "./ChatPhoto";
import { Avatar } from "./photos";
import dynamic from "next/dynamic";
import { Updates, UpdateToast, useUpdates } from "./Updates";
import { Appearance, colors, palettes, type Palette } from "./Appearance";
import {
  Images,
  Sparkles,
  Palette as Paint,
  ArrowUpRight,
  CalendarPlus,
  ListPlus,
  PenLine,
} from "lucide-react";
import { useChatViewport } from "./useChatViewport";
import { changed } from "./changes";
import NewsroomView from "./NewsroomView";
import { useState, useEffect, useRef, useMemo } from "react";
import {
  House,
  FileText,
  CalendarDays,
  Newspaper,
  MessageCircle,
  Users,
  Boxes,
  Settings,
  Shield,
  PanelLeft,
  Search,
  Bell,
  Sun,
  Moon,
  ChevronLeft,
  ChevronRight,
  Plus,
  MapPin,
  Check,
  X,
  Trash2,
  Phone,
  Hash,
  Volume2,
  Paperclip,
  Send,
  Mic,
  MicOff,
  LogOut,
  SquareCheckBig,
} from "lucide-react";
import { createClient } from "@supabase/supabase-js";
import DOMPurify from "dompurify";
import { Button as B } from "./button";
import {
  seed,
  dateKey,
  shift,
  photos,
  tables,
  type Row,
  type State,
} from "./data";
const Profile = dynamic(() => import("./Profile"));
const Gallery = dynamic(() => import("./Gallery"));
const AdminPanel = dynamic(() => import("./AdminPanel"));
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const db = url
  ? createClient(url, process.env.NEXT_PUBLIC_SUPABASE_KEY!)
  : null;
const nav = {
  Home: House,
  Notes: FileText,
  Tasks: SquareCheckBig,
  Calendar: CalendarDays,
  Newsroom: Newspaper,
  Messages: MessageCircle,
  Communities: Boxes,
  Friends: Users,
  Gallery: Images,
  "Updates Center": Sparkles,
  Admin: Shield,
  Settings,
};
const month = (d: Date) =>
  d.toLocaleString("en-US", { month: "long", year: "numeric" });
function clock(s: string) {
  return s
    ? new Date("2000-01-01T" + s).toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit",
      })
    : "";
}
const fresh = () => Object.fromEntries(tables.map((t) => [t, []])) as State;
export default function App() {
  const [s, set] = useState<State>(fresh),
    [uid, user] = useState(""),
    [ready, start] = useState(false),
    [page, go] = useState("Home"),
    [modal, open] = useState(""),
    [edit, draft] = useState<Row>({}),
    [dark, setDark] = useState(true),
    [tone, setTone] = useState<Palette>("Aurora"),
    [fold, toggle] = useState(false),
    [pic, slide] = useState(0),
    [now, tick] = useState(new Date()),
    [day, pick] = useState(new Date()),
    [query, search] = useState(""),
    [error, warn] = useState(""),
    [token, auth] = useState(""),
    [register, signup] = useState(false),
    [room, choose] = useState(""),
    [folder, group] = useState("All"),
    [taskFilter, filterTasks] = useState("All"),
    [call, connect] = useState<any>(),
    [muted, mute] = useState(false),
    [file, attach] = useState<File>(),
    [seen, read] = useState(""),
    [busy, lock] = useState(false);
  const editor = useRef<HTMLDivElement>(null),
    scroll = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!modal || !viewport) return;
    const root = document.documentElement.style;
    const adjust = () => {
      root.setProperty("--dialog-height", viewport.height + "px");
      root.setProperty("--dialog-top", viewport.offsetTop + "px");
    };
    adjust();
    viewport.addEventListener("resize", adjust);
    viewport.addEventListener("scroll", adjust);
    return () => {
      viewport.removeEventListener("resize", adjust);
      viewport.removeEventListener("scroll", adjust);
      root.removeProperty("--dialog-height");
      root.removeProperty("--dialog-top");
    };
  }, [modal]);
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", dark ? palettes[tone][3] : "#f7f9fc");
  }, [dark, tone]);
  const version = useRef(0),
    lastSync = useRef(0),
    pinned = useRef(true);
  const [mobile, setMobile] = useState(false);
  const rooms = s.rooms
    .filter((r) => !!r.server === (page === "Communities"))
    .sort((a, b) => String(a.server).localeCompare(String(b.server)));
  const activeRoom = rooms.find((r) => r.id === room) || rooms[0];
  const chatPage = page === "Communities" || page === "Messages";
  const roomKey = chatPage ? activeRoom?.id : null;
  useChatViewport(mobile && !modal, roomKey);
  const [attachmentRoom, setAttachmentRoom] = useState("");
  const peopleById = useMemo(
    () => new Map(s.people.map((p) => [p.id, p])),
    [s.people],
  );
  const updates = useUpdates(
    peopleById.get(uid)?.active ? uid : "",
    page === "Updates Center",
  );
  const me = peopleById.get(uid),
    name = (id: string) => peopleById.get(id)?.name || "Former member";
  const items = (kind: string) => s.items.filter((i) => i.kind === kind);
  const headers = { Authorization: "Bearer " + token };
  useEffect(() => {
    setDark(localStorage.theme !== "light");
    if (Object.hasOwn(palettes, localStorage.clubPalette))
      setTone(localStorage.clubPalette);
    const media = matchMedia("(max-width:799px)");
    function resize() {
      toggle(media.matches);
      setMobile(media.matches);
    }
    resize();
    media.addEventListener("change", resize);
    const dispose = () => media.removeEventListener("change", resize);
    if (new URLSearchParams(location.search).get("view") === "tasks")
      go("Tasks");
    if (!db) {
      set(JSON.parse(localStorage.club || "null") || seed());
      user("local");
      start(true);
      return dispose;
    } else {
      const sub = db.auth.onAuthStateChange((_, session) => {
        auth(session?.access_token || "");
        user(session?.user.id || "");
        if (!session) {
          open("");
          go("Home");
          choose("");
          draft({});
          search("");
          lastSync.current = 0;
          set(fresh());
          start(true);
        }
      });
      return () => {
        dispose();
        sub.data.subscription.unsubscribe();
      };
    }
  }, []);
  useEffect(() => {
    if (!uid) return;
    read(localStorage["seen" + uid] || "");
    const timer = setInterval(
        () => slide((x) => (x + 1) % photos.length),
        90000,
      ),
      time = setInterval(() => tick(new Date()), 30000);
    function key(e: KeyboardEvent) {
      if (document.querySelector(".lightbox,.cropPanel")) return;
      if (e.key === "Escape") {
        open("");
        if (innerWidth < 800) toggle(true);
      }
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        open("Search");
      }
    }
    window.addEventListener("keydown", key);
    return () => {
      clearInterval(timer);
      clearInterval(time);
      window.removeEventListener("keydown", key);
    };
  }, [uid]);
  async function refresh(force = false) {
    if (!db) return;
    const at = version.current;
    const entries = await Promise.all(
      tables.map(async (t) => {
        let q = db!.from("club_" + t).select();
        if (t === "posts")
          q = q.order("created", { ascending: false }).limit(1000);
        const { data, error } = await q;
        if (error) throw error;
        return [t, t === "posts" ? data.reverse() : data];
      }),
    );
    if ((await db.auth.getSession()).data.session?.user.id !== uid) return;
    if (!force && at !== version.current && lastSync.current) return;
    lastSync.current = Date.now();
    set(Object.fromEntries(entries));
    start(true);
  }
  useEffect(() => {
    if (!db || !uid) return;
    let disposed = false,
      connected = false,
      loading = false;
    const load = async () => {
      if (disposed || loading) return;
      loading = true;
      try {
        await refresh();
      } catch (e: any) {
        if (!disposed) {
          warn(e.message);
          start(true);
        }
      } finally {
        loading = false;
      }
    };
    load();
    const channel = db.channel("workspace-" + uid);
    tables.forEach((t) =>
      channel.on(
        "postgres_changes",
        { event: "*", schema: "public", table: "club_" + t },
        (payload) => {
          if (disposed) return;
          const removed = payload.eventType === "DELETE",
            row = removed ? payload.old : payload.new;
          if (!row.id) return;
          version.current++;
          set((prev) => changed(prev, t, row, removed));
        },
      ),
    );
    channel.subscribe((status) => {
      const reconnect = !connected && status === "SUBSCRIBED";
      connected = status === "SUBSCRIBED";
      if (reconnect && Date.now() - lastSync.current > 10000) load();
    });
    function reconcile() {
      if (
        !document.hidden &&
        Date.now() - lastSync.current > (connected ? 240000 : 30000)
      )
        load();
    }
    const timer = setInterval(reconcile, 45000);
    document.addEventListener("visibilitychange", reconcile);
    window.addEventListener("online", reconcile);
    return () => {
      disposed = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", reconcile);
      window.removeEventListener("online", reconcile);
      db!.removeChannel(channel);
    };
  }, [uid]);
  useEffect(() => {
    const lock = !!modal || (mobile && !fold);
    if (lock) document.documentElement.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = "";
    };
  }, [modal, mobile, fold]);
  useEffect(() => {
    if (ready && !db)
      try {
        localStorage.club = JSON.stringify(s);
      } catch {
        warn("Browser storage is full. Changes may not persist.");
      }
  }, [s, ready]);
  useEffect(() => {
    pinned.current = true;
    attach(undefined);
    setAttachmentRoom("");
  }, [roomKey]);
  useEffect(() => {
    const el = scroll.current;
    if (!el) return;
    const last = s.posts.at(-1);
    if (pinned.current || (last?.owner === uid && last?.room === roomKey))
      el.scrollTop = el.scrollHeight;
  }, [roomKey, s.posts, uid]);
  useEffect(() => {
    if (!me?.active) call?.disconnect();
  }, [me?.active, call]);
  async function run(fn: () => Promise<any>) {
    lock(true);
    warn("");
    try {
      await fn();
    } catch (e: any) {
      warn(e.message || String(e));
    } finally {
      lock(false);
    }
  }
  async function save(t: string, row: Row, id?: string, remove = false) {
    if (db) {
      const q = db.from("club_" + t);
      const { data: written, error } = await (
        remove
          ? q.delete().eq("id", id)
          : id
            ? q.update(row).eq("id", id)
            : q.insert(row)
      )
        .select()
        .single();
      if (error) throw error;
      if (t === "rooms" && !remove) choose(written.id);
      version.current++;
      set((prev) => changed(prev, t, written, remove));
    } else {
      const newId = crypto.randomUUID();
      if (t === "rooms" && !id) choose(newId);
      set((prev) => ({
        ...prev,
        [t]: id
          ? remove
            ? prev[t].filter((x) => x.id !== id)
            : prev[t].map((x) => (x.id === id ? { ...x, ...row } : x))
          : [
              ...prev[t],
              {
                owner: uid,
                id: newId,
                created: new Date().toISOString(),
                ...row,
              },
            ],
      }));
    }
  }
  async function toggleTask(task: Row) {
    const data = { ...task.data, done: !task.data.done };
    if (db) set((prev) => changed(prev, "items", { ...task, data }));
    try {
      await save("items", { data }, task.id);
    } catch (err) {
      set((prev) => changed(prev, "items", task));
      throw err;
    }
  }
  function navigate(p: string) {
    filterTasks("All");
    go(p);
    open("");
    choose("");
    warn("");
    if (innerWidth < 800) toggle(true);
    window.scrollTo(0, 0);
  }
  function change(kind: string, i?: Row) {
    draft(
      i || { data: { date: kind === "Tasks" && home ? today : dateKey(day) } },
    );
    open(kind);
  }
  const today = dateKey(now),
    selected = dateKey(day),
    home = page === "Home",
    tasks = items("Tasks")
      .filter(
        (i) => page === "Tasks" || i.data.date === (home ? today : selected),
      )
      .sort((a, b) => Number(!!a.data.done) - Number(!!b.data.done)),
    events = items("Calendar")
      .filter((i) => i.data.date === selected)
      .sort((a, b) => a.data.time.localeCompare(b.data.time));
  const alerts = s.posts.filter((i) => i.owner !== uid && i.created > seen),
    requests = s.friends.filter((f) => f.target === uid && !f.accepted);
  const avatar = <Avatar db={db} person={me} />;
  const allowedPage = (p: string) =>
    p === "Admin"
      ? !!me?.admin
      : p === "Gallery"
        ? !!(db && me?.gallery_owner)
        : true;
  async function moderate(id: string, operation: string) {
    if (db) {
      const { error } = await db.rpc("club_moderate", {
        member_id: id,
        operation,
      });
      if (error) throw error;
      await refresh(true);
    } else
      await save(
        "people",
        { active: operation === "unban" },
        id,
        operation === "remove",
      );
    warn(
      operation === "remove"
        ? "Membership removed"
        : operation === "ban"
          ? "Member banned"
          : "Member restored",
    );
  }
  function theme(d: boolean) {
    setDark(d);
    localStorage.theme = d ? "dark" : "light";
  }
  const appearance = (
    <Appearance
      tone={tone}
      dark={dark}
      theme={theme}
      choose={(k) => {
        setTone(k);
        localStorage.clubPalette = k;
      }}
    />
  );
  const logo = (
    <div className="logo">
      <svg viewBox="0 0 38 32" width="36" fill="currentColor">
        <path d="M0 29 12 3h7L7 29zm11 0L23 3h7L18 29zm11 0 8-17 4 8-4 9z" />
      </svg>
      CLUB 19
    </div>
  );
  const signout = async () => {
    call?.disconnect();
    if (db) await disconnectPush(db).catch(() => {});
    db?.auth.signOut();
    navigate("Home");
  };
  const notice = error && (
    <button className="notice" onClick={() => warn("")}>
      {error} ×
    </button>
  );
  if (!ready || !me?.active)
    return (
      <main style={colors(tone, dark)} className={dark ? "gate dark" : "gate"}>
        {notice}

        <form
          className="card stack"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget),
              email = String(f.get("email")),
              password = String(f.get("password"));
            run(async () => {
              if (uid) {
                const { error } = await db!.rpc("join_club", {
                  nickname: f.get("name"),
                });
                if (error) throw error;
                history.replaceState(null, "", "/");
                await refresh(true);
                navigate("Settings");
              } else {
                const { error } = register
                  ? await db!.auth.signUp({
                      email,
                      password,
                      options: { emailRedirectTo: location.origin },
                    })
                  : await db!.auth.signInWithPassword({ email, password });
                if (error) throw error;
                if (register) {
                  signup(false);
                  warn(
                    "Confirm your email, then sign in and choose a display name.",
                  );
                }
              }
            });
          }}
        >
          {logo}
          {ready && (
            <>
              {me ? (
                <p>Membership suspended</p>
              ) : uid ? (
                <>
                  <h2>Choose your display name</h2>
                  <input
                    maxLength={64}
                    required
                    name="name"
                    placeholder="Display name"
                  />
                  <B disabled={busy}>Join CLUB 19</B>
                </>
              ) : (
                <>
                  <div className="gateIntro">
                    <h2>{register ? "Create account" : "Welcome back"}</h2>
                    <p>
                      {register
                        ? "Use your email to join CLUB 19."
                        : "Sign in to your workspace."}
                    </p>
                  </div>
                  <input
                    required
                    name="email"
                    type="email"
                    placeholder="Email"
                  />
                  <input
                    required
                    minLength={8}
                    type="password"
                    name="password"
                    placeholder="Password"
                  />
                  <B disabled={busy}>{register ? "Register" : "Sign in"}</B>
                  <button type="button" onClick={() => signup(!register)}>
                    {register ? "Sign in" : "Register"}
                  </button>
                </>
              )}
              {uid && (
                <button type="button" onClick={signout}>
                  Sign out
                </button>
              )}
            </>
          )}
        </form>
      </main>
    );
  function heading(label: string, kind: string, Icon: any) {
    return (
      <div className="heading">
        <Icon />
        <h2>{label}</h2>
        {home && (
          <button className="link" onClick={() => navigate(kind)}>
            View all <ChevronRight />
          </button>
        )}
        <button
          className="add"
          aria-label={"Add " + kind}
          onClick={() => change(kind)}
        >
          <Plus />
        </button>
      </div>
    );
  }
  const doneCount = tasks.filter((i) => i.data.done).length;
  const taskViews: Record<string, Row[]> = {
    All: tasks,
    Pending: tasks.filter((t) => !t.data.done),
    Overdue: tasks.filter((t) => !t.data.done && t.data.date < today),
    Completed: tasks.filter((t) => t.data.done),
  };
  const listed = home
    ? tasks.slice(0, 4)
    : page === "Tasks"
      ? taskViews[taskFilter]
      : tasks;
  const taskCard = (
    <section className="card">
      {heading(
        home ? "My tasks" : page === "Tasks" ? "All tasks" : "Tasks",
        "Tasks",
        SquareCheckBig,
      )}
      {tasks.length > 0 && (
        <div className="completion">
          <progress
            value={doneCount}
            max={tasks.length}
            aria-label="Completed tasks"
          />
          <small>
            {doneCount} of {tasks.length} done
          </small>
        </div>
      )}
      {page === "Tasks" && (
        <div className="filters">
          {Object.entries(taskViews).map(([label, rows]) => (
            <button
              key={label}
              aria-pressed={taskFilter === label}
              onClick={() => filterTasks(label)}
            >
              {label}
              <small>{rows.length}</small>
            </button>
          ))}
        </div>
      )}
      {listed.map((i) => (
        <div className="row task" key={i.id}>
          <button
            aria-label="Toggle task"
            className={"box " + (i.data.done ? "checked" : "")}
            disabled={busy}
            aria-pressed={!!i.data.done}
            onClick={() => run(() => toggleTask(i))}
          >
            {i.data.done && <Check />}
          </button>
          <button className="grow text-left" onClick={() => change("Tasks", i)}>
            {i.data.title}
          </button>
          {page === "Tasks" && <small>{i.data.date}</small>}
          <span className={"tag " + i.data.tag}>{i.data.tag}</span>
        </div>
      ))}
      {!listed.length && (
        <p>{tasks.length ? "No tasks in this view." : "No tasks scheduled."}</p>
      )}
      <button className="sub" onClick={() => change("Tasks")}>
        <Plus />
        Add task
      </button>
    </section>
  );
  const days = (n: number, d: Date) => (
    <div className="days">
      {Array.from({ length: n }, (_, i) => {
        const a = shift(d, i),
          k = dateKey(a);
        return (
          <button
            key={k}
            onClick={() => pick(a)}
            className={
              selected === k
                ? "chosen"
                : a.getMonth() !== day.getMonth()
                  ? "dim"
                  : ""
            }
          >
            {n === 7 && (
              <small>
                {a.toLocaleDateString("en-US", { weekday: "short" })}
              </small>
            )}
            <b>{a.getDate()}</b>
            {n !== 7 &&
              s.items.some((x) => x.data.date === k && x.kind !== "Notes") && (
                <i />
              )}
          </button>
        );
      })}
    </div>
  );
  const first = new Date(day.getFullYear(), day.getMonth(), 1);
  const schedule = (
    <section className="card agenda">
      {heading("Schedule", "Calendar", CalendarDays)}
      {!home && (
        <div className="row">
          <button onClick={() => pick(shift(first, -1))}>
            <ChevronLeft />
          </button>
          <b>{month(day)}</b>
          <button
            onClick={() =>
              pick(new Date(first.getFullYear(), first.getMonth() + 1, 1))
            }
          >
            <ChevronRight />
          </button>
          <button className="ml-auto" onClick={() => pick(now)}>
            Today
          </button>
        </div>
      )}
      {home ? (
        <>
          <div className="weekSwitch">
            <button
              aria-label="Previous week"
              onClick={() => pick(shift(day, -7))}
            >
              <ChevronLeft />
            </button>
            <button onClick={() => pick(now)}>{month(day)}</button>
            <button aria-label="Next week" onClick={() => pick(shift(day, 7))}>
              <ChevronRight />
            </button>
          </div>
          {days(7, shift(day, -day.getDay()))}
        </>
      ) : (
        <>
          <div className="days">
            {"Sun Mon Tue Wed Thu Fri Sat".split(" ").map((x) => (
              <small key={x}>{x}</small>
            ))}
          </div>
          {days(42, shift(first, -first.getDay()))}
        </>
      )}
      {events.map((i, j) => (
        <button
          key={i.id}
          className={"event c" + (j % 3)}
          onClick={() => change("Calendar", i)}
        >
          <small>{clock(i.data.time)}</small>
          <b>{i.data.title}</b>
          <small>{clock(i.data.end)}</small>
        </button>
      ))}
      {!events.length && (
        <button className="emptyAgenda" onClick={() => change("Calendar")}>
          <CalendarPlus />
          <span>
            No events scheduled
            <small>
              Add an event for{" "}
              {day.toLocaleDateString(undefined, {
                month: "short",
                day: "numeric",
              })}
            </small>
          </span>
        </button>
      )}
    </section>
  );
  const newsroom = me?.active ? (
    <NewsroomView
      key={uid}
      home={home}
      local={!db}
      now={now}
      token={token}
      items={s.items}
      busy={busy}
      view={() => navigate("Newsroom")}
      save={(row, id, remove) => run(() => save("items", row, id, remove))}
    />
  ) : null;
  const current = activeRoom;
  async function join() {
    const r = await fetch("/api", {
      method: "POST",
      headers,
      body: JSON.stringify({ id: current.id }),
    });
    const data = await r.json();
    if (!r.ok) throw Error(data.message);
    const { Room, RoomEvent } = await import("livekit-client");
    const live = new Room();
    live
      .on(RoomEvent.TrackSubscribed, (t) => {
        if (t.kind === "audio") document.body.appendChild(t.attach());
      })
      .on(RoomEvent.TrackUnsubscribed, (t) =>
        t.detach().forEach((e) => e.remove()),
      )
      .on(RoomEvent.Disconnected, () => connect(null));
    try {
      await live.connect(data.url, data.token);
      await live.localParticipant.setMicrophoneEnabled(true);
      connect(live);
      mute(false);
      await save("posts", { room: current.id, body: "Joined a voice call" });
    } catch (e) {
      live.disconnect();
      throw e;
    }
  }
  function peer(r: Row) {
    if (!r.server && r.members?.length === 2)
      return r.members.find((id: string) => id !== uid);
  }
  function roomTitle(r: Row) {
    const id = peer(r);
    return id ? name(id) : r.name;
  }
  function startChat(ids: string[], title?: string) {
    run(async () => {
      const existing =
        ids.length === 1 && rooms.find((r) => peer(r) === ids[0]);
      if (existing) choose(existing.id);
      else
        await save("rooms", {
          name:
            title ||
            (ids.length === 1
              ? "Direct message"
              : [uid, ...ids].map(name).join(", ")),
          server: null,
          voice: false,
          members: [uid, ...ids],
        });
      open("");
    });
  }
  const lastPost = new Map<string, Row>();
  if (chatPage) for (const post of s.posts) lastPost.set(post.room, post);
  function channels(admin = false) {
    return (
      <div className="stack">
        {(admin ? s.rooms.filter((r) => r.server) : rooms).map((r) => (
          <div className="row" key={r.id}>
            <button
              className="roomChoice"
              aria-pressed={!admin && current?.id === r.id}
              onClick={() => {
                if (admin) navigate("Communities");
                choose(r.id);
              }}
            >
              {peer(r) ? (
                <Avatar db={db} person={peopleById.get(peer(r))} />
              ) : r.voice ? (
                <Volume2 />
              ) : r.server ? (
                <Hash />
              ) : (
                <Users />
              )}
              <span>
                {r.server && r.server + " / "}
                {roomTitle(r)}
                {!admin && lastPost.has(r.id) && (
                  <small>
                    {lastPost.get(r.id)?.body?.slice(0, 90) || "Attachment"}
                  </small>
                )}
              </span>
            </button>
            {admin && (
              <button
                className="ml-auto"
                onClick={() =>
                  confirm("Delete channel and messages?") &&
                  run(() => save("rooms", {}, r.id, true))
                }
              >
                <Trash2 />
              </button>
            )}
          </div>
        ))}
      </div>
    );
  }
  const chat = (
    <div className="columns conversation">
      <section className="card stack">
        {page === "Messages" ? (
          s.people.some((p) => p.active && p.id !== uid) ? (
            <B onClick={() => open("New conversation")}>New conversation</B>
          ) : (
            <p>
              {db
                ? "Share the CLUB 19 link to start a conversation."
                : "Connect Supabase to message other members."}
            </p>
          )
        ) : (
          me.admin && <B onClick={() => open("New channel")}>New channel</B>
        )}
        {channels()}
      </section>
      {current && (
        <section className="card stack thread">
          <div className="heading">
            {peer(current) && (
              <Avatar db={db} person={peopleById.get(peer(current))} />
            )}
            <h2>{roomTitle(current)}</h2>
            {db && !call && (
              <B disabled={busy} onClick={() => run(join)}>
                <Phone />
                Join voice
              </B>
            )}
          </div>
          <div
            ref={scroll}
            className="messages"
            onScroll={(e) => {
              const el = e.currentTarget;
              pinned.current =
                el.scrollHeight - el.scrollTop - el.clientHeight < 70;
            }}
          >
            {!lastPost.has(current.id) && (
              <p className="emptyThread">
                Start the conversation in {roomTitle(current)}.
              </p>
            )}
            {s.posts
              .filter((p) => p.room === current.id)
              .map((p, index, posts) => {
                const mine = p.owner === uid,
                  at = new Date(p.created),
                  previous = posts[index - 1],
                  before = previous && new Date(previous.created);
                const newDay =
                  !before || before.toDateString() !== at.toDateString();
                const grouped =
                  !newDay &&
                  previous.owner === p.owner &&
                  at.getTime() - before.getTime() < 300000;
                return (
                  <div
                    key={p.id}
                    className={[
                      "chatLine",
                      mine ? "outgoing" : "incoming",
                      grouped ? "continued" : "",
                    ].join(" ")}
                  >
                    {newDay && (
                      <div className="chatDate">
                        {at.toDateString() === now.toDateString()
                          ? "Today"
                          : at.toLocaleDateString(undefined, {
                              dateStyle: "medium",
                            })}
                      </div>
                    )}
                    <div className="chatGroup">
                      {!mine && !grouped && (
                        <Avatar db={db} person={peopleById.get(p.owner)} />
                      )}
                      <div className="chatBubble">
                        {!mine && !grouped && <b>{name(p.owner)}</b>}
                        {p.body && <span dir="auto">{p.body}</span>}
                        {p.attachment &&
                          (isPhoto(p.attachment) ? (
                            <ChatPhoto
                              db={db}
                              path={p.attachment}
                              key={p.attachment}
                            />
                          ) : (
                            <button
                              onClick={() =>
                                run(async () => {
                                  const { data, error } = await db!.storage
                                    .from("club19")
                                    .createSignedUrl(p.attachment, 60, {
                                      download: true,
                                    });
                                  if (error) throw error;
                                  location.assign(data.signedUrl);
                                })
                              }
                            >
                              <Paperclip />
                              <span>{p.attachment.split("/").pop()}</span>
                            </button>
                          ))}

                        <time
                          dateTime={p.created}
                          title={at.toLocaleString()}
                          aria-label={
                            (mine ? "You" : name(p.owner)) +
                            ", " +
                            at.toLocaleString()
                          }
                        >
                          {at.toLocaleTimeString(undefined, {
                            hour: "numeric",
                            minute: "2-digit",
                          })}
                        </time>
                      </div>
                    </div>
                  </div>
                );
              })}
          </div>
          {file && attachmentRoom === current.id && (
            <div className="pendingFile">
              {isPhoto(file.name) ? <DraftPhoto file={file} /> : <Paperclip />}
              <span>{file.name}</span>
              <button
                aria-label="Remove attachment"
                onClick={() => attach(undefined)}
                disabled={busy}
              >
                <X />
              </button>
            </div>
          )}
          <form
            key={current.id}
            className="row composer"
            onSubmit={(e) => {
              e.preventDefault();
              const f = e.currentTarget,
                body = String(new FormData(f).get("body")).trim();
              if (busy || (!body && !(file && attachmentRoom === current.id)))
                return;
              run(async () => {
                let attachment;
                if (file && attachmentRoom === current.id) {
                  if (file.size > 15728640)
                    throw Error("Choose a file under 15 MiB.");
                  attachment =
                    current.id +
                    "/" +
                    crypto.randomUUID() +
                    "/" +
                    file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
                  const { error } = await db!.storage
                    .from("club19")
                    .upload(attachment, file);
                  if (error) throw error;
                }
                await save("posts", { body, attachment, room: current.id });
                f.reset();
                attach(undefined);
              });
            }}
          >
            {db && (
              <label className="cursor-pointer">
                <Paperclip />
                <input
                  hidden
                  type="file"
                  disabled={busy}
                  aria-label="Attach photo or file"
                  onChange={(e) => {
                    const selected = e.target.files?.[0];
                    e.target.value = "";
                    if (!selected) return;
                    attach(undefined);
                    const input = e.target;
                    run(async () => {
                      const prepared = await prepare(selected);
                      if (input.isConnected) {
                        attach(prepared);
                        setAttachmentRoom(current.id);
                      }
                    });
                  }}
                />
              </label>
            )}
            <input
              readOnly={busy}
              enterKeyHint="send"
              name="body"
              placeholder="Message…"
            />
            <B
              aria-label="Send message"
              onPointerDown={(e) => e.preventDefault()}
              disabled={busy}
            >
              <Send />
            </B>
          </form>
        </section>
      )}
    </div>
  );
  const members = () => (
    <section className="card stack">
      <h2>Members</h2>
      {s.people
        .filter((p) => p.id !== uid && p.active)
        .map((p) => {
          const f = s.friends.find(
            (x) => x.owner === p.id || x.target === p.id,
          );
          return (
            <div className="row" key={p.id}>
              <Avatar db={db} person={p} />
              <div className="identity">
                <b>{p.name}</b>
                <small>{p.bio}</small>
              </div>
              {f && !f.accepted && f.target === uid && (
                <B
                  onClick={() =>
                    run(() => save("friends", { accepted: true }, f.id))
                  }
                >
                  Accept
                </B>
              )}
              <B
                variant="outline"
                onClick={() =>
                  run(() => save("friends", { target: p.id }, f?.id, !!f))
                }
              >
                {!f
                  ? "Add friend"
                  : f.accepted
                    ? "Unfriend"
                    : f.target === uid
                      ? "Decline"
                      : "Cancel request"}
              </B>
            </div>
          );
        })}
      {s.people.length === 1 && <p>No other members yet.</p>}
    </section>
  );
  const themeButton = (
    <button
      aria-label="Toggle theme"
      onClick={() => {
        theme(!dark);
      }}
    >
      {dark ? <Moon /> : <Sun />}
    </button>
  );
  const headingDate = now.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
  function submit(f: FormData) {
    const v = Object.fromEntries(f) as Row;
    run(async () => {
      if (["Tasks", "Notes", "Calendar"].includes(modal)) {
        if (modal === "Notes")
          v.body = DOMPurify.sanitize(editor.current!.innerHTML);
        if (modal === "Calendar" && v.end <= v.time)
          throw Error("End time must follow start time.");
        await save(
          "items",
          { kind: modal, data: { ...edit.data, ...v } },
          edit.id,
        );
      }
      if (modal === "New channel") {
        const members = [uid, ...f.getAll("member")];
        if (!v.server && members.length < 2) throw Error("Choose a member");
        await save("rooms", {
          name: v.name,
          server: v.server || null,
          voice: !!v.voice,
          members,
        });
      }
      open("");
    });
  }
  const d = edit.data || {};
  return (
    <div
      style={colors(tone, dark)}
      data-page={page}
      className={(dark ? "dark " : "") + (fold ? "fold " : "") + "shell"}
    >
      {notice}

      {updates.popup &&
        !modal &&
        (!mobile || fold) &&
        page !== "Updates Center" && (
          <UpdateToast
            key={updates.items[0].id}
            title={updates.items[0].title}
            visit={() => navigate("Updates Center")}
            dismiss={updates.dismiss}
          />
        )}
      {!fold && <div className="shade" onClick={() => toggle(true)} />}
      <aside inert={fold || !!modal}>
        {logo}
        {Object.entries(nav).map(([p, Icon], i) =>
          !allowedPage(p) ? null : (
            <div
              key={p}
              className={
                p === "Admin" || (p === "Settings" && !me.admin)
                  ? "mt-auto"
                  : ""
              }
            >
              {(i === 0 || i === 5) && <h4>{i ? "Connect" : "Workspace"}</h4>}
              <button
                className={page === p ? "active" : ""}
                onClick={() => navigate(p)}
              >
                <Icon />
                {p}
                {p === "Updates Center" && updates.unread && (
                  <span className="releaseDot" aria-label="Unread updates" />
                )}
                {p === "Friends" && !!requests.length && (
                  <small>{requests.length}</small>
                )}
              </button>
            </div>
          ),
        )}
        <button className="profile" onClick={() => navigate("Settings")}>
          {avatar}
          <div>
            {me.name}
            <small>{me.admin ? "Administrator" : "Member"}</small>
          </div>
          <ChevronRight className="ml-auto" />
        </button>
      </aside>
      <main inert={!!modal || (mobile && !fold)}>
        <header>
          <button
            aria-label="Toggle sidebar"
            aria-expanded={!fold}
            onClick={() => toggle(!fold)}
          >
            <PanelLeft />
          </button>
          <i />
          <span className="pageLabel">{home ? "Dashboard" : "Workspace"}</span>
          <button
            aria-label="Search"
            className="search"
            onClick={() => open("Search")}
          >
            <Search /> <span>Search anything...</span>
            <kbd>⌘ K</kbd>
          </button>
          <button
            className="paint"
            aria-label="Appearance"
            onClick={() => open("Appearance")}
          >
            <Paint />
          </button>
          {themeButton}
          <button
            aria-label="Notifications"
            className="relative"
            onClick={() => open("Notifications")}
          >
            <Bell />
            {(updates.unread || !!(alerts.length + requests.length)) && <i />}
          </button>
          <button
            aria-label="Edit profile"
            onClick={() => navigate("Settings")}
          >
            {avatar}
          </button>
        </header>
        <div className="content">
          {home ? (
            <>
              <div className="dayPlan">
                <section
                  className="hero"
                  style={{
                    backgroundImage:
                      "linear-gradient(100deg,#03101dd4,transparent 86%),linear-gradient(0deg,#03111c77,transparent 70%),url(/" +
                      photos[pic][0] +
                      (mobile ? "-sm.webp)" : ".webp)"),
                  }}
                >
                  <div>
                    <div className="date">
                      <CalendarDays />
                      {headingDate}
                    </div>
                    <h1>
                      Good{" "}
                      {now.getHours() < 12
                        ? "Morning"
                        : now.getHours() < 18
                          ? "Afternoon"
                          : "Evening"}
                      , <em>{me.name.split(" ")[0]}</em>
                    </h1>
                    <div className="quickCreate">
                      <button onClick={() => change("Tasks")}>
                        <ListPlus />
                        New task
                      </button>
                      <button onClick={() => change("Notes")}>
                        <PenLine />
                        New note
                      </button>
                      <button onClick={() => change("Calendar")}>
                        <CalendarPlus />
                        Event
                      </button>
                    </div>
                  </div>
                  <div className="location">
                    <MapPin />
                    {photos[pic][1]}
                  </div>
                  <div className="arrows">
                    <div className="sceneSteps">
                      {photos.map(([id, location], index) => (
                        <button
                          key={id}
                          aria-label={"Show " + location}
                          aria-pressed={pic === index}
                          onClick={() => slide(index)}
                        />
                      ))}
                    </div>
                    {[ChevronLeft, ChevronRight].map((I, i) => (
                      <button
                        key={i}
                        aria-label={i ? "Next photo" : "Previous photo"}
                        onClick={() => slide((pic + (i ? 1 : 3)) % 4)}
                      >
                        <I />
                      </button>
                    ))}
                  </div>
                </section>
                {taskCard}
                <div className="agendaRail">
                  {schedule}
                  {items("Notes").length > 0 && (
                    <section className="recent">
                      <div className="heading">
                        <FileText />
                        <h2>Recent notes</h2>
                        <button
                          className="link"
                          onClick={() => navigate("Notes")}
                        >
                          View all <ChevronRight />
                        </button>
                      </div>
                      <div>
                        {items("Notes")
                          .slice()
                          .sort((a, b) =>
                            String(b.created || "").localeCompare(
                              a.created || "",
                            ),
                          )
                          .slice(0, 3)
                          .map((n) => (
                            <button
                              key={n.id}
                              onClick={() => change("Notes", n)}
                            >
                              <span>
                                <FileText />
                              </span>
                              <div>
                                <strong>{n.data.title}</strong>
                                <small>{n.data.folder || "Personal"}</small>
                              </div>
                              <ArrowUpRight />
                            </button>
                          ))}
                      </div>
                    </section>
                  )}
                </div>
              </div>
              {newsroom}
            </>
          ) : (
            <div className="pageTitle">
              <span>
                {(() => {
                  const Icon = nav[page as keyof typeof nav];
                  return Icon ? <Icon /> : null;
                })()}
              </span>
              <h1>{page === "Admin" ? "Admin dashboard" : page}</h1>
            </div>
          )}
          {page === "Updates Center" && <Updates items={updates.items} />}
          {page === "Tasks" && taskCard}
          {page === "Calendar" && (
            <div className="columns">
              {schedule}
              {taskCard}
            </div>
          )}
          {page === "Newsroom" && newsroom}
          {page === "Notes" && (
            <section className="card stack">
              {heading("Pages", "Notes", FileText)}
              <div className="row flex-wrap">
                {[
                  "All",
                  ...new Set(
                    items("Notes")
                      .map((i) => i.data.folder)
                      .filter(Boolean),
                  ),
                ].map((x) => (
                  <B
                    key={x}
                    variant={folder === x ? "default" : "outline"}
                    onClick={() => group(x)}
                  >
                    {x}
                  </B>
                ))}
              </div>
              <div className="noteGrid">
                {items("Notes")
                  .filter((i) => folder === "All" || i.data.folder === folder)
                  .map((i) => (
                    <button
                      key={i.id}
                      className="row noteEntry"
                      onClick={() => change("Notes", i)}
                    >
                      <span>
                        <FileText />
                        {i.data.folder || "Personal"}
                      </span>
                      <strong>{i.data.title}</strong>
                      <small>
                        {DOMPurify.sanitize(String(i.data.body || ""), {
                          RETURN_DOM: true,
                        })?.textContent?.slice(0, 180) || "Empty page"}
                      </small>
                    </button>
                  ))}
                <button className="createNote" onClick={() => change("Notes")}>
                  <Plus />
                  New page
                </button>
              </div>
            </section>
          )}
          {["Communities", "Messages"].includes(page) && chat}
          {page === "Friends" && members()}
          {page === "Admin" && me.admin && (
            <>
              <AdminPanel
                db={db}
                s={s}
                uid={uid}
                run={run}
                busy={busy}
                update={(id, fields) => save("people", fields, id)}
                moderate={moderate}
                profile={() => navigate("Settings")}
              />
              <section className="card stack">
                <h2>Communities</h2>
                <B onClick={() => open("New channel")}>
                  Create community or channel
                </B>
                {channels(true)}
              </section>
            </>
          )}
          {page === "Settings" && (
            <>
              <section className="card stack">
                <h2>Appearance</h2>
                {appearance}
              </section>
              {db && <Reminders db={db} />}
              <Profile
                key={uid}
                person={me}
                db={db}
                run={run}
                busy={busy}
                save={(fields) => save("people", fields, uid)}
              />
              <section className="card stack">
                {me.admin && (
                  <button onClick={() => navigate("Admin")}>
                    <Shield />
                    Admin dashboard
                  </button>
                )}
                {db && me.gallery_owner && (
                  <button onClick={() => navigate("Gallery")}>
                    <Images />
                    Private gallery
                  </button>
                )}
                {db ? (
                  <button onClick={signout}>
                    <LogOut />
                    Sign out
                  </button>
                ) : (
                  <p>Local workspace · Stored in this browser.</p>
                )}
              </section>
            </>
          )}
          {page === "Gallery" && db && me.gallery_owner && (
            <Gallery db={db} id={uid} key={uid} />
          )}
        </div>
      </main>
      {mobile && fold && !modal && (
        <nav className="mobileNav" aria-label="Quick navigation">
          {(["Home", "Notes", "Tasks", "Messages", "Newsroom"] as const).map(
            (p) => {
              const Icon = nav[p];
              return (
                <button
                  key={p}
                  aria-current={page === p ? "page" : undefined}
                  onClick={() => navigate(p)}
                >
                  <Icon />
                  {p}
                </button>
              );
            },
          )}
        </nav>
      )}
      {call && (
        <div className="call">
          <button
            onClick={() =>
              run(async () => {
                await call.localParticipant.setMicrophoneEnabled(muted);
                mute(!muted);
              })
            }
          >
            {muted ? <MicOff /> : <Mic />}
          </button>
          <button onClick={() => call.disconnect()}>Leave call</button>
        </div>
      )}
      {modal && (
        <div
          className="overlay"
          role="dialog"
          aria-modal="true"
          aria-label={modal}
          onMouseDown={(e) => e.target === e.currentTarget && open("")}
        >
          <form
            className="card stack"
            onSubmit={(e) => {
              e.preventDefault();
              if (modal !== "New conversation")
                submit(new FormData(e.currentTarget));
            }}
          >
            <div className="heading">
              <h2>
                {["Notes", "Calendar", "Tasks"].includes(modal)
                  ? (edit.id ? "Edit " : "New ") +
                    (
                      { Tasks: "task", Notes: "page", Calendar: "event" } as Row
                    )[modal]
                  : modal}
              </h2>
              <button
                type="button"
                aria-label="Close dialog"
                onClick={() => open("")}
              >
                <X />
              </button>
            </div>
            {modal === "New conversation" ? (
              <ConversationPicker
                db={db}
                people={s.people.filter((p) => p.id !== uid && p.active)}
                busy={busy}
                start={startChat}
              />
            ) : modal === "Appearance" ? (
              appearance
            ) : modal === "Search" ? (
              <>
                <input
                  autoFocus
                  value={query}
                  onChange={(e) => search(e.target.value)}
                  placeholder="Search pages, tasks, messages…"
                />
                {[
                  ...Object.keys(nav)
                    .filter(allowedPage)
                    .map((p) => ({ label: p, action: () => navigate(p) })),
                  ...s.items
                    .filter((i) => i.kind !== "NewsPreferences")
                    .map((i) => ({
                      label: i.data.title,
                      action: () =>
                        i.kind === "Bookmarks"
                          ? navigate("Newsroom")
                          : change(i.kind, i),
                    })),
                  ...s.posts.map((p) => ({
                    label: p.body,
                    action: () => {
                      navigate(
                        s.rooms.find((r) => r.id === p.room)?.server
                          ? "Communities"
                          : "Messages",
                      );
                      choose(p.room);
                    },
                  })),
                ]
                  .filter((i) =>
                    i.label?.toLowerCase().includes(query.toLowerCase()),
                  )
                  .map((i, j) => (
                    <button type="button" key={j} onClick={i.action}>
                      {i.label}
                    </button>
                  ))}
              </>
            ) : modal === "Notifications" ? (
              <>
                {db && (
                  <button type="button" onClick={() => navigate("Settings")}>
                    <Bell />
                    Task reminder settings
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => navigate("Updates Center")}
                >
                  <Sparkles />
                  Updates Center{" "}
                  {updates.unread && <span className="releaseDot" />}
                </button>
                {alerts.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      navigate(
                        s.rooms.find((r) => r.id === p.room)?.server
                          ? "Communities"
                          : "Messages",
                      );
                      choose(p.room);
                    }}
                  >
                    {name(p.owner)} · {p.body || "Attachment"}
                  </button>
                ))}
                {requests.map((p) => (
                  <button
                    type="button"
                    key={p.id}
                    onClick={() => navigate("Friends")}
                  >
                    {name(p.owner)} sent a friend request
                  </button>
                ))}
                {alerts.length ? (
                  <B
                    type="button"
                    onClick={() =>
                      read(
                        (localStorage["seen" + uid] = new Date().toISOString()),
                      )
                    }
                  >
                    Mark messages read
                  </B>
                ) : (
                  !requests.length && <p>You're all caught up.</p>
                )}
              </>
            ) : (
              <>
                {modal === "New channel" ? (
                  <>
                    <input required name="name" placeholder="Channel name" />
                    <input
                      required
                      name="server"
                      placeholder="Community name"
                      list="servers"
                    />
                    <datalist id="servers">
                      {s.rooms.map((r) => (
                        <option key={r.id}>{r.server}</option>
                      ))}
                    </datalist>
                    <label>
                      <input name="voice" type="checkbox" /> Voice room
                    </label>
                  </>
                ) : (
                  <>
                    <input
                      autoFocus
                      name="title"
                      required
                      defaultValue={d.title}
                      placeholder="Title"
                    />
                    {modal === "Notes" ? (
                      <>
                        <input
                          name="folder"
                          defaultValue={
                            d.folder || (folder === "All" ? "" : folder)
                          }
                          placeholder="Folder"
                        />
                        <div className="row">
                          {[
                            "bold",
                            "italic",
                            "underline",
                            "insertUnorderedList",
                          ].map((c) => (
                            <button
                              type="button"
                              key={c}
                              onPointerDown={(e) => e.preventDefault()}
                              onClick={() => {
                                editor.current?.focus();
                                document.execCommand(c);
                              }}
                            >
                              {c.startsWith("insert") ? "• List" : c}
                            </button>
                          ))}
                        </div>
                        <div
                          className="editor"
                          ref={editor}
                          contentEditable
                          suppressContentEditableWarning
                          dangerouslySetInnerHTML={{
                            __html: DOMPurify.sanitize(d.body || ""),
                          }}
                        />
                      </>
                    ) : (
                      <>
                        <input
                          required
                          type="date"
                          name="date"
                          defaultValue={d.date}
                        />
                        {modal === "Tasks" ? (
                          <select name="tag" defaultValue={d.tag}>
                            {["Design", "Product", "Work", "Personal"].map(
                              (x) => (
                                <option key={x}>{x}</option>
                              ),
                            )}
                          </select>
                        ) : (
                          <>
                            Start
                            <input
                              required
                              type="time"
                              name="time"
                              defaultValue={d.time}
                            />
                            End
                            <input
                              required
                              type="time"
                              name="end"
                              defaultValue={d.end}
                            />
                          </>
                        )}
                      </>
                    )}
                    {edit.id && (
                      <button
                        type="button"
                        onClick={() =>
                          run(async () => {
                            await save("items", {}, edit.id, true);
                            open("");
                          })
                        }
                      >
                        <Trash2 />
                        Delete
                      </button>
                    )}
                  </>
                )}
                <B disabled={busy}>Save</B>
              </>
            )}
          </form>
        </div>
      )}
    </div>
  );
}
