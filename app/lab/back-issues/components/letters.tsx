import { Fragment } from 'react';

const SPREAD = 120;

/**
 * "Letter up": each glyph fades and rises out of its own baseline mask. The
 * stagger is squeezed so delay + spread stays within SPREAD ms, so with the
 * 480ms glyph in back-issues.css a headline finishes in about 600ms.
 * Words stay unbroken so lines wrap where the text would.
 */
export const Letters = ({
  text,
  delay = 0,
  stagger = 18,
}: {
  text: string;
  delay?: number;
  stagger?: number;
}) => {
  const words = text.split(' ');
  const glyphs = words.reduce((n, word) => n + word.length, 0);
  const start = Math.min(delay, SPREAD);
  const step =
    glyphs > 1 ? Math.min(stagger, (SPREAD - start) / (glyphs - 1)) : 0;
  const starts = words.map((_, w) =>
    words.slice(0, w).reduce((n, word) => n + word.length, 0),
  );
  return (
    <span aria-label={text}>
      {words.map((word, w) => (
        <Fragment key={w}>
          <span aria-hidden style={{ whiteSpace: 'nowrap' }}>
            {word.split('').map((char, c) => (
              <span key={c} className="bi-letter">
                <span
                  style={{
                    animationDelay:
                      Math.round(start + (starts[w] + c) * step) + 'ms',
                  }}
                >
                  {char}
                </span>
              </span>
            ))}
          </span>
          {w < words.length - 1 ? ' ' : null}
        </Fragment>
      ))}
    </span>
  );
};
