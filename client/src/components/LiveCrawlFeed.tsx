import type { CrawlFailure, PageSummary } from "../api";

interface LiveCrawlFeedProps {
  pages: PageSummary[];
  failures: CrawlFailure[];
  maxPages?: number;
}

export default function LiveCrawlFeed({ pages, failures, maxPages }: LiveCrawlFeedProps) {
  const total = pages.length + failures.length;
  const newestPages = [...pages].reverse();
  const newestFailures = [...failures].reverse();

  return (
    <div className="mt-6 border-t border-rule pt-4">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-xs font-medium uppercase tracking-[0.16em] text-muted">Live crawl</h3>
        <p className="font-mono text-xs text-muted">
          {total}
          {maxPages ? ` / ${maxPages}` : ""}
        </p>
      </div>

      {total === 0 ? (
        <p className="mt-3 text-sm text-muted">Waiting for the first page…</p>
      ) : (
        <ul className="mt-3 max-h-80 space-y-3 overflow-y-auto">
          {newestPages.map((page) => (
            <li key={page.url} className="border-l-2 border-accent pl-3">
              <p className="truncate text-sm font-medium" title={page.title || page.url}>
                {page.title || "Untitled page"}
              </p>
              <p className="truncate font-mono text-[11px] text-muted" title={page.url}>
                {page.url}
              </p>
              <p className="mt-0.5 text-xs text-muted">
                {page.terms} term{page.terms === 1 ? "" : "s"} indexed
              </p>
            </li>
          ))}

          {newestFailures.map((failure) => (
            <li key={failure.url} className="border-l-2 border-danger pl-3">
              <p className="truncate font-mono text-[11px] text-danger" title={failure.url}>
                {failure.url}
              </p>
              <p className="text-xs text-muted">{failure.reason}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
