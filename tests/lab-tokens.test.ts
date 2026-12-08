import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'vite-plus/test';

import { oklchToRgb, toHex } from 'lib/lab/color';
import {
  color,
  duration,
  ease,
  hex,
  radius,
  space,
  type,
  weight,
} from 'lib/lab/tokens';

const css = readFileSync('lib/lab/tokens.css', 'utf8');
const root = css.slice(css.indexOf('.ds-root {'), css.indexOf('}'));
const declared = new Map(
  [...root.matchAll(/(--ds-[a-z0-9-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2]]),
);

const token = (name: string): string => {
  const value = declared.get('--ds-' + name);
  assert.ok(value, '--ds-' + name + ' is not declared in tokens.css');
  const alias = value.match(/^var\(--ds-([a-z0-9-]+)\)$/);
  return alias ? token(alias[1]) : value;
};

const kebab = (name: string) =>
  name.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase());

const clampAt = (value: string, width: number) => {
  const [min, base, vw, max] = value
    .match(/clamp\(([\d.]+)rem, ([\d.]+)rem \+ ([\d.]+)vw, ([\d.]+)rem\)/)!
    .slice(1)
    .map(Number);
  return Math.round(
    Math.min(max * 16, Math.max(min * 16, base * 16 + (width * vw) / 100)),
  );
};

/**
 * Lab routes that have moved onto the shared tokens. A lab joins this list in
 * the same change that migrates it, and from then on may not hardcode colour,
 * font size, easing or duration.
 */
const migrated = [
  'app/lab/ds',
  ...[
    'components/browse',
    'components/footer',
    'components/issue-page',
    'components/nav',
    'components/person',
    'components/search',
    'components/shelf',
    'components/wall',
    'people',
    'search',
  ].map((dir) => 'app/lab/back-issues/' + dir),
];

const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return files(path);
    return /\.(tsx?|css)$/.test(path) ? [path] : [];
  });

const banned: [RegExp, string][] = [
  [/#[0-9a-f]{3,8}\b/i, 'raw hex colour'],
  [/\b(rgba?|hsla?|oklch)\(/, 'raw colour function'],
  [/text-\[\d/, 'arbitrary font size'],
  [/font-size\s*:|fontSize/, 'font size outside the scale'],
  [/duration-\[\d|\d+ms\b/, 'raw duration'],
  [/cubic-bezier\(/, 'raw easing'],
];

describe('lab tokens', () => {
  it('mirrors every colour in tokens.ts', () => {
    for (const [name, value] of Object.entries(color)) {
      assert.equal(token(kebab(name)), value, name);
    }
  });

  it('keeps the hex twins equal to their OKLCH values', () => {
    for (const [name, value] of Object.entries(color)) {
      assert.equal(
        toHex(oklchToRgb(value)),
        hex[name as keyof typeof hex],
        name,
      );
    }
  });

  it('mirrors the type scale', () => {
    for (const step of ['display', 'title'] as const) {
      for (const width of [320, 768, 1024, 1440, 2560]) {
        assert.equal(
          clampAt(token(step + '-size'), width),
          type[step].size(width),
          step + ' at ' + width,
        );
      }
      assert.equal(Number(token(step + '-leading')), type[step].leading);
      assert.equal(
        Number.parseFloat(token(step + '-tracking')),
        type[step].tracking,
      );
    }
    assert.equal(token('body-size'), type.body.size / 16 + 'rem');
    assert.equal(token('label-size'), type.label.size / 16 + 'rem');
    assert.equal(Number(token('body-leading')), type.body.leading);
    assert.equal(Number(token('label-leading')), type.label.leading);
    assert.equal(
      Number.parseFloat(token('label-tracking')),
      type.label.tracking,
    );
    assert.equal(Number.parseFloat(token('num-tracking')), type.num.tracking);
    assert.equal(Number(token('regular')), weight.regular);
    assert.equal(Number(token('medium')), weight.medium);
    assert.equal(Number(token('strong')), weight.strong);
  });

  it('mirrors space, radius and motion', () => {
    for (const [step, px] of Object.entries(space)) {
      assert.equal(token('space-' + step), px + 'px');
    }
    for (const [name, px] of Object.entries(radius)) {
      assert.equal(token('radius-' + name), px + 'px');
    }
    for (const [name, seconds] of Object.entries(duration)) {
      assert.equal(token('duration-' + name), seconds * 1000 + 'ms');
    }
    for (const [name, curve] of Object.entries(ease)) {
      assert.equal(
        token('ease-' + name),
        'cubic-bezier(' + curve.join(', ') + ')',
      );
    }
  });

  it('keeps migrated lab routes on the tokens', () => {
    const offences = migrated.flatMap(files).flatMap((path) =>
      readFileSync(path, 'utf8')
        .split('\n')
        .flatMap((line, index) =>
          banned
            .filter(([pattern]) => pattern.test(line))
            .map(([, why]) => path + ':' + (index + 1) + ' ' + why),
        ),
    );
    assert.deepEqual(offences, []);
  });
});
