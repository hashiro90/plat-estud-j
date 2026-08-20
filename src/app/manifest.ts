import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Atlas — seu ritmo de estudos",
    short_name: "Atlas",
    description: "Planejamento e acompanhamento de estudos.",
    start_url: "/",
    display: "standalone",
    background_color: "#f6f4ed",
    theme_color: "#153d32",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
