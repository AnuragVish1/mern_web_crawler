import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../auth-context";

interface AuthPageProps {
  mode: "login" | "signup";
}

export default function AuthPage({ mode }: AuthPageProps) {
  const { login, signup } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const isSignup = mode === "signup";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      if (isSignup) {
        await signup(email.trim(), password);
      } else {
        await login(email.trim(), password);
      }
      navigate("/", { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-sm rounded-sm border border-rule bg-card p-6 sm:p-7">
      <h2 id="auth-heading" className="font-nunito text-2xl font-extrabold">
        {isSignup ? "Create an account" : "Log in"}
      </h2>
      <p className="mt-1.5 text-sm leading-relaxed text-muted">
        {isSignup
          ? "The first account created becomes the admin and can run crawls."
          : "Log in to search the index."}
      </p>

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <div>
          <label htmlFor="auth-email" className="block text-sm font-medium">
            Email
          </label>
          <input
            id="auth-email"
            name="email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
            className="mt-2 h-11 w-full rounded-sm border border-rule bg-paper px-3 text-sm text-ink outline-none transition placeholder:text-muted/60 focus:border-accent focus:ring-2 focus:ring-accent/15"
          />
        </div>

        <div>
          <label htmlFor="auth-password" className="block text-sm font-medium">
            Password
          </label>
          <input
            id="auth-password"
            name="password"
            type="password"
            required
            minLength={isSignup ? 6 : 1}
            autoComplete={isSignup ? "new-password" : "current-password"}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder={isSignup ? "At least 6 characters" : "Your password"}
            className="mt-2 h-11 w-full rounded-sm border border-rule bg-paper px-3 text-sm text-ink outline-none transition placeholder:text-muted/60 focus:border-accent focus:ring-2 focus:ring-accent/15"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="h-11 w-full rounded-sm bg-accent text-sm font-medium text-card transition hover:bg-accent-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? "Please wait…" : isSignup ? "Sign up" : "Log in"}
        </button>
      </form>

      {error ? (
        <p role="alert" className="mt-4 border-l-2 border-danger pl-3 text-sm text-danger">
          {error}
        </p>
      ) : null}

      <p className="mt-5 text-sm text-muted">
        {isSignup ? "Already have an account? " : "New here? "}
        <Link
          to={isSignup ? "/login" : "/signup"}
          className="font-medium text-accent underline-offset-4 transition hover:underline"
        >
          {isSignup ? "Log in" : "Create an account"}
        </Link>
      </p>
    </div>
  );
}
