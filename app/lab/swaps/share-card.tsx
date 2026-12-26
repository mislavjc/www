import { ImageResponse } from 'next/og';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import type { Swap } from './data';
import { loadPhoto } from './photo-source';

export const size = { width: 1200, height: 630 };

const font = (file: string) =>
  readFile(join(process.cwd(), 'app/lab/swaps/fonts', file));

const bigSize = (swap: Swap) => {
  const longest = Math.max(swap.item.length, swap.ask.length);
  if (longest <= 16) return 64;
  if (longest <= 28) return 50;
  if (longest <= 44) return 40;
  return 32;
};

/** The 1200×630 share card for one swap, same two fields as the gallery. */
export async function shareCard(swap: Swap) {
  const [medium, regular, mono, photo] = await Promise.all([
    font('Geist-Medium.ttf'),
    font('Geist-Regular.ttf'),
    font('GeistMono-Regular.ttf'),
    loadPhoto(swap.slug, 1000, 'jpeg').catch(() => null),
  ]);
  const big = bigSize(swap);
  const label = {
    fontFamily: 'Geist Mono',
    fontSize: 15,
    letterSpacing: '0.06em',
    textTransform: 'uppercase' as const,
    color: '#737373',
  };

  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        background: '#fff',
        padding: 36,
        gap: 48,
        fontFamily: 'Geist',
        color: '#0a0a0a',
      }}
    >
      <div
        style={{
          display: 'flex',
          width: 470,
          height: '100%',
          background: '#f3f3f3',
          borderRadius: 36,
          padding: 16,
          flexShrink: 0,
        }}
      >
        {photo ? (
          // oxlint-disable-next-line nextjs/no-img-element
          <img
            src={`data:image/jpeg;base64,${photo.toString('base64')}`}
            alt=""
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              borderRadius: 22,
            }}
          />
        ) : (
          <div style={{ display: 'flex', alignItems: 'flex-end', ...label }}>
            The ad is gone. So is the photo.
          </div>
        )}
      </div>
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          flex: 1,
          justifyContent: 'space-between',
          paddingTop: 8,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
          <div style={{ fontSize: 26, fontWeight: 500 }}>Will Swap For</div>
          <div style={label}>{`${swap.platform} · ${swap.countryName}`}</div>
        </div>
        <div style={{ display: 'flex' }}>
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              width: '50%',
              paddingRight: 24,
              gap: 14,
            }}
          >
            <div style={label}>Offered</div>
            <div
              style={{
                fontSize: big,
                fontWeight: 500,
                letterSpacing: '-0.035em',
                lineHeight: 1.02,
                color: '#a1a1a1',
              }}
            >
              {swap.item}
            </div>
            <div style={{ fontFamily: 'Geist Mono', fontSize: 18 }}>
              {swap.price ?? 'No price given'}
            </div>
          </div>
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              width: '50%',
              paddingLeft: 24,
              gap: 14,
              borderLeft: '1px solid #e5e5e5',
            }}
          >
            <div style={{ ...label, color: '#0a0a0a' }}>Will swap for</div>
            <div
              style={{
                fontSize: big,
                fontWeight: 500,
                letterSpacing: '-0.035em',
                lineHeight: 1.02,
              }}
            >
              {swap.ask}
            </div>
          </div>
        </div>
        <div
          style={{
            display: 'flex',
            fontSize: 19,
            lineHeight: 1.35,
            color: '#737373',
          }}
        >
          {swap.askOrig.length > 140
            ? `${swap.askOrig.slice(0, 138)}…`
            : swap.askOrig}
        </div>
      </div>
    </div>,
    {
      ...size,
      fonts: [
        { name: 'Geist', data: medium, weight: 500 },
        { name: 'Geist', data: regular, weight: 400 },
        { name: 'Geist Mono', data: mono, weight: 400 },
      ],
    },
  );
}
