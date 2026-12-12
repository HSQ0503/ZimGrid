"use client";

import { RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useTransition } from "react";

function motionAllowed() {
  return !matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function Reload() {
  const [pending, start] = useTransition();
  const router = useRouter();
  const label = pending ? "Updating readings" : "Refresh saved readings";
  return (
    <button
      className="reload"
      aria-label={label}
      title={label}
      disabled={pending}
      onClick={() => start(() => router.refresh())}
    >
      <RefreshCw size={15} strokeWidth={1.7} aria-hidden />
      <span>{pending ? "Updating" : "Refresh"}</span>
    </button>
  );
}

export function Metric({ value }: { value: string }) {
  const target = useRef<HTMLElement>(null);
  const previous = useRef(value);
  useEffect(() => {
    if (previous.current !== value && motionAllowed()) {
      target.current?.animate(
        [
          { opacity: 0.45, transform: "translateY(3px)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: 200, easing: "ease-out" },
      );
    }
    previous.current = value;
  }, [value]);
  return (
    <strong ref={target} className="inline-block font-[inherit]">
      {value}
    </strong>
  );
}

export function WaterLine({ points }: { points: string }) {
  const line = useRef<SVGPolylineElement>(null);
  useEffect(() => {
    if (!motionAllowed()) return;
    try {
      if (sessionStorage.getItem("water-chart")) return;
      sessionStorage.setItem("water-chart", "seen");
    } catch {
      return;
    }
    line.current?.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], {
      duration: 280,
      easing: "ease-out",
    });
  }, []);
  return (
    <polyline
      ref={line}
      points={points}
      pathLength="1"
      strokeDasharray="1"
      fill="none"
      stroke="var(--blue)"
      strokeLinejoin="round"
      strokeWidth="3"
    />
  );
}
