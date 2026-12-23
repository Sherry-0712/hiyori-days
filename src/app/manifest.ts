import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/", name: "日和町 Hiyori Days", short_name: "日和町", description: "把平凡的每一天，過成喜歡的模樣。", lang: "zh-Hant-TW",
    start_url: "/", scope: "/", display: "standalone", orientation: "portrait", background_color: "#F8F5EC", theme_color: "#F8F5EC",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }, { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [{ name: "月曆", url: "/calendar" }, { name: "小鎮", url: "/town" }],
  };
}
