"use client";

import GridIcon from "./GridIcon";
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
      <GridIcon name="refresh" size={15} />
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
    line.current?.animate([{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0)" }], {
      duration: 280,
      easing: "ease-out",
    });
  }, []);
  return (
    <polyline
      ref={line}
      points={points}
      fill="none"
      stroke="var(--series)"
      strokeLinejoin="round"
      strokeWidth="2"
      vectorEffect="non-scaling-stroke"
    />
  );
}
