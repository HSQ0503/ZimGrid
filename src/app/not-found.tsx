import Link from "next/link";
export default function NotFound() {
  return (
    <div className="panel">
      <h1>Page not found</h1>
      <Link className="mt-4 inline-flex min-h-11 items-center text-[var(--accent)]" href="/">
        Return to the national grid →
      </Link>
    </div>
  );
}
