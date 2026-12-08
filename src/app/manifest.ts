import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "The Whole Shebang",
    short_name: "Shebang",
    description: "Life command center",
    start_url: "/",
    display: "standalone",
    background_color: "#fafaf9",
    theme_color: "#a21caf",
    icons: [
      { src: "/icons/192", sizes: "192x192", type: "image/png" },
      { src: "/icons/512", sizes: "512x512", type: "image/png" },
      { src: "/icons/512", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
