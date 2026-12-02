import { currentLocation, getCurrentProject, getLastConcert } from 'lib/data';
import { SITE_JOB_TITLE } from 'lib/site';
import { heroContent } from 'lib/site-content';

import styles from './hero.module.css';

export const Hero = () => {
  const project = getCurrentProject();
  const concert = getLastConcert();

  return (
    <header className={styles.hero}>
      <div className={styles.wall} aria-hidden>
        <div className={styles.sun} />
      </div>
      <div className={styles.desk} aria-hidden>
        <div className={styles.deskSun} />
      </div>
      <div className={styles.card}>
        <h1 className="v2-strong">Mislav</h1>
        <p>
          {SITE_JOB_TITLE}, {currentLocation}
        </p>
        <p className="v2-mute">{heroContent.headline}</p>
        <dl className={styles.facts}>
          <dt className="v2-label">Currently in</dt>
          <dd>{currentLocation}</dd>
          <dt className="v2-label">Building</dt>
          <dd>
            <a href={project.url} target="_blank" rel="noopener noreferrer">
              {project.name}
            </a>
          </dd>
          <dt className="v2-label">Last saw</dt>
          <dd>
            {concert.artist}, {concert.location}
          </dd>
        </dl>
      </div>
      <p className={`${styles.flag} v2-label`}>
        Hero · first draft, placeholder
      </p>
      <div className={styles.grain} aria-hidden />
    </header>
  );
};
