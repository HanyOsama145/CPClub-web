import type { MetadataRoute } from "next";

const BASE = "https://www.cpclub.dev";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const routes = ["", "/levels", "/events", "/join", "/contact", "/team", "/privacy", "/terms"];
  return routes.map((path) => ({
    url: `${BASE}${path}`,
    lastModified: now,
    changeFrequency: path === "/events" ? "weekly" : "monthly",
    priority: path === "" ? 1 : path === "/join" ? 0.8 : 0.6,
  }));
}
