import { XMLParser } from "fast-xml-parser";
const sources: Record<string, string> = {
  World: "https://feeds.bbci.co.uk/news/world/rss.xml",
  Technology: "https://feeds.bbci.co.uk/news/technology/rss.xml",
  Gaming: "https://www.gamespot.com/feeds/mashup/",
};
export async function rss(category: string) {
  const res = await fetch(sources[category], {
    next: { revalidate: 900 },
    signal: AbortSignal.timeout(7000),
  });
  if (!res.ok) throw Error("Feed offline");
  const xml = new XMLParser({
    ignoreAttributes: false,
    htmlEntities: true,
  }).parse(await res.text());
  return xml.rss.channel.item
    .filter((i: any) => /^https:\/\//.test(i.link))
    .slice(0, 10)
    .map((i: any) => ({
      title: i.title,
      description: String(i.description)
        .replace(/<[^>]*>/g, "")
        .trim()
        .slice(0, 260),
      link: i.link,
      image: (i["media:thumbnail"] || i["media:content"])?.["@_url"],
      source: category === "Gaming" ? "GameSpot" : "BBC News",
      category,
    }));
}
