import {
  VISITED_COUNTRIES,
  VISITED_COUNTRY_COUNT,
  VISITED_STAMP_CODES,
} from 'lib/countries';

import { GlobeStage } from './stage';

import styles from './globe.module.css';

const names = VISITED_STAMP_CODES.map(
  (code) => VISITED_COUNTRIES[code].name,
).toSorted((a, b) => a.localeCompare(b));

export const Globe = () => (
  <div className={styles.root}>
    <GlobeStage
      alt={`An ASCII desk globe on a steel stand, with the ${VISITED_COUNTRY_COUNT} countries Mislav has visited set in blue.`}
    />
    <div className={styles.caption}>
      <p>
        <span className="v2-strong">{VISITED_COUNTRY_COUNT} countries</span>{' '}
        <span className="v2-label">5 continents</span>
      </p>
      <p className="v2-mute">
        <span className={styles.fine}>
          Drag to spin. Flick it. Click a blue country to turn it to you.
        </span>
        <span className={styles.coarse}>
          Swipe to spin. Tap a blue country.
        </span>
      </p>
    </div>
    <ul className={styles.list} aria-label="Countries visited">
      {names.map((name) => (
        <li key={name}>{name}</li>
      ))}
    </ul>
  </div>
);
