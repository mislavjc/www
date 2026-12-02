// Closed cover as a light static image: shown on first load until the book mounts.
export const StaticCover = () => (
  <div className="pp-root pp-static" aria-hidden="true">
    <img
      src="/v2/passport/cover@1x.webp"
      srcSet="/v2/passport/cover@1x.webp 1x, /v2/passport/cover@2x.webp 2x"
      alt=""
      width={480}
      height={682}
      fetchPriority="low"
    />
  </div>
);
