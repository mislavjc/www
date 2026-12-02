import { currentLocation } from 'lib/data';
import {
  SITE_EMAIL,
  SITE_HANDLE,
  SITE_JOB_TITLE,
  SITE_SOCIALS,
} from 'lib/site';
import { photographyContent } from 'lib/site-content';

import { PostcardFlip } from './postcard-flip';

const RIO = '00000000-0000-761f-bbe1-9603a1134c4e';
const R2 = 'https://r2.photography.mislavjc.com/variants';

export const Postcard = () => (
  <PostcardFlip
    photo={{
      src: `${R2}/large/webp/1280/${RIO}.webp`,
      srcSet: [640, 960]
        .map((w) => `${R2}/grid/webp/${w}/${RIO}.webp ${w}w`)
        .concat(
          [1280, 1536].map((w) => `${R2}/large/webp/${w}/${RIO}.webp ${w}w`),
        )
        .join(', '),
      caption: 'Rio de Janeiro, January 2025',
    }}
    message={`I go by Mislav, ${SITE_HANDLE} almost everywhere else. ${SITE_JOB_TITLE} in ${currentLocation}. I build for the web and spend the rest of my time at concerts, walking cities with a camera, and adding countries to a list I am trying to finish.`}
    email={SITE_EMAIL}
    links={[
      ...SITE_SOCIALS.map((s) => ({ label: s.label, url: s.url })),
      { label: 'Photography', url: photographyContent.galleryUrl },
    ]}
  />
);
