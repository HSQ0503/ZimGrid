const tint = { fill: "currentColor", fillOpacity: 0.18 };

const symbols = {
  home: (
    <>
      <path d="M3.5 10 12 3l8.5 7v10H3.5Z" {...tint} />
      <path d="M2 11 12 2.8 22 11M13 8l-4 5h6l-4 4" />
    </>
  ),
  pin: (
    <>
      <path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z" {...tint} />
      <circle cx="12" cy="10" r="2.8" />
    </>
  ),
  map: (
    <>
      <path d="m2.5 5 6-2.5 7 2.5 6-2.5V19l-6 2.5-7-2.5-6 2.5z" {...tint} />
      <path d="M8.5 2.5V19m7-14v16.5" />
    </>
  ),
  phone: <path d="m7 3 3 5-3 2c1.6 3.4 3.7 5.4 7 7l2-3 5 3-1.5 4C11 21 3 13 3 4.5Z" {...tint} />,
  shield: (
    <>
      <path d="m12 2 8 3v6c0 5-4 9-8 11-4-2-8-6-8-11V5Z" {...tint} />
      <path d="m8.5 11.5 2.5 2.6 4.8-5" />
    </>
  ),
  overview: (
    <>
      <path d="m6 21 6-18.5L18 21 9 11.5h6L6 21Z" {...tint} />
      <path d="M5 9V7h14v2M2.5 14v-2.5h19V14M4.5 21H7m10 0h2.5" />
    </>
  ),
  outlook: (
    <>
      <path d="M3 14h4l3.5-7 4 9 3.5-6h3v10H3Z" {...tint} stroke="none" />
      <path d="M3 4v15a1 1 0 0 0 1 1h17M3 14h4l3.5-7 4 9 3.5-6h3" />
    </>
  ),
  kariba: (
    <>
      <path d="M5 6h14l1.5 10q-2 1-4.5 0-2-1-4 0t-4 0q-2-1-4.5 0L5 6Z" {...tint} />
      <path d="M3 6h18M7 3v3m10-3v3M9 10l-.5 6m6.5-6 .5 6M2.5 20q2.4-1.5 4.8 0T12 20t4.7 0q2.4 1.5 4.8 0" />
    </>
  ),
  simulator: (
    <>
      <path d="M2.5 5.5h3M10 5.5h11.5M2.5 12h11m4.5 0h3.5M2.5 18.5h5m4.5 0h9.5" />
      <g {...tint}>
        <circle cx="7.75" cy="5.5" r="2.25" />
        <circle cx="15.75" cy="12" r="2.25" />
        <circle cx="9.75" cy="18.5" r="2.25" />
      </g>
    </>
  ),
  data: (
    <>
      <path d="m2.5 7.5 9.5-5 9.5 5-9.5 5-9.5-5Z" {...tint} />
      <path d="m2.5 12 9.5 5 9.5-5m-19 4.5 9.5 5 9.5-5" />
    </>
  ),
  thermal: (
    <>
      <path d="M2 20q3.7-8 1.5-14h8Q9.3 12 13 20H2Zm11 0q3.2-6 1.5-10h6Q19 15 22 20h-9Z" {...tint} />
      <path d="M6 2.5h3M16 6.5h3" />
    </>
  ),
  independent: (
    <>
      <path d="M5.5 4.5h13l3 11h-19l3-11Z" {...tint} />
      <path d="M4 10h16M10 4.5l-1 11m5-11 1 11m-3 0V20m-4 0h8" />
    </>
  ),
  refresh: (
    <path d="M20.5 4.5V10H15m5.5 0A8.75 8.75 0 0 0 4 8.5m-.5 11V14H9m-5.5 0A8.75 8.75 0 0 0 20 15.5" />
  ),
  moon: (
    <>
      <path d="M10.5 3A9.1 9.1 0 1 0 21 13.5 7.8 7.8 0 0 1 10.5 3Z" {...tint} />
      <path d="M17 3.5v5m-2.5-2.5h5" />
    </>
  ),
  sun: (
    <>
      <circle cx="12" cy="12" r="4.5" {...tint} />
      <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5" />
    </>
  ),
  cloudSun: (
    <>
      <path d="M6 20a3.5 3.5 0 1 1 .3-7 5 5 0 0 1 9.8.8A3.25 3.25 0 1 1 18 20H6Z" {...tint} />
      <path d="M12 9a3.5 3.5 0 1 1 5.6 4M15 2v1.5m5.5.5-1 1M22 9.5h-1.5M10.5 5l-1-1" />
    </>
  ),
  external: (
    <path d="M13.5 3H21v7.5M21 3 10 14M8.5 5H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3.5" />
  ),
  warning: (
    <>
      <path d="M10.5 4a1.7 1.7 0 0 1 3 0l8.1 14a1.7 1.7 0 0 1-1.5 2.5H3.9A1.7 1.7 0 0 1 2.4 18Z" {...tint} />
      <path d="M12 9v4" />
      <circle cx="12" cy="16.6" r="1.1" fill="currentColor" stroke="none" />
    </>
  ),
  globe: (
    <>
      <circle cx="12" cy="12" r="9.5" />
      <ellipse cx="12" cy="12" rx="4" ry="9.5" {...tint} />
      <path d="M2.5 12h19" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="9.5" {...tint} />
      <path d="M10.5 11H12v5.5M10 16.5h4" />
      <circle cx="12" cy="7.5" r="1.15" fill="currentColor" stroke="none" />
    </>
  ),
  search: (
    <>
      <circle cx="10.5" cy="10.5" r="7.25" {...tint} />
      <path d="m16 16 5 5" />
    </>
  ),
  bell: (
    <>
      <path d="M4 17c2-2.7 2-4 2-7a6 6 0 0 1 12 0c0 3 0 4.3 2 7Z" {...tint} />
      <path d="M12 2.5V4m-2 16a2.5 2.5 0 0 0 4 0" />
    </>
  ),
  download: (
    <>
      <path d="M3 15.5V19a1.5 1.5 0 0 0 1.5 1.5h15A1.5 1.5 0 0 0 21 19v-3.5" {...tint} />
      <path d="M12 3v12m-5-5 5 5 5-5" />
    </>
  ),
  close: <path d="M5 5l14 14M19 5 5 19" />,
  help: (
    <>
      <circle cx="12" cy="12" r="9.5" {...tint} />
      <path d="M9 9.5a3 3 0 1 1 4.6 2.5c-1.2.7-1.6 1.2-1.6 2" />
      <circle cx="12" cy="17.3" r="1.1" fill="currentColor" stroke="none" />
    </>
  ),
  list: (
    <>
      <path d="M8.5 5.5H21M8.5 12H21M8.5 18.5H21" />
      <g fill="currentColor" stroke="none">
        <circle cx="3.75" cy="5.5" r="1.35" />
        <circle cx="3.75" cy="12" r="1.35" />
        <circle cx="3.75" cy="18.5" r="1.35" />
      </g>
    </>
  ),
  downRight: <path d="m5 5 14 14M8.5 19H19V8.5" />,
  upRight: <path d="M5 19 19 5M8.5 5H19v10.5" />,
  chevronDown: <path d="m5.5 9 6.5 6.5L18.5 9" />,
  calendar: (
    <>
      <rect x="3" y="4.5" width="18" height="16.5" rx="2.5" />
      <path d="M3 10h18v8.5a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 18.5Z" {...tint} />
      <path d="M8 2.5v4m8-4v4M7.5 15h2m5 0h2" />
    </>
  ),
};

export type IconName = keyof typeof symbols;

type GridIconProps = { name: IconName; size?: number; className?: string };

export default function GridIcon({ name, size = 20, className }: GridIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      className={className}
      aria-hidden="true"
      focusable="false"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {symbols[name]}
    </svg>
  );
}
