import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "CLUB 19",
    short_name: "CLUB 19",
    description: "Private workspace, conversations and news",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#17181e",
    theme_color: "#17181e",
    icons: [192, 512].flatMap((size) =>
      ["any", "maskable"].map((purpose) => ({
        src: "/club-" + size + ".png",
        sizes: size + "x" + size,
        type: "image/png",
        purpose: purpose as "any" | "maskable",
      })),
    ),
  };
}
