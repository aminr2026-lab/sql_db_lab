"use client";

import { useEffect } from "react";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error("[app:error]", error.digest ?? error.message); }, [error]);
  return (
    <main className="login-screen">
      <section className="login-card" role="alert">
        <h1>Something went wrong</h1>
        <p className="login-description">The page could not be loaded. Your data was not changed. Try again, or return to the dashboard.</p>
        <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
          <button type="button" className="button button-primary" onClick={reset}>Try again</button>
          <a className="button" href="/">Back to dashboard</a>
        </div>
      </section>
    </main>
  );
}
