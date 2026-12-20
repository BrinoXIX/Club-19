export async function fetchStories(category: string) {
  const key = process.env.NEWSDATA_KEY?.trim()
    .replace(/^NEWSDATA_KEY\s*=\s*/, "")
    .replace(/^["']|["']$/g, "")
    .trim();
  if (!key) throw Error("missing");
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
    { next: { revalidate: 1800 } },
  );
  if (!res.ok) throw Error(String(res.status));
  const stories = (await res.json()).results
    .filter((r: any) => /^https?:\/\//.test(r.link))
    .map((r: any) => ({
      title: r.title,
      link: r.link,
      image: r.image_url,
      description: r.description,
      category,
      source: r.source_id,
    }));
  if (!stories.length) throw Error("empty");
  return stories;
}
