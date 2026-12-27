import { createServer } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { Readable } from 'node:stream';
import { readFileSync, existsSync, statSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { targets, prepare, origins, typeOf } from './assets.mjs';
import { assetHeaders, handle } from '../src/server.mjs';

export function database(path = ':memory:') {
  const db = new DatabaseSync(path);
  db.exec(readFileSync('drizzle/0000_editions.sql', 'utf8'));
  return {
    close: () => db.close(),
    prepare(sql) {
      const stmt = db.prepare(sql);
      return {
        bind(...params) {
          return { first: () => stmt.get(...params), run: () => ({ meta: stmt.run(...params) }) };
        },
      };
    },
  };
}

export async function serve(localOrigins = origins(true), temporary = false) {
  mkdirSync('.local', { recursive: true });
  const servers = [];
  for (const site of Object.keys(targets)) {
    const origin = localOrigins[site],
      dir = resolve('.local/' + (temporary ? 'test-' : '') + site);
    prepare(dir, site, localOrigins);
    const db = site === 'main' ? null : database(temporary ? ':memory:' : '.local/' + site + '.sqlite');
    const assets = (path) => {
      if (!/^\/[A-Za-z0-9_./-]+$/.test(path) || path.includes('..')) return null;
      const name = existsSync('public' + path) ? 'public' + path : dir + path;
      if (!existsSync(name) || !statSync(name).isFile()) return null;
      return new Response(readFileSync(name), { headers: assetHeaders(path, typeOf(path)) });
    };
    const server = createServer(async (req, res) => {
      try {
        const bytes = [];
        for await (const chunk of req) bytes.push(chunk);
        const request = new Request(new URL(req.url, origin), {
          method: req.method,
          headers: req.headers,
          ...(bytes.length ? { body: Buffer.concat(bytes) } : {}),
        });
        const reply = await handle(request, db, { site, origins: localOrigins }, assets);
        res.writeHead(reply.status, Object.fromEntries(reply.headers));
        if (reply.body) Readable.fromWeb(reply.body).pipe(res);
        else res.end();
      } catch (e) {
        console.error(e.message);
        res.writeHead(500);
        res.end('Could not load this page.');
      }
    });
    await new Promise((ok, fail) => {
      server.once('error', fail);
      server.listen(Number(new URL(origin).port), '127.0.0.1', ok);
    });
    servers.push(() => {
      server.close();
      server.closeAllConnections();
      db?.close();
    });
  }
  console.log('Print publishers are ready', localOrigins);
  return () => servers.forEach((close) => close());
}
if (import.meta.main) await serve();
