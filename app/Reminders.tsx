import { useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";

async function device(db: SupabaseClient, sub: PushSubscription, hr: number) {
  const { data, error } = await db.rpc("club_device", {
    sub: sub.toJSON(),
    tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
    hr,
  });
  if (error) throw error;
  return data;
}
export async function disconnectPush(db: SupabaseClient) {
  if (!navigator.serviceWorker) return;
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager?.getSubscription();
  if (sub) {
    await sub.unsubscribe();
    await device(db, sub, -1);
  }
}
export default function Reminders({ db }: { db: SupabaseClient }) {
  const [hour, setHour] = useState(9),
    [saved, save] = useState<number | null>(null),
    [busy, wait] = useState(true),
    [msg, say] = useState("");
  const supported =
    "PushManager" in window &&
    "Notification" in window &&
    !!navigator.serviceWorker;
  useEffect(() => {
    if (!supported) return;
    async function check() {
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        const hr = await device(db, sub, -2);
        if (hr != null) {
          save(hr);
          setHour(hr);
        }
      }
    }
    check()
      .catch(() => say("Could not check this device."))
      .finally(() => wait(false));
  }, [db, supported]);
  async function change(off = false) {
    wait(true);
    say("");
    try {
      if (off) {
        await disconnectPush(db);
        save(null);
        return;
      }
      if ((await Notification.requestPermission()) !== "granted") {
        say("Allow notifications in your browser or device settings first.");
        return;
      }
      await navigator.serviceWorker.register("/sw.js");
      const reg = await navigator.serviceWorker.ready;
      const { key } = await (await fetch("/api/reminders")).json();
      if (!key) throw Error();
      let sub = await reg.pushManager.getSubscription();
      if (sub && saved === null) {
        await sub.unsubscribe();
        sub = null;
      }
      sub ??= await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: key,
      });
      await device(db, sub, hour);
      save(hour);
      say("Schedule saved for this device.");
    } catch {
      say(
        "Could not change reminders. Check your connection and notification permissions, then try again.",
      );
    } finally {
      wait(false);
    }
  }
  return (
    <section className="card stack">
      <h2>Task reminders</h2>
      <p>
        One daily reminder for unfinished tasks due today or earlier. On iPhone
        or iPad, add CLUB 19 to your Home Screen and open it there first.
      </p>
      {!supported ? (
        <p>Push notifications are unavailable in this browser.</p>
      ) : (
        <>
          <label>
            Daily time · {Intl.DateTimeFormat().resolvedOptions().timeZone}
            <select
              className="block w-full mt-2"
              value={hour}
              onChange={(e) => {
                setHour(+e.target.value);
                say("");
              }}
            >
              {Array.from({ length: 24 }, (_, i) => (
                <option key={i} value={i}>
                  {String(i).padStart(2, "0")}:00
                </option>
              ))}
            </select>
          </label>
          <button
            className="primary"
            disabled={busy || saved === hour}
            onClick={() => change()}
          >
            {saved === null
              ? "Enable notifications"
              : saved === hour
                ? "Reminders on"
                : "Save reminder time"}
          </button>
          {saved !== null && (
            <button
              className="outlined"
              disabled={busy}
              onClick={() => change(true)}
            >
              Turn off reminders
            </button>
          )}
          <div role="status">{msg}</div>
        </>
      )}
    </section>
  );
}
