import { useEffect, useState, type ReactNode } from "react";
import { Navigate, NavLink, Route, Routes } from "react-router-dom";
import { getStats, type CrawlReport, type Stats } from "./api";
import { useAuth } from "./auth-context";
import AuthPage from "./components/AuthPage";
import CrawlForm from "./components/CrawlForm";
import CrawlStatusDot from "./components/CrawlStatusDot";
import SearchPanel from "./components/SearchPanel";

function App() {
  const { user, checking, logout } = useAuth();
  const [report, setReport] = useState<CrawlReport | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [statsChecked, setStatsChecked] = useState(false);

  useEffect(() => {
    if (!user) return;

    let cancelled = false;

    getStats()
      .then((value) => {
        if (!cancelled) setStats(value);
      })
      .catch(() => {
        // The last crawl report still enables search if this check fails.
      })
      .finally(() => {
        if (!cancelled) setStatsChecked(true);
      });

    return () => {
      cancelled = true;
    };
  }, [user]);

  async function handleCrawlComplete(value: CrawlReport) {
    setReport(value);

    try {
      setStats(await getStats());
      setStatsChecked(true);
    } catch {
      // The crawl report still enables search if this refresh fails.
    }
  }

  if (checking) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-muted">
        Checking your session…
      </div>
    );
  }

  const hasIndex = (stats?.pages ?? 0) > 0 || (report?.pagesCrawled ?? 0) > 0;

  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-rule">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-6 py-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="font-chango font-bold text-2xl leading-none tracking-tight text-ink">
              WebScout
            </h1>
          </div>

          {user ? (
            <div className="flex flex-wrap items-center justify-between gap-6 sm:justify-end">
              <nav aria-label="Main" className="flex gap-5 text-sm">
                <NavLink
                  to="/"
                  end
                  className={({ isActive }) =>
                    `border-b pb-1 transition ${
                      isActive
                        ? "border-accent text-ink"
                        : "border-transparent text-muted hover:text-ink"
                    }`
                  }
                >
                  Search
                </NavLink>
                {user.role === "admin" ? (
                  <NavLink
                    to="/crawl"
                    className={({ isActive }) =>
                      `border-b pb-1 transition ${
                        isActive
                          ? "border-accent text-ink"
                          : "border-transparent text-muted hover:text-ink"
                      }`
                    }
                  >
                    Crawl
                  </NavLink>
                ) : null}
              </nav>

              <div className="flex items-center gap-4">
                <div className="text-right">
                  <p className="text-sm leading-tight text-ink">{user.email}</p>
                  <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted">
                    {user.role}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={logout}
                  className="rounded-sm border border-rule px-3 py-1.5 text-xs text-muted transition hover:border-ink hover:text-ink"
                >
                  Log out
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-10 sm:py-12">
        <Routes>
          <Route
            path="/login"
            element={
              user ? (
                <Navigate to="/" replace />
              ) : (
                <section aria-labelledby="auth-heading" className="mx-auto w-full max-w-4xl">
                  <AuthPage mode="login" />
                </section>
              )
            }
          />
          <Route
            path="/signup"
            element={
              user ? (
                <Navigate to="/" replace />
              ) : (
                <section aria-labelledby="auth-heading" className="mx-auto w-full max-w-4xl">
                  <AuthPage mode="signup" />
                </section>
              )
            }
          />
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <section aria-labelledby="search-heading" className="mx-auto w-full max-w-3xl">
                  <CrawlStatusDot />
                  <SearchPanel hasIndex={hasIndex} statsChecked={statsChecked} />
                </section>
              </ProtectedRoute>
            }
          />
          <Route
            path="/crawl"
            element={
              <ProtectedRoute role="admin">
                <section aria-labelledby="crawl-heading" className="mx-auto w-full max-w-xl">
                  <CrawlForm report={report} onComplete={handleCrawlComplete} />
                </section>
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to={user ? "/" : "/login"} replace />} />
        </Routes>
      </main>
    </div>
  );
}

function ProtectedRoute({ children, role }: { children: ReactNode; role?: "admin" }) {
  const { user } = useAuth();

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (role && user.role !== role) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
}

export default App;
