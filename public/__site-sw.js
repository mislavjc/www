// Keeps each proxied site on its /__site/<id>/ proxy. The site's page drops the prefix from its URL before it boots
// (so its router sees its real paths), so every same-origin request from that page, and any request to the site's own
// origin, is routed back under the prefix here. Which site a page belongs to is recorded when it is navigated to and
// kept in the Cache API, so it survives the worker being stopped.
const SITES = { stoop: 'stoop.run', ferry: 'ferry.mislavjc.com', rack: 'rack.mislavjc.com', stamped: 'stamped.today', doseg: 'doseg.hr', photography: 'photos.mislavjc.com', acj: 'acj-aims.hr', logokod: 'logokod.hr' };
const owner = new Map();
const idOf = (p) => { const m = p.match(/^\/__site\/([a-z]+)(\/|$)/); return m && SITES[m[1]] ? m[1] : null; };
const remember = async (cid, id) => { owner.set(cid, id); (await caches.open('__site-owner')).put('/__owner/' + cid, new Response(id)); };
const recall = async (cid) => { if (owner.has(cid)) return owner.get(cid); const r = await (await caches.open('__site-owner')).match('/__owner/' + cid); const id = r ? await r.text() : null; if (id) owner.set(cid, id); return id; };
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(Promise.all([self.clients.claim(), caches.delete('__site-owner')])));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url), direct = idOf(u.pathname);
  if (direct && e.request.mode === 'navigate') { if (e.resultingClientId) e.waitUntil(remember(e.resultingClientId, direct)); return; }
  if (direct || !e.clientId) return;
  e.respondWith((async () => {
    const id = await recall(e.clientId);
    let target = null;
    if (id && u.origin === location.origin) target = `/__site/${id}${u.pathname}${u.search}`;
    else if (id && u.host.replace(/^www\./, '') === SITES[id]) target = `/__site/${id}${u.pathname}${u.search}`;
    else if (id && id !== 'stoop' && u.host.endsWith('.' + SITES[id])) target = `/__site/${id}/__host/${u.host}${u.pathname}${u.search}`;
    if (!target) return fetch(e.request);
    const headers = new Headers(e.request.headers);
    for (const key of ['cookie', 'authorization', 'proxy-authorization']) headers.delete(key);
    const init = { method: e.request.method, headers, credentials: 'omit', redirect: 'follow', signal: e.request.signal };
    if (!['GET', 'HEAD'].includes(e.request.method)) init.body = await e.request.arrayBuffer();
    const res = await fetch(target, init);
    // A module's identity is its response URL. Stoop's chunks import its entry back, so keep the URL the page asked for:
    // under the prefix the entry would run twice and break hydration.
    return id === 'stoop' && e.request.destination === 'script' ? new Response(res.body, res) : res;
  })());
});
