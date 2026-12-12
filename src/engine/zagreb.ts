const ZONE = 'Europe/Zagreb';
const fmt = new Intl.DateTimeFormat('en-US', {
  timeZone: ZONE,
  hourCycle: 'h23',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
});
let offset = 0,
  offsetAt = -1e12;
// Zagreb's offset from UTC, re-read once a minute (DST changes on the hour, so that's plenty)
export function zagrebMs(now = Date.now()) {
  if (now - offsetAt > 60_000) {
    const p = Object.fromEntries(fmt.formatToParts(now).map((x) => [x.type, x.value]));
    offset = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - Math.floor(now / 1000) * 1000;
    offsetAt = now;
  }
  return now + offset;
}
export const zagrebLabel = () => {
  const d = new Date(zagrebMs());
  return `Zagreb, ${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
};
