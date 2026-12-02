import { photographyContent } from 'lib/site-content';

import { ZineStage } from './stage';

import './zine.css';

export const Photography = () => (
  <div className="zine">
    <ZineStage />
    <p className="zine-more">
      <span className="v2-label">Full archive</span>
      <a href={photographyContent.galleryUrl}>photography.mislavjc.com</a>
    </p>
  </div>
);
