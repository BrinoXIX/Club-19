import { rss } from "../rss";
import { createClient } from "@supabase/supabase-js";
import { AccessToken } from "livekit-server-sdk";
const error = (message: string, status = 403) =>
  Response.json({ message }, { status });
async function authorize(req: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
    key = process.env.NEXT_PUBLIC_SUPABASE_KEY;
  if (!url || !key) return;
  const db = createClient(url, key, {
    global: {
      headers: { Authorization: req.headers.get("authorization") || "" },
    },
  });
  const { data } = await db
    .from("club_people")
    .select()
    .eq("active", true)
    .limit(1);
  if (data?.length) return db;
}
export async function GET(req: Request) {
  if (process.env.NEXT_PUBLIC_SUPABASE_URL && !(await authorize(req)))
    return error("Membership required");
  const key = process.env.NEWSDATA_KEY,
    category = new URL(req.url).searchParams.get("category");
  if (!category || !["World", "Gaming", "Technology"].includes(category))
    return error("Select a category", 400);
  if (!key || !process.env.NEXT_PUBLIC_SUPABASE_URL) {
    try {
      return Response.json(await rss(category));
    } catch {
      return error("Feed unavailable", 503);
    }
  }
  const filter =
    category === "Gaming"
      ? "q=gaming"
      : category === "Technology"
        ? "category=technology"
        : "category=world";
  const res = await fetch(
    "https://newsdata.io/api/1/latest?language=en&" +
      filter +
      "&apikey=" +
      encodeURIComponent(key),
    { next: { revalidate: 900 } },
  );
  if (!res.ok) return error("News temporarily unavailable", 502);
  return Response.json(
    (await res.json()).results
      .filter((r: any) => /^https?:\/\//.test(r.link))
      .map((r: any) => ({
        title: r.title,
        link: r.link,
        image: r.image_url,
        description: r.description,
        category,
        source: r.source_id,
      })),
  );
}
export async function POST(req: Request) {
  const db = await authorize(req);
  if (!db) return error("Membership required");
  const {
    data: { user },
  } = await db.auth.getUser(req.headers.get("authorization")!.slice(7));
  const { data } = await db
    .from("club_rooms")
    .select()
    .eq("id", (await req.json()).id)
    .single();
  if (!user || !data) return error("Room unavailable");
  const {
    LIVEKIT_URL: url,
    LIVEKIT_API_KEY: rawKey,
    LIVEKIT_API_SECRET: secret,
  } = process.env;
  const key = rawKey
    ?.trim()
    .replace(/^LIVEKIT_API_KEY\s*=\s*/, "")
    .replace(/^["\x27]|["\x27]$/g, "")
    .trim();
  if (!url || !key || !secret)
    return error("Configure LiveKit to enable voice.", 503);
  const token = new AccessToken(key, secret, { identity: user.id, ttl: "5m" });
  token.addGrant({ room: data.id, roomJoin: true, canPublishSources: [2] });
  return Response.json({ url, token: await token.toJwt() });
}
