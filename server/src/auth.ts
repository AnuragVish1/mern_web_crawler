import jwt from "jsonwebtoken";
import type { NextFunction, Request, Response } from "express";
import { User, type UserRole } from "./models/User.js";

const JWT_SECRET = process.env.JWT_SECRET ?? "webscout-dev-secret-change-me";
const TOKEN_TTL = "7d";

export interface AuthUser {
  id: string;
  email: string;
  role: UserRole;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export function createToken(user: AuthUser): string {
  return jwt.sign({ sub: user.id, email: user.email, role: user.role }, JWT_SECRET, {
    expiresIn: TOKEN_TTL,
  });
}

function tokenFromRequest(req: Request): string | null {
  const header = req.headers.authorization;
  if (typeof header === "string" && header.startsWith("Bearer ")) {
    const token = header.slice("Bearer ".length).trim();
    if (token.length > 0) return token;
  }

  // EventSource cannot set headers, so the stream route also accepts ?token=.
  if (typeof req.query.token === "string" && req.query.token.length > 0) {
    return req.query.token;
  }

  return null;
}

export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  const token = tokenFromRequest(req);
  if (!token) {
    res.status(401).json({ error: "Please log in to continue." });
    return;
  }

  let userId: string;
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    if (typeof decoded === "string" || typeof decoded.sub !== "string") {
      throw new Error("Invalid token payload");
    }
    userId = decoded.sub;
  } catch {
    res.status(401).json({ error: "Your session has expired. Please log in again." });
    return;
  }

  const user = await User.findById(userId).lean().catch(() => null);
  if (!user) {
    res.status(401).json({ error: "Your session is no longer valid. Please log in again." });
    return;
  }

  req.user = { id: String(user._id), email: user.email, role: user.role };
  next();
}

export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ error: "Please log in to continue." });
    return;
  }

  if (req.user.role !== "admin") {
    res.status(403).json({ error: "Only an admin can start a crawl." });
    return;
  }

  next();
}
