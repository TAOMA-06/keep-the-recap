import { handle, assetHeaders } from './server.mjs';
import { config, files } from 'virtual:assets';
const serve = (path) => {
  const entry = files[path];
  if (!entry) return null;
  const [type, string, zipped] = entry;
  const bytes = Uint8Array.from(atob(string), (c) => c.charCodeAt(0));
  const data = zipped ? new Response(bytes).body.pipeThrough(new DecompressionStream('gzip')) : bytes;
  return new Response(data, { headers: assetHeaders(path, type) });
};
export default {
  fetch(request, env) {
    return handle(request, env.DB, config, serve);
  },
};
