export const sources: Record<string, string[][]> = {
  World: [
    ["BBC News", "https://feeds.bbci.co.uk/news/world/rss.xml", "bbc.com"],
    [
      "The Guardian",
      "https://www.theguardian.com/world/rss",
      "theguardian.com",
    ],
    ["NPR", "https://feeds.npr.org/1004/rss.xml", "npr.org"],
  ],
  Technology: [
    ["TechCrunch", "https://techcrunch.com/feed/", "techcrunch.com"],
    ["The Verge", "https://www.theverge.com/rss/index.xml", "theverge.com"],
    [
      "Ars Technica",
      "https://feeds.arstechnica.com/arstechnica/index",
      "arstechnica.com",
    ],
    ["BBC News", "https://feeds.bbci.co.uk/news/technology/rss.xml", "bbc.com"],
  ],
  Gaming: [
    ["IGN", "https://feeds.ign.com/ign/games-all", "ign.com"],
    ["GameSpot", "https://www.gamespot.com/feeds/mashup/", "gamespot.com"],
    ["Eurogamer", "https://www.eurogamer.net/feed", "eurogamer.net"],
  ],
  AI: [
    [
      "MIT News",
      "https://news.mit.edu/rss/topic/artificial-intelligence2",
      "news.mit.edu",
    ],
    [
      "TechCrunch",
      "https://techcrunch.com/category/artificial-intelligence/feed/",
      "techcrunch.com",
    ],
    ["WIRED", "https://www.wired.com/feed/tag/ai/latest/rss", "wired.com"],
    [
      "The Guardian",
      "https://www.theguardian.com/technology/artificialintelligenceai/rss",
      "theguardian.com",
    ],
  ],
  Sports: [
    ["ESPN", "https://www.espn.com/espn/rss/news", "espn.com"],
    ["BBC Sport", "https://feeds.bbci.co.uk/sport/rss.xml", "bbc.com"],
    [
      "The Guardian",
      "https://www.theguardian.com/sport/rss",
      "theguardian.com",
    ],
  ],
};
import { XMLParser } from "fast-xml-parser";
type Story = {
  category: string;
  title: string;
  link: string;
  description: string;
  source: string;
  logo: string;
  image: string;
  originalImage?: string;
  published: number;
  breaking: boolean;
  coverage: number;
};
function safe(raw: unknown) {
  try {
    const u = new URL(String(raw));
    if (u.protocol !== "https:" || u.username || u.password) return "";
    return u.href;
  } catch {
    return "";
  }
}
function plain(raw: any) {
  return String(raw?.["#text"] ?? raw ?? "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}
export function parseFeed(
  xml: string,
  category: string,
  [source, , domain]: string[],
): Story[] {
  if (/<!DOCTYPE/i.test(xml) || xml.length > 2_000_000) return [];
  const tree = new XMLParser({
    ignoreAttributes: false,
    htmlEntities: true,
    parseTagValue: false,
  }).parse(xml);
  const rows = tree.rss?.channel?.item ?? tree.feed?.entry ?? [];
  const results: Story[] = [];
  for (const row of [rows].flat().slice(0, 40)) {
    const a = [row.link]
      .flat()
      .find((x) => !x?.["@_rel"] || x["@_rel"] === "alternate");
    const link = safe(a?.["@_href"] ?? a);
    const title = plain(row.title);
    const published = Date.parse(
      row.pubDate || row.published || row.updated || row["dc:date"],
    );
    if (
      !link ||
      !title ||
      !published ||
      published > Date.now() + 300000 ||
      published < Date.now() - 14 * 86400000
    )
      continue;
    const body = row.description || row.summary || row.content || "";
    const html = String(row["content:encoded"] || body?.["#text"] || body);
    const candidates = [
      row["media:content"],
      row["media:thumbnail"],
      row.enclosure,
      row["media:group"]?.["media:content"],
      row["media:group"]?.["media:thumbnail"],
    ]
      .flat()
      .filter(
        (x) =>
          x?.["@_url"] &&
          !/audio|video/i.test(x["@_type"] || x["@_medium"] || ""),
      )
      .map((x) => ({
        url: safe(x["@_url"]),
        width: Number(x["@_width"]) || 0,
      }));
    const srcset = html.match(/<img[^>]+srcset=["']([^"']+)/i)?.[1];
    for (const part of srcset?.split(",") || []) {
      const match = part.trim().match(/^(https:\/\/\S+)\s+(\d+)w$/);
      if (match)
        candidates.push({
          url: safe(match[1].replaceAll("&amp;", "&")),
          width: Number(match[2]),
        });
    }
    const original =
      candidates.filter((x) => x.url).sort((a, b) => b.width - a.width)[0]
        ?.url ||
      safe(
        html.match(/<img[^>]+src=["']([^"']+)/i)?.[1]?.replaceAll("&amp;", "&"),
      );
    // BBC syndicates only a tiny preview. Retain signed URLs from other publishers intact.
    const image = original.replace(
      /^(https:\/\/ichef\.bbci\.co\.uk\/(?:ace\/standard|news)\/)\d{2,3}\//,
      (_, prefix) => prefix + "1024/",
    );
    const desc = plain(body).replace(/Continue reading.*$/i, "");
    results.push({
      title,
      link,
      source,
      category,
      published,
      description:
        desc.length > 210
          ? desc.slice(0, 207).replace(/\s+\S*$/, "") + "…"
          : desc,
      image,
      originalImage: image !== original ? original : undefined,
      logo:
        "/publishers/" +
        domain +
        (domain === "techcrunch.com" ? ".jpg" : ".png"),
      breaking:
        /^breaking\b|\bbreaking news\b/i.test(title) ||
        [row.category].flat().some((x) => /^breaking( news)?$/i.test(plain(x))),
      coverage: 1,
    });
  }
  return results.sort((a, b) => b.published - a.published).slice(0, 12);
}
const words = (s: string) =>
  new Set(
    s
      .toLowerCase()
      .match(/[\p{L}\d]{3,}/gu)
      ?.filter(
        (w) =>
          !"the and for with from after more over this that how what why are was has his her its new says live news than out into will first have their but not who about"
            .split(" ")
            .includes(w),
      ),
  );
export function rank(rows: Story[]) {
  const clusters: {
    story: Story;
    tokens: Set<string>;
    publishers: Set<string>;
  }[] = [];
  const links = new Set<string>();
  for (const story of rows.sort((a, b) => b.published - a.published)) {
    const url = new URL(story.link);
    for (const key of [...url.searchParams.keys()])
      if (/^(utm_|at_|fbclid|gclid)/i.test(key)) url.searchParams.delete(key);
    url.hash = "";
    if (links.has(url.href)) continue;
    links.add(url.href);
    const tokens = words(story.title);
    let duplicate = false;
    const publishers = new Set([story.source]);
    for (const other of clusters) {
      const same =
        story.title.toLowerCase() === other.story.title.toLowerCase();
      if (!same && Math.abs(story.published - other.story.published) > 86400000)
        continue;
      const shared = [...tokens].filter((t) => other.tokens.has(t)).length;
      if (
        same ||
        (shared >= 3 &&
          shared >= Math.min(tokens.size, other.tokens.size) * 0.45)
      ) {
        other.publishers.add(story.source);
        publishers.add(other.story.source);
        if (same || shared >= Math.max(tokens.size, other.tokens.size) * 0.78) {
          duplicate = true;
          other.story.breaking ||= story.breaking;
        }
      }
    }
    if (!duplicate) clusters.push({ story, tokens, publishers });
  }
  return clusters.map(({ story, publishers }) => ({
    ...story,
    coverage: publishers.size,
  }));
}
export async function newsroom() {
  const feeds = Object.entries(sources).flatMap(([category, list]) =>
    list.map(async (source) => {
      try {
        const res = await fetch(source[1], {
          next: { revalidate: 240 },
          signal: AbortSignal.timeout(6000),
        });
        if (res.ok) return parseFeed(await res.text(), category, source);
      } catch {}
      return [];
    }),
  );
  const lists = await Promise.all(feeds);
  return {
    stories: rank(lists.flat()),
    available: lists.filter((l) => l.length).length,
    total: feeds.length,
  };
}
