// mislavjc.com/constellator, the project page that lives on the monitor (same content as WWW-9's prototype tab)
const STARS = 837;
const LATEST: [string, number, string][] = [
  ['lochie/torph', 1625, 'Dependency-free animated text component.'],
  ['emilkowalski/skills', 63211, 'Skills for Designers and Engineers.'],
  ['baairon/torlink', 6746, 'A sleek, zero-setup torrent finder and downloader.'],
  ['inkeep/open-knowledge', 4960, 'Beautiful, AI-native markdown IDE and LLM wiki.'],
];
const PASSES = [
  'Pass-0 · extracting facts from READMEs',
  'Pass-1 · expanding summaries',
  'Pass-1b · refining categories',
  'Pass-2 · streamlining',
  'Pass-2.5 · category budget',
  'Pass-3 · quality assurance',
];
const fmt = (n: number) => n.toLocaleString('en-US');

// the monitor shows macOS Safari at 1600x900 CSS px (WWW-9's SafariDesk); phones seat into an iOS Safari layer instead
export const PHONE = typeof matchMedia !== 'undefined' && matchMedia('(max-width: 759px)').matches;
export const PAGE_W = 1600,
  PAGE_H = 900;
export const PAGE_CSS = `
.cst.phone{overflow-y:auto;align-content:start;padding:20px 18px;font-size:14px;line-height:20px;grid-template-columns:1fr;column-gap:0}
.cst.phone .cst-logo{width:36px;height:36px;font-size:18px;border-radius:9px}
.cst.phone h1{font-size:24px;line-height:30px}
.cst.phone header{gap:12px}
.cst.phone .cst-links{margin:14px 0 16px;gap:12px;flex-wrap:wrap}
.cst.phone .cst-links code{font-size:12px;padding:3px 8px}
.cst.phone pre{height:auto;min-height:220px;font-size:11px;line-height:16px;padding:10px 12px}
.cst.phone .cst-out{margin-top:18px}
.cst{box-sizing:border-box;width:100%;height:100%;overflow:hidden;background:#FAFAF9;color:#1C1917;font-family:Inter,ui-sans-serif,system-ui,sans-serif;padding:52px 80px;font-size:17px;line-height:25px;text-align:left;display:grid;grid-template-columns:1fr 1fr;column-gap:48px;align-content:start}
.cst *{box-sizing:border-box}
.cst header{grid-column:1/-1;display:flex;gap:18px;align-items:center}
.cst-logo{width:52px;height:52px;border-radius:12px;background:#0D1117;color:#FDE68A;display:grid;place-items:center;font-size:26px;flex:none}
.cst h1{margin:0;font-size:34px;line-height:40px;font-weight:600;letter-spacing:-.02em}
.cst header p{margin:2px 0 0;color:#57534E}
.cst-links{grid-column:1/-1;display:flex;gap:18px;align-items:center;margin:22px 0 26px}
.cst-links code{font-family:ui-monospace,'JetBrains Mono',monospace;font-size:15px;background:#F0EFEC;border:1px solid #E7E5E4;border-radius:6px;padding:5px 12px}
.cst a{color:#1C1917;text-decoration:underline;text-underline-offset:3px}
.cst a:hover{color:#002FA7}
.cst-term{background:#0D1117;border-radius:12px;overflow:hidden;box-shadow:0 10px 30px rgba(0,0,0,.12)}
.cst-bar{display:flex;align-items:center;gap:7px;height:36px;padding:0 12px;background:#161B22;color:#8B949E;font-size:13px}
.cst-bar i{width:11px;height:11px;border-radius:6px;background:#30363D}
.cst-bar span{flex:1;text-align:center;font-family:ui-monospace,monospace}
.cst-bar button{all:unset;cursor:pointer;color:#8B949E;font-size:13px;text-decoration:underline;text-underline-offset:3px;padding:6px 4px}
.cst-bar button:hover{color:#E6EDF3}
.cst pre{margin:0;padding:16px 18px 20px;height:300px;color:#E6EDF3;font:14px/22px ui-monospace,'JetBrains Mono',monospace;white-space:pre-wrap}
.cst pre .d{color:#8B949E}.cst pre .b{color:#79C0FF;font-weight:700}.cst pre .g{color:#3FB950}.cst pre .c{color:#56D4DD}
.cst-out h2{margin:0 0 8px;font-size:14px;font-weight:500;color:#78716C;text-transform:uppercase;letter-spacing:.06em}
.cst-out ul{list-style:none;margin:0;padding:0}
.cst-out li{display:grid;grid-template-columns:auto 1fr;column-gap:10px;padding:10px 0;border-top:1px solid #E7E5E4}
.cst-out li span{color:#78716C;font-size:15px;text-align:right}
.cst-out li em{grid-column:1/-1;font-style:normal;color:#57534E;font-size:15px;line-height:21px}
.cst-out{opacity:.25;transition:opacity 200ms ease-out}.cst-out.on{opacity:1}
`;

export function mountPage(el: HTMLElement, onChange: () => void, compact = false) {
  el.className = 'cst' + (compact ? ' phone' : '');
  el.innerHTML = `
    <header><span class="cst-logo">✦</span><div><h1>Constellator</h1><p>Turn your GitHub stars into a clean, categorized Awesome list.</p></div></header>
    <div class="cst-links"><code>npx constellator</code>
      <a href="https://github.com/mislavjc/constellator" target="_blank" rel="noreferrer">GitHub ↗</a>
      <a href="https://www.npmjs.com/package/constellator" target="_blank" rel="noreferrer">npm ↗</a></div>
    <div class="cst-term" aria-label="Terminal replay of npx constellator">
      <div class="cst-bar"><i></i><i></i><i></i><span>~/stars — npx constellator</span><button type="button">replay</button></div>
      <pre></pre>
    </div>
    <section class="cst-out"><h2>Latest stars it picked up</h2><ul>${LATEST.map(
      ([n, s, d]) =>
        `<li><a href="https://github.com/${n}" target="_blank" rel="noreferrer">${n}</a><span>${fmt(s)} ★</span><em>${d}</em></li>`,
    ).join('')}</ul></section>`;
  const pre = el.querySelector('pre')!,
    out = el.querySelector('.cst-out')!;
  let t = 0,
    id = 0;
  const n = 24,
    bar = (k: number) => '█'.repeat(Math.round(k * n)).padEnd(n, '░');
  const draw = () => {
    const fetched = Math.min(STARS, Math.max(0, Math.round(((t - 6) / 14) * STARS)));
    const passAt = (i: number) => 22 + i * 5;
    const done = t >= passAt(PASSES.length) + 2;
    const spin = '⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏'[t % 10];
    let h = '<span class="d">$ </span>npx constellator\n';
    if (t >= 3)
      h += `<span class="b">⭐ Constellator – ${fetched < STARS ? 'Downloading your starred repositories' : 'Repository Fetch Complete'}</span>\n`;
    if (t >= 6) h += `<span class="d">  @mislavjc </span>${bar(fetched / STARS)} ${fmt(fetched)} / ${fmt(STARS)}\n`;
    PASSES.forEach((p, i) => {
      if (t >= passAt(i))
        h += (t >= passAt(i + 1) ? '<span class="g">  ✓ </span>' : `<span class="c">  ${spin} </span>`) + p + '\n';
    });
    if (done)
      h += `<span class="g">✓ Wrote AWESOME.md</span><span class="d"> · ${fmt(STARS)} repos, categorised</span>\n`;
    pre.innerHTML = h;
    out.classList.toggle('on', done);
    onChange();
    return done;
  };
  const run = () => {
    clearInterval(id);
    t = 0;
    draw();
    id = window.setInterval(() => {
      t++;
      if (draw()) clearInterval(id);
    }, 160);
  };
  el.querySelector('button')!.addEventListener('click', run);
  return { run, stop: () => clearInterval(id) };
}
