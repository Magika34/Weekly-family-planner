import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Weekly Family Planner",
    short_name: "Family Planner",
    description: "A 24/7 weekly family planner.",
    start_url: "/",
    display: "standalone",
    background_color: "#eef2f7",
    theme_color: "#2563eb",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
    ],
  };
}
