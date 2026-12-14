export interface PageSummary {
  url: string;
  title: string;
  terms: number;
}

export interface CrawlFailure {
  url: string;
  reason: string;
}

export interface CrawlReport {
  startUrl: string;
  pagesCrawled: number;
  termsIndexed: number;
  pages: PageSummary[];
  failures: CrawlFailure[];
}

export interface SearchMatch {
  url: string;
  title: string;
  terms: number;
}

export interface SearchResponse {
  terms: string[];
  results: SearchMatch[];
  count: number;
}

export interface Stats {
  pages: number;
}

export interface CrawlStatus {
  status: "idle" | "running";
  startUrl: string | null;
}

export type CrawlEvent =
  | { type: "pageCrawled"; page: PageSummary }
  | { type: "pageFailed"; url: string; reason: string }
  | { type: "crawlReport"; report: CrawlReport }
  | { type: "crawlFailed"; error: string };

export type UserRole = "admin" | "user";

export interface User {
  id: string;
  email: string;
  role: UserRole;
}

export interface AuthResponse {
  token: string;
  user: User;
}

const TOKEN_KEY = "webscout_token";

const API_BASE = (import.meta.env.VITE_API_URL ?? "").replace(/\/+$/, "");

/** Absolute API URL in production, relative in local dev (Vite proxy). */
export function apiUrl(path: string): string {
  return `${API_BASE}${path}`;
}

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  const token = getToken();
  if (token) {
    headers.set("authorization", `Bearer ${token}`);
  }

  const response = await fetch(apiUrl(path), { ...init, headers });
  const body: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    const message =
      body && typeof body === "object" && "error" in body && typeof body.error === "string"
        ? body.error
        : `Request failed (${response.status})`;
    throw new Error(message);
  }

  return body as T;
}

export function signup(email: string, password: string): Promise<AuthResponse> {
  return request<AuthResponse>("/api/auth/signup", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
}

export function login(email: string, password: string): Promise<AuthResponse> {
  return request<AuthResponse>("/api/auth/login", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
}

export function getMe(): Promise<{ user: User }> {
  return request<{ user: User }>("/api/auth/me");
}

export function crawlSite(url: string, maxPages: number): Promise<CrawlReport> {
  return request<CrawlReport>("/api/crawl", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ url, maxPages }),
  });
}

export function searchIndex(query: string): Promise<SearchResponse> {
  return request<SearchResponse>(`/api/search?q=${encodeURIComponent(query)}`);
}

export function getStats(): Promise<Stats> {
  return request<Stats>("/api/stats");
}

export function getCrawlStatus(): Promise<CrawlStatus> {
  return request<CrawlStatus>("/api/crawl/status");
}
