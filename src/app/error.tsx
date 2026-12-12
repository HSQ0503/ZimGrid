"use client";

export default function ErrorPage({ retry }: { retry: () => void }) {
  return (
    <div className="panel">
      <h1>Page unavailable</h1>
      <p className="my-4 sub">We couldn’t load this page. Check your connection and try again.</p>
      <button
        className="rounded-md bg-[var(--accent)] px-5 py-3 font-semibold text-[var(--panel)]"
        onClick={retry}
      >
        Try again
      </button>
    </div>
  );
}
