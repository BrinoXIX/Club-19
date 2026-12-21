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
  const [enabled, save] = useState(false),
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
        save(hr != null);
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
        save(false);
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
      if (sub && !enabled) {
        await sub.unsubscribe();
        sub = null;
      }
      sub ??= await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: key,
      });
      // Zero registers this device using the existing subscription RPC.
      await device(db, sub, 0);
      save(true);
      say("Reminders enabled on this device.");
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
        Get a reminder every 20 minutes, including overnight, while tasks are
        due today or overdue. On iPhone or iPad, add CLUB 19 to your Home Screen
        and open it there first.
      </p>
      {!supported ? (
        <p>Push notifications are unavailable in this browser.</p>
      ) : (
        <>
          {!enabled ? (
            <button
              className="primary"
              disabled={busy}
              onClick={() => change()}
            >
              Enable notifications
            </button>
          ) : (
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
