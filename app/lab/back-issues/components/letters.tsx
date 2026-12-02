import { Fragment, type CSSProperties } from 'react';

/**
 * "Letter up": each glyph rises out of its own baseline mask, staggered.
 * Words stay unbroken so lines wrap where the text would.
 */
export const Letters = ({
  text,
  delay = 0,
  stagger = 22,
}: {
  text: string;
  delay?: number;
  stagger?: number;
}) => {
  const words = text.split(' ');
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
                  style={
                    {
                      animationDelay: delay + (starts[w] + c) * stagger + 'ms',
                    } as CSSProperties
                  }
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
