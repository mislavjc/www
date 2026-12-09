'use client';

import { useEffect } from 'react';

import { installMorph } from './morph';

import './morph.css';

/**
 * Installs the Morph's global listeners: the 600w preload on pointerover and
 * pointerdown, the pressed thumb, and the close on the browser's Back.
 */
export const MorphRoot = () => {
  useEffect(installMorph, []);
  return null;
};
