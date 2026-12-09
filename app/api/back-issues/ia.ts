export const UA = 'BackIssuesLab/0.1 (+https://mislavjc.com/lab/back-issues)';

export const IMMUTABLE = 'public, max-age=86400, s-maxage=31536000, immutable';

export const fetchImage = async (url: string, timeout = 15_000) => {
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': UA },
      signal: AbortSignal.timeout(timeout),
      redirect: 'follow',
    });
    if (!res.ok) return null;
    return Buffer.from(await res.arrayBuffer());
  } catch {
    return null;
  }
};
