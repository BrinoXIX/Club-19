import * as push from "web-push";
import { createClient } from "@supabase/supabase-js";
export function GET() {
  return Response.json({ key: process.env.VAPID_publicKey });
}
export async function POST(req: Request) {
  const { ticket } = (await req.json().catch(() => null)) || {};
  const deny = () => new Response(null, { status: 403 });
  if (typeof ticket !== "string" || !/^[-a-f0-9]{36}$/.test(ticket))
    return deny();
  const db = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_KEY!,
  );
  const { data, error } = await db.rpc("claim_reminders", { token: ticket });
  if (error || !data?.length) return deny();
  push.setVapidDetails(
    "https://club19-workspace.vercel.app",
    process.env.VAPID_publicKey!,
    process.env.VAPID_privateKey!,
  );
  const results = await Promise.allSettled(
    data.map(
      async ({ sub, ack }: { sub: push.PushSubscription; ack: string }) => {
        try {
          const u = new URL(sub.endpoint);
          if (
            !sub.endpoint.startsWith("https://" + u.hostname + "/") ||
            u.protocol !== "https:" ||
            u.port ||
            u.username ||
            u.password ||
            !/^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*notify\.windows\.com)$/.test(
              u.hostname,
            )
          )
            throw Error();
          await push.sendNotification(sub, "tasks", {
            TTL: 1100,
            timeout: 8000,
          });
        } catch (e) {
          if ([410, 404].includes((e as { statusCode: number }).statusCode))
            await db.rpc("finish_reminder", { ack, expired: true });
          throw e;
        }
        await db.rpc("finish_reminder", { ack, expired: false });
      },
    ),
  );
  return Response.json({
    delivered: results.filter((x) => x.status === "fulfilled").length,
  });
}
