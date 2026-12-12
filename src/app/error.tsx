"use client";

export default function ErrorPage({ retry }: { retry: () => void }) {
  return (
    <div className="panel">
      <h1>Page unavailable</h1>
      <p className="my-4 text-slate-300">We couldn’t load this page. Check your connection and try again.</p>
      <button className="rounded-lg bg-emerald-300 px-5 py-3 font-bold text-slate-950" onClick={retry}>
        Try again
      </button>
    </div>
  );
}
