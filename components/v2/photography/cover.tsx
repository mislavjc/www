import { issue } from './data';

export const Cover = () => (
  <div className="cover ca">
    <div className="mast">
      <div className="row">
        <span>{issue.number}</span>
        <span>{issue.span}</span>
      </div>
      <h1>
        Just walking
        <br />
        and looking
      </h1>
    </div>
    <div className="riso">
      <img
        src="/v2/photography/cover-riso.webp"
        alt=""
        width={900}
        height={1273}
        decoding="async"
        draggable={false}
      />
    </div>
    <div className="row foot">
      <span>Mislav Jovanic</span>
      <span>{issue.count} photographs</span>
    </div>
    <div className="grain" />
    <div className="spine" />
  </div>
);
