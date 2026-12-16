// One icon component for the site. Central Icons replace these paths once Mislav's key lands; until then these are
// stand-ins drawn on the same 24 grid (1.75 stroke, round caps), so swapping them changes no layout.
const PATHS = {
  share: 'M12 15V3m-4.5 4.5L12 3l4.5 4.5M6 10H4v11h16V10h-2',
  check: 'M5 12l5 5 9-10',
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
