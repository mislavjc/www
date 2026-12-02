import { VISITED_COUNTRIES } from 'lib/countries';
import { travelContent } from 'lib/site-content';

import { PassportLazy } from './passport-lazy';

import './passport.css';

export const Passport = () => (
  <figure className="pp-figure">
    <PassportLazy />
    <figcaption className="pp-caption">
      <span>{travelContent.passportIntro}</span>
      <span className="v2-label">
        {Object.keys(VISITED_COUNTRIES).length} countries
      </span>
    </figcaption>
  </figure>
);
