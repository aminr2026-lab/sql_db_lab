import Link from "next/link";

export default function NotFound() {
  return (
    <main className="login-screen">
      <section className="login-card">
        <h1>Page not found</h1>
        <p className="login-description">That page does not exist or has moved.</p>
        <Link className="button button-primary" href="/">Back to dashboard</Link>
      </section>
    </main>
  );
}
