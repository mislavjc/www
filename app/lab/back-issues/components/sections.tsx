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
  return (
    <div data-fps-surface="nav" className="contents">
      <Component current={current} />
    </div>
  );
};

export const Hero = () => {
  const { Component } = heroes[useVariant('hero', heroes)];
  return (
    <div data-fps-surface="hero" className="contents">
      <Component />
    </div>
  );
};

export const Browse = () => {
  const { Component } = browses[useVariant('browse', browses)];
  return (
    <div data-fps-surface="browse" className="contents">
      <Component />
    </div>
  );
};

export const RunView = ({ run }: { run: Run }) => {
  const { Component } = runViews[useVariant('run', runViews)];
  return (
    <div data-fps-surface="run" className="contents">
      <Component run={run} />
    </div>
  );
};

export const Footer = () => {
  const { Component } = footers[useVariant('footer', footers)];
  return (
    <div data-fps-surface="footer" className="contents">
      <Component />
    </div>
  );
};
