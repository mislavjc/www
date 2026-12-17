const issues = [
  ['Amazing Stories', 'Apr 1926', '/amazing-stories/Amazing_Stories_v01n01_1926-04_Team-DPP'],
  ['Građevinar', 'Dec 1963', '/gradjevinar/gradjevinar_prosinac1963'],
  ['Byte', 'May 1986', '/byte/byte-magazine-1986-05'],
  ['Weird Tales', 'Nov 1950', '/weird-tales/Weird_Tales_v43n01_1950-11_Gorgon776'],
  ['Arts & Architecture', 'Jan 1945', '/arts-architecture/usmodernist-AA-1945-01'],
  ['Worlds of If', 'Oct 1968', '/worlds-of-if/1968-10_IF'],
  ['Byte', 'Jan 1981', '/byte/byte-magazine-1981-01'],
  ['Weird Tales', 'Mar 1923', '/weird-tales/Weird_Tales_v01n01_1923-03_story_reproduction'],
  ['Arts & Architecture', 'Sep 1966', '/arts-architecture/usmodernist-AA-1966-09'],
  ['Amazing Stories', 'Jun 1938', '/amazing-stories/Amazing_Stories_v12n03_1938-06_Gorgon776'],
  ['Građevinar', 'Aug 1953', '/gradjevinar/Gradjevinar8-1953'],
  ['Byte', 'Sep 1975', '/byte/byte-magazine-1975-09'],
];

const zagreb = new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Zagreb' });
const monday = Date.UTC(2026, 11, 14);

export function weeklyIssue(now = Date.now()) {
  const { year, month, day } = Object.fromEntries(zagreb.formatToParts(now).map(({ type, value }) => [type, +value]));
  const week = Math.floor((Date.UTC(year, month - 1, day) - monday) / (7 * 86400000));
  const [title, date, path] = issues[((week % issues.length) + issues.length) % issues.length];
  return { title, date, path, cover: `/assets/rack/${path.split('/')[2]}.webp` };
}

export type Issue = ReturnType<typeof weeklyIssue>;
