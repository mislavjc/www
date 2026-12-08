/**
 * Direction B's sentence, read-only, as the results heading:
 * "116 issues of Weird Tales from the 1930s in red by anyone".
 * Parts come back separately so the page can set the values in ink and the
 * glue in muted; resultsSentence joins them.
 */

import { getFacts, valueLabel, type FactsIndex } from './facts';
import { getFilter, type FilterState, type ListField } from './filters';

export type SentencePart = { text: string; value?: boolean };

const list = (labels: string[], join: string) =>
  labels.length < 2
    ? labels.join('')
    : labels.slice(0, -1).join(', ') + ' ' + join + ' ' + labels.at(-1);

export const sentenceParts = (
  state: FilterState,
  count: number,
  index: FactsIndex = getFacts(),
): SentencePart[] => {
  const out: SentencePart[] = [];
  const glue = (text: string) => out.push({ text });
  const value = (text: string) => out.push({ text, value: true });
  const labels = (field: ListField) => {
    const f = getFilter(state, field);
    return f
      ? {
          not: f.op === 'not',
          text: list(
            f.values.map((v) => valueLabel(index, field, v)),
            f.op === 'not' ? 'nor' : 'or',
          ),
        }
      : undefined;
  };
  const first = getFilter(state, 'first');
  value(count.toLocaleString('en-US'));
  glue((first ? ' first ' : ' ') + (count === 1 ? 'issue' : 'issues'));
  if (getFilter(state, 'read')) glue(' you can read here');
  const run = labels('run');
  glue(' of ');
  if (!run) value('every run');
  else if (run.not) {
    value('every run');
    glue(' but ');
    value(run.text);
  } else value(run.text);
  const month = getFilter(state, 'month');
  const decade = labels('decade');
  if (month || decade) glue(' from ');
  if (month) value(valueLabel(index, 'month', String(month.value)));
  if (month && decade) glue(' in ');
  if (decade) {
    if (decade.not) glue('outside ');
    glue('the ');
    value(decade.text);
  }
  const colour = labels('colour');
  if (colour) {
    glue(colour.not ? ' not in ' : ' in ');
    value(colour.text);
  }
  const story = labels('story');
  if (story) {
    glue(story.not ? ' without ' : ' carrying ');
    value('“' + story.text + '”');
  }
  const artist = labels('artist');
  const writer = labels('writer');
  if (!artist && !writer) {
    glue(' by ');
    value('anyone');
  }
  if (writer) {
    glue(writer.not ? ' with nothing by ' : ' with words by ');
    value(writer.text);
  }
  if (artist) {
    glue(writer ? ' and' : '');
    glue(artist.not ? ' not drawn by ' : ' drawn by ');
    value(artist.text);
  }
  return out;
};

export const resultsSentence = (
  state: FilterState,
  count: number,
  index?: FactsIndex,
) =>
  sentenceParts(state, count, index)
    .map((p) => p.text)
    .join('');
