// One icon component for the site. Central Icons replace these paths once Mislav's key lands; until then these are
// stand-ins drawn on the same 24 grid (1.75 stroke, round caps), so swapping them changes no layout.
const PATHS = {
  sound: 'M3 9h4l5-4v14l-5-4H3z M16 9a4.5 4.5 0 0 1 0 6 M19 6a9 9 0 0 1 0 12',
  muted: 'M3 9h4l5-4v14l-5-4H3z M16 10l5 5m0-5-5 5',
  'chevron-left': 'M14.5 6.5 9 12l5.5 5.5',
  'chevron-right': 'M9.5 6.5 15 12l-5.5 5.5',
  'arrow-left': 'M19 12H5.5M11 6.5 5.5 12l5.5 5.5',
} as const;
export type IconName = keyof typeof PATHS;
export function Icon({ name, size = 24 }: { name: IconName; size?: number }) {
  return (
    <svg
      className="icon"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
