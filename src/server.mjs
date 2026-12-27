import { kitSample } from './tool-page.mjs';
import { stateFor, decide } from './editorial.mjs';
import { completion } from './planner.mjs';
import { page } from './pages.mjs';
import { idPattern, blank, readOnlyIds } from '../public/lib/editions.js';
const common = {
  'referrer-policy': 'no-referrer',
  'x-content-type-options': 'nosniff',
  'x-dns-prefetch-control': 'off',
};
const privateHeaders = { ...common, 'cache-control': 'no-store', 'x-robots-tag': 'noindex' };
const fail = (reason, status = 400) => Response.json({ reason }, { status, headers: privateHeaders });
const open = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, HEAD, OPTIONS',
  'access-control-allow-headers': 'Content-Type',
};
const html = (content, embed = false) =>
  new Response(content, {
    headers: {
      ...privateHeaders,
      'content-type': 'text/html; charset=utf-8',
      'content-security-policy':
        "base-uri 'none'; object-src 'none'; form-action 'self'; frame-ancestors " +
        (embed ? "'self' https: http://127.0.0.1:* http://localhost:*" : "'none'") +
        "; script-src 'self'; img-src 'self' data:; font-src 'self'",
    },
  });
export function assetHeaders(path, type) {
  const opaque = /^\/(fonts|images)\//.test(path);
  return {
    ...common,
    ...open,
    'content-type': type,
    'cache-control': opaque
      ? 'public, max-age=3600'
      : /\.(m?js|css|svg|html)$/.test(path)
        ? 'public, max-age=180'
        : 'no-cache',
  };
}
async function body(req, max) {
  if (
    !req.headers.get('content-type')?.startsWith('application/json') ||
    Number(req.headers.get('content-length')) > max
  )
    throw Error('Bad body');
  const raw = await req.text();
  if (raw.length > max) throw Error('Body too large');
  return JSON.parse(raw);
}
export async function handle(req, db, { site, origins }, asset) {
  const url = new URL(req.url),
    path = url.pathname;
  const [area, id, extra] = path.slice(1).split('/');
  const model = path === '/model/v1/chat/completions';
  if (req.method === 'HEAD') {
    const get = await handle(
      new Request(req.url, { headers: req.headers }),
      db,
      { site, origins },
      asset,
    );
    return new Response(null, { status: get.status, headers: get.headers });
  }
  if (req.method === 'OPTIONS')
    return new Response(null, {
      status: 204,
      headers: model ? { ...open, 'access-control-allow-methods': 'POST, OPTIONS' } : open,
    });
  if (req.method === 'POST') {
    if (req.headers.get('origin') !== url.origin || req.headers.has('authorization'))
      return fail('This action is only available on the publisher’s page.', 403);
    if (model) {
      try {
        return completion(await body(req, 200000));
      } catch {
        return fail('Invalid model request.');
      }
    }
    if (area !== 'decision' || extra !== undefined || !idPattern.test(id))
      return fail('Unknown action.', 404);
    let input;
    try {
      input = await body(req, 1024);
    } catch {
      return fail('Invalid edit.');
    }
    const [status, result] = await decide(db, site, id, input);
    return Response.json(result, { status, headers: privateHeaders });
  }
  if (req.method !== 'GET') return fail('Unsupported method.', 405);
  if (path === '/') return html(page(site, 'home', blank(), origins));
  if (site === 'main' && readOnlyIds(path)) return html(page(site, 'shared', blank(), origins));
  if (path === '/edition' || (area === 'edition' && extra === undefined && idPattern.test(id))) {
    const state = await stateFor(db, id);
    return html(page(site, 'edition', state, origins), true);
  }
  if (area === 'kit' && id === 'sample' && ['legacy', 'fixed', 'missing'].includes(extra))
    return html(kitSample(extra), true);
  if (path === '/kit' || path === '/kit/') return html(page(site, 'kit', blank(), origins));
  if (path === '/favicon.ico') return asset('/mark.svg');
  if (path === '/health') return Response.json({ ok: true, site }, { headers: privateHeaders });
  if (path === '/robots.txt')
    return new Response('User-agent: *\nDisallow: /edition/\nDisallow: /review/\n', { headers: common });
  return (await asset(path)) || fail('Page not found.', 404);
}
