import { useEffect, useState } from "react";
import { getCrawlStatus } from "../api";

const POLL_MS = 3000;

export default function CrawlStatusDot() {
  const [status, setStatus] = useState<"idle" | "running" | null>(null);

  useEffect(() => {
    let cancelled = false;
    let timer: number | undefined;

    async function check() {
      try {
        const value = await getCrawlStatus();
        if (!cancelled) setStatus(value.status);
      } catch {
        if (!cancelled) setStatus(null);
      }
    }

    function start() {
      if (document.visibilityState !== "visible") return;
      void check();
      timer = window.setInterval(check, POLL_MS);
    }

    function handleVisibilityChange() {
      window.clearInterval(timer);
      timer = undefined;
      start();
    }

    start();
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, []);

  const running = status === "running";
  const label =
    status === null ? "Checking crawl status…" : running ? "Crawling in progress" : "Not crawling";

  return (
    <p className="mb-6 flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.14em] text-muted">
      <span className="relative flex h-2.5 w-2.5">
        {running ? (
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent-ink/40" />
        ) : null}
        <span
          className={`relative inline-flex h-2.5 w-2.5 rounded-full ${
            status === null ? "bg-muted/40" : running ? "bg-accent-ink" : "bg-danger"
          }`}
        />
      </span>
      {label}
    </p>
  );
}
