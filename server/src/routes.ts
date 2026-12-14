import bcrypt from "bcryptjs";
import { Router } from "express";
import { EventEmitter } from "events";
import { createToken, requireAdmin, requireAuth, type AuthUser } from "./auth.js";
import { crawl } from "./crawler/crawler.js";
import { searchIndex } from "./crawler/search.js";
import { Page } from "./models/Page.js";
import { User } from "./models/User.js";

const bus = new EventEmitter();
bus.setMaxListeners(0); // default warns at 10

export const api = Router();

type CrawlState = "idle" | "running";
let crawlState: CrawlState = "idle";
let activeStartUrl: string | null = null;

function readCredentials(body: unknown): { email: string; password: string } {
  const input = body as { email?: unknown; password?: unknown } | undefined;
  return {
    email: typeof input?.email === "string" ? input.email.trim().toLowerCase() : "",
    password: typeof input?.password === "string" ? input.password : "",
  };
}

function authUser(user: { _id: unknown; email: string; role: "admin" | "user" }): AuthUser {
  return { id: String(user._id), email: user.email, role: user.role };
}

api.post("/auth/signup", async (req, res) => {
  const { email, password } = readCredentials(req.body);

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: "Enter a valid email address." });
    return;
  }

  if (password.length < 6) {
    res.status(400).json({ error: "Password must be at least 6 characters." });
    return;
  }

  const existing = await User.findOne({ email }).lean();
  if (existing) {
    res.status(409).json({ error: "An account with that email already exists." });
    return;
  }

  // The first account becomes the admin; everyone after that is a regular user.
  const isFirstUser = (await User.countDocuments()) === 0;
  const passwordHash = await bcrypt.hash(password, 10);
  const user = await User.create({
    email,
    passwordHash,
    role: isFirstUser ? "admin" : "user",
  });

  const value = authUser(user);
  res.status(201).json({ token: createToken(value), user: value });
});

api.post("/auth/login", async (req, res) => {
  const { email, password } = readCredentials(req.body);

  if (email.length === 0 || password.length === 0) {
    res.status(400).json({ error: "Enter your email and password." });
    return;
  }

  const user = await User.findOne({ email });
  const valid = user ? await bcrypt.compare(password, user.passwordHash) : false;
  if (!user || !valid) {
    res.status(401).json({ error: "Invalid email or password." });
    return;
  }

  const value = authUser(user);
  res.json({ token: createToken(value), user: value });
});

api.get("/auth/me", requireAuth, (req, res) => {
  res.json({ user: req.user });
});

api.get("/stats", requireAuth, async (_req, res) => {
  res.json({ pages: await Page.countDocuments() });
});

api.get("/crawl/status", requireAuth, (_req, res) => {
  res.json({ status: crawlState, startUrl: activeStartUrl });
});

api.post("/crawl", requireAuth, requireAdmin, async (req, res) => {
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

  const userId = req.user?.id;
  if (!userId) {
    res.status(401).json({ error: "Please log in to continue." });
    return;
  }

  crawlState = "running";
  activeStartUrl = startUrl.toString();
  try {
    const report = await crawl(startUrl.toString(), { maxPages, userId }, bus);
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
    activeStartUrl = null;
  }
});

api.get("/search", requireAuth, async (req, res) => {
  const query = typeof req.query.q === "string" ? req.query.q.trim() : "";

  if (query.length === 0) {
    res.status(400).json({ error: "Enter a search query." });
    return;
  }

  res.json(await searchIndex(query));
});

api.get("/crawlDetailInfo/events", requireAuth, requireAdmin, (req, res) => {
  res.set({
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-store",
    "Connection": "keep-alive",
    "X-Accel-Buffering": "no",
  });

  res.flushHeaders();
  // An initial chunk flushes proxy buffers and confirms the stream is live.
  res.write("retry: 3000\n\n");
  res.write(": connected\n\n");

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
