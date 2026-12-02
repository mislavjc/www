'use client';

import { useState } from 'react';
import { m, useReducedMotion } from 'motion/react';

import styles from './postcard.module.css';

type Props = {
  photo: { src: string; srcSet: string; caption: string };
  message: string;
  email: string;
  links: { label: string; url: string }[];
};

export const PostcardFlip = ({ photo, message, email, links }: Props) => {
  const [front, setFront] = useState(false);
  const reduced = useReducedMotion();

  return (
    <div className={styles.wrap}>
      <div className={styles.scene}>
        <m.div
          className={styles.card}
          animate={{ rotateY: front ? 180 : 0 }}
          transition={
            reduced
              ? { duration: 0 }
              : { type: 'spring', stiffness: 120, damping: 18 }
          }
        >
          <div className={styles.back} aria-hidden={front}>
            <div className={styles.message}>
              <p>{message}</p>
              <p className="v2-mute">— Mislav</p>
            </div>
            <div className={styles.divider} aria-hidden />
            <div className={styles.address}>
              <div className={styles.stampRow}>
                <span className={styles.postmark} aria-hidden>
                  <span>ZAGREB</span>
                  <span>HRVATSKA</span>
                </span>
                <span className={styles.stamp} aria-hidden>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={photo.src.replace(
                      '/large/webp/1280/',
                      '/grid/webp/320/',
                    )}
                    alt=""
                  />
                </span>
              </div>
              <ul className={styles.lines}>
                <li>
                  <a href={`mailto:${email}`} className="v2-strong">
                    {email}
                  </a>
                </li>
                {links.map((link) => (
                  <li key={link.url}>
                    <a
                      href={link.url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <div className={styles.front} aria-hidden={!front}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={photo.src}
              srcSet={photo.srcSet}
              sizes="(max-width: 760px) 90vw, 640px"
              alt={photo.caption}
              loading="lazy"
              decoding="async"
            />
            <span className={styles.caption}>{photo.caption}</span>
          </div>
        </m.div>
      </div>
      <button
        type="button"
        className={styles.turn}
        onClick={() => setFront((v) => !v)}
      >
        Turn over
      </button>
      <p className="v2-label">About · first draft, placeholder</p>
    </div>
  );
};
