export const tables = [
  "people",
  "items",
  "rooms",
  "posts",
  "friends",
  "passes",
];
export type Row = Record<string, any>;
export type State = Record<string, Row[]>;
export const dateKey = (d: Date) =>
  [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
export const shift = (d: Date, i: number) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate() + i);
export const photos = [
  ["147077", "Lago di Braies, Italy"],
  ["150053", "Utah, USA"],
  ["150178", "Dolomites, Italy"],
  ["147344", "Yosemite, USA"],
];
export const archive = [
  [
    "World",
    "Earth from orbit through the lens of the International Space Station",
    "NASA",
    "144677",
    "https://www.nasa.gov/international-space-station/",
    "Explore life in orbit and see how astronauts monitor changes on Earth.",
  ],
  [
    "Technology",
    "How robotics is reshaping the way we live and work",
    "MIT News",
    "148582",
    "https://news.mit.edu/topic/robotics",
    "Research and reports from the teams building the next generation of robots.",
  ],
  [
    "Gaming",
    "Inside the competitive world of professional esports",
    "ESL",
    "154275",
    "https://esl.com/",
    "Follow international tournaments, teams and championship events.",
  ],
].map(([category, title, source, img, link, description]) => ({
  category,
  title,
  source,
  image: "/" + img + ".webp",
  link,
  description,
}));
export function seed(): State {
  const date = dateKey(new Date());
  return {
    people: [{ id: "local", name: "Brino", admin: true, active: true }],
    items: [
      ...[
        "Finalize landing page designs",
        "Review Q3 roadmap",
        "Prepare for team sync",
        "Organize design files",
      ].map((title, i) => ({
        id: "t" + i,
        kind: "Tasks",
        data: {
          title,
          date,
          tag: ["Design", "Product", "Work", "Personal"][i],
          done: i === 3,
        },
      })),
      ...["Team standup", "Design review", "Deep work"].map((title, i) => ({
        id: "e" + i,
        kind: "Calendar",
        data: {
          title,
          date,
          time: ["09:00", "11:30", "14:00"][i],
          end: ["09:30", "12:30", "16:00"][i],
        },
      })),
      {
        id: "note",
        kind: "Notes",
        data: {
          title: "Design ideas",
          folder: "Studio",
          body: "<b>Inspiration</b><p>Collect references for the next design review.</p>",
        },
      },
    ],
    rooms: [
      { id: "general", name: "general", server: "Clubhouse" },
      { id: "voice", name: "Lounge", server: "Clubhouse", voice: true },
    ],
    posts: [],
    friends: [],
    passes: [],
  };
}
