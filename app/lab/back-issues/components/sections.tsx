'use client';

import type { Run } from '../lib/data';
import { useVariant } from '../lib/variants';

import { browses } from './browse';
import { footers } from './footer';
import { heroes } from './hero';
import { navs } from './nav';
import { runViews } from './run';

export const Nav = ({ current }: { current?: string }) => {
  const { Component } = navs[useVariant('nav', navs)];
  return <Component current={current} />;
};

export const Hero = () => {
  const { Component } = heroes[useVariant('hero', heroes)];
  return <Component />;
};

export const Browse = () => {
  const { Component } = browses[useVariant('browse', browses)];
  return <Component />;
};

export const RunView = ({ run }: { run: Run }) => {
  const { Component } = runViews[useVariant('run', runViews)];
  return <Component run={run} />;
};

export const Footer = () => {
  const { Component } = footers[useVariant('footer', footers)];
  return <Component />;
};
