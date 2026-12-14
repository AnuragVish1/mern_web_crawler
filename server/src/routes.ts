import { Router } from "express";
import { crawl } from "./crawler/crawler.js";
import { searchIndex } from "./crawler/search.js";
import { Page } from "./models/Page.js";
import { EventEmitter } from "events";

const bus = new EventEmitter();
bus.setMaxListeners(0); // default warns at 10

export const api = Router();

type CrawlState = "idle" | "running";
let crawlState: CrawlState = "idle";

api.get("/stats", async (_req, res) => {
  res.json({ pages: await Page.countDocuments() });
});

api.get("/crawl/status", (_req, res) => {
  res.json({ status: crawlState });
});

api.post("/crawl", async (req, res) => {
  const body = req.body as { url?: unknown; maxPages?: unknown } | undefined;
  const rawUrl = typeof body?.url === "string" ? body.url.trim() : "";

  if (rawUrl.length === 0) {
    res.status(400).json({ error: "Provide a starting URL." });
    return;
  }

  let startUrl: URL;
  try {
    startUrl = new URL(rawUrl);
  } catch {
    res.status(400).json({ error: "That is not a valid URL. Include http:// or https://." });
    return;
  }

  if (startUrl.protocol !== "http:" && startUrl.protocol !== "https:") {
    res.status(400).json({ error: "Only http:// and https:// URLs can be crawled." });
    return;
  }
  startUrl.hash = "";

  let maxPages: number | undefined;
  if (body?.maxPages !== undefined && body.maxPages !== null) {
    if (typeof body.maxPages !== "number" || !Number.isFinite(body.maxPages)) {
      res.status(400).json({ error: "Maximum pages must be a number." });
      return;
    }
    maxPages = body.maxPages;
  }

  crawlState = "running";
  try {
    const report = await crawl(startUrl.toString(), { maxPages }, bus);
    bus.emit("message", { type: "crawlReport", report });
    res.json(report);
  } catch (error) {
    bus.emit("message", {
      type: "crawlFailed",
      error: error instanceof Error ? error.message : "The crawl failed.",
    });
    throw error;
  } finally {
    crawlState = "idle";
  }
});

api.get("/search", async (req, res) => {
  const query = typeof req.query.q === "string" ? req.query.q.trim() : "";

  if (query.length === 0) {
    res.status(400).json({ error: "Enter a search query." });
    return;
  }

  res.json(await searchIndex(query));
});

api.get("/crawlDetailInfo/events", (req, res) => {
  res.set({
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-store",
    "Connection": "keep-alive",
    "X-Accel-Buffering": "no",
  });

  res.flushHeaders();

  const send = (data: unknown) => {
    res.write(`data: ${JSON.stringify(data)}\n\n`);
  };

  // Keep the connection alive through proxies while the crawl is quiet.
  const heartbeat = setInterval(() => {
    res.write(": ping\n\n");
  }, 15_000);

  bus.on("message", send);

  req.on("close", () => {
    clearInterval(heartbeat);
    bus.off("message", send);
  });
});
