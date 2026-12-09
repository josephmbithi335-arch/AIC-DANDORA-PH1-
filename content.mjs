import { getStore } from "@netlify/blobs";
import { timingSafeEqual } from "node:crypto";

const KEYS = {
  Announcements: ["title", "text"],
  Events: ["title", "date", "time", "place", "details"],
  Blog: ["title", "date", "author", "summary", "body"],
  Downloads: ["title", "category", "date", "url"],
  Sermons: ["title", "date", "preacher", "audio", "video", "notes", "link"],
};
const URLF = new Set(["url", "audio", "video", "notes", "link"]);

function clean(c) {
  const out = {};
  for (const k in KEYS) {
    const list = Array.isArray(c && c[k]) ? c[k] : [];
    out[k] = list.slice(0, 200).map((it) => {
      const r = {};
      for (const f of KEYS[k]) {
        const v = String((it && it[f]) ?? "").slice(0, 5000);
        if (!v) continue;
        if (URLF.has(f) && !/^https:\/\//i.test(v)) continue;
        r[f] = v;
      }
      return r;
    }).filter((r) => r.title);
  }
  return out;
}

function passwordOk(p) {
  const a = Buffer.from(String(p || ""));
  const b = Buffer.from(process.env.ADMIN_PASSWORD || "");
  return b.length > 0 && a.length === b.length && timingSafeEqual(a, b);
}

export default async (req) => {
  const store = getStore("site");
  if (req.method === "GET") {
    const data = await store.get("content", { type: "json" });
    return Response.json(data || {}, { headers: { "Cache-Control": "no-store" } });
  }
  if (req.method === "POST") {
    let body;
    try { body = await req.json(); } catch { return new Response("Bad request", { status: 400 }); }
    if (!passwordOk(body.password)) {
      await new Promise((r) => setTimeout(r, 1000));
      return new Response("Unauthorized", { status: 401 });
    }
    if (body.content) await store.setJSON("content", clean(body.content));
    return Response.json({ ok: true });
  }
  return new Response("Method not allowed", { status: 405 });
};

export const config = { path: "/api/content" };
