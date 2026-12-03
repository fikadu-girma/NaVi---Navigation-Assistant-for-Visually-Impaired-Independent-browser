import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fetchAndExtractPage, searchWeb } from '../shared/web-service.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, '../dist');
const PORT = Number(process.env.NAVI_PORT || 4173);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
};

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  });
  res.end(JSON.stringify(data));
}

function serveStatic(reqPath, res) {
  let cleanPath = reqPath.split('?')[0];
  if (cleanPath === '/') cleanPath = '/index.html';
  const target = path.normalize(path.join(DIST_DIR, cleanPath));
  if (!target.startsWith(DIST_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.readFile(target, (err, content) => {
    if (err) {
      // Fallback to index.html for SPA paths
      fs.readFile(path.join(DIST_DIR, 'index.html'), (idxErr, idxContent) => {
        if (idxErr) {
          res.writeHead(404);
          res.end('Navi frontend not built yet. Run "npm run build" first.');
          return;
        }
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(idxContent);
      });
      return;
    }
    const ext = path.extname(target).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
    res.end(content);
  });
}

export function startCompanionServer(port = PORT) {
  const server = http.createServer(async (req, res) => {
    if (req.method === 'OPTIONS') {
      sendJson(res, 204, {});
      return;
    }

    const reqUrl = new URL(req.url || '/', `http://127.0.0.1:${port}`);

    if (reqUrl.pathname === '/api/health') {
      sendJson(res, 200, { ok: true, service: 'navi-companion', version: '1.0.0' });
      return;
    }

    if (reqUrl.pathname === '/api/fetch') {
      const target = reqUrl.searchParams.get('url');
      if (!target || !/^https?:\/\//i.test(target)) {
        sendJson(res, 400, { ok: false, error: 'A valid http/https url parameter is required.' });
        return;
      }
      try {
        const page = await fetchAndExtractPage(target);
        sendJson(res, 200, { ok: true, page });
      } catch (err) {
        sendJson(res, 502, { ok: false, error: err.message || 'Unable to load webpage.' });
      }
      return;
    }

    if (reqUrl.pathname === '/api/search') {
      const query = reqUrl.searchParams.get('q') || '';
      try {
        const results = await searchWeb(query);
        sendJson(res, 200, { ok: true, results });
      } catch (err) {
        sendJson(res, 502, { ok: false, error: err.message || 'Search failed.' });
      }
      return;
    }

    serveStatic(reqUrl.pathname, res);
  });

  server.listen(port, '0.0.0.0', () => {
    console.log(`Navi Browser Mobile & Web Companion running at http://localhost:${port}`);
  });

  return server;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  startCompanionServer();
}
