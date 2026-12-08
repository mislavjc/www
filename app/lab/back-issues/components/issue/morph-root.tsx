'use client';

import { useEffect } from 'react';

import { installMorph } from './morph';

import './morph.css';

/**
 * Installs the Morph's global listeners: the 600w preload on pointerover and
 * pointerdown, the pressed thumb, and the hold on Back that lets the close
 * play before the router unmounts the overlay.
 */
export const MorphRoot = () => {
  useEffect(installMorph, []);
  return null;
};
