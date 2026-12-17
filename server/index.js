import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getExternalAiDefaults, handleExternalAI, loadEnvFile } from '../shared/external-ai.js';
import { fetchAndExtractPage, getSearchSuggestions, searchSocialPlatform, searchWeb, submitOnlineExam } from '../shared/web-service.js';

loadEnvFile();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, '../dist');
const PORT = Number(process.env.NAVI_PORT || 4173);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8', // pdf.js worker for the PDF reader
  '.wasm': 'application/wasm',
  '.map': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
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

    if (reqUrl.pathname === '/api/ai-defaults') {
      sendJson(res, 200, getExternalAiDefaults());
      return;
    }

    if (reqUrl.pathname === '/api/ask-ai' && req.method === 'POST') {
      let body = '';
      req.on('data', (chunk) => {
        body += chunk;
      });
      req.on('end', async () => {
        try {
          const payload = JSON.parse(body || '{}');
          const answer = await handleExternalAI(payload);
          sendJson(res, 200, { ok: true, answer });
        } catch (err) {
          sendJson(res, 502, { ok: false, error: err.message || 'AI request failed.' });
        }
      });
      return;
    }

    if (reqUrl.pathname === '/api/fetch') {
      const target = reqUrl.searchParams.get('url');
      const lang = reqUrl.searchParams.get('lang') || 'en';
      if (!target || !/^https?:\/\//i.test(target)) {
        sendJson(res, 400, { ok: false, error: 'A valid http/https url parameter is required.' });
        return;
      }
      try {
        const page = await fetchAndExtractPage(target, { lang });
        sendJson(res, 200, { ok: true, page });
      } catch (err) {
        sendJson(res, 502, { ok: false, error: err.message || 'Unable to load webpage.' });
      }
      return;
    }

    if (reqUrl.pathname === '/api/search') {
      const query = reqUrl.searchParams.get('q') || '';
      const lang = reqUrl.searchParams.get('lang') || 'en';
      try {
        const results = await searchWeb(query, fetch, lang);
        sendJson(res, 200, { ok: true, results });
      } catch (err) {
        sendJson(res, 502, { ok: false, error: err.message || 'Search failed.' });
      }
      return;
    }

    if (reqUrl.pathname === '/api/suggest') {
      const query = reqUrl.searchParams.get('q') || '';
      const lang = reqUrl.searchParams.get('lang') || 'en';
      try {
        const suggestions = await getSearchSuggestions(query, fetch, lang);
        sendJson(res, 200, { ok: true, suggestions });
      } catch {
        sendJson(res, 200, { ok: false, suggestions: [] });
      }
      return;
    }

    if (reqUrl.pathname === '/api/search-social') {
      const platform = reqUrl.searchParams.get('platform') || 'youtube';
      const query = reqUrl.searchParams.get('q') || '';
      const lang = reqUrl.searchParams.get('lang') || 'en';
      try {
        const results = await searchSocialPlatform(platform, query, fetch, lang);
        sendJson(res, 200, { ok: true, results });
      } catch (err) {
        sendJson(res, 502, { ok: false, error: err.message || 'Social search failed.' });
      }
      return;
    }

    if (reqUrl.pathname === '/api/submit-exam' && req.method === 'POST') {
      let body = '';
      req.on('data', (chunk) => {
        body += chunk;
      });
      req.on('end', async () => {
        try {
          const payload = JSON.parse(body || '{}');
          const result = await submitOnlineExam(payload);
          sendJson(res, 200, result);
        } catch (err) {
          sendJson(res, 502, { ok: false, error: err.message || 'Exam submission failed.' });
        }
      });
      return;
    }

    if (reqUrl.pathname === '/online-exam' && req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(`<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><title>Accessible Online Web Exam — Navi</title></head><body><main>
        <h1>Accessible Online Web Exam</h1>
        <p>Prepared with semantic ARIA landmarks, fieldsets, and radio controls for screen-reader and voice navigation.</p>
        <form action="/online-exam/submit" method="post">
          <fieldset>
            <legend>1. Which HTML attribute provides an accessible text label for a button that contains only an icon?</legend>
            <label><input type="radio" name="q1" value="A"> placeholder</label><br>
            <label><input type="radio" name="q1" value="B"> aria-label</label><br>
            <label><input type="radio" name="q1" value="C"> tabindex</label>
          </fieldset>
          <fieldset>
            <legend>2. Which ARIA attribute announces dynamic status updates without moving keyboard focus?</legend>
            <label><input type="radio" name="q2" value="A"> aria-live="polite"</label><br>
            <label><input type="radio" name="q2" value="B"> aria-hidden="true"</label><br>
            <label><input type="radio" name="q2" value="C"> aria-disabled="true"</label>
          </fieldset>
          <fieldset>
            <legend>3. Briefly describe one way voice-first browsers help blind students take online exams independently.</legend>
            <textarea name="q3" rows="3"></textarea>
          </fieldset>
          <button type="submit">Submit Online Exam</button>
        </form>
      </main></body></html>`);
      return;
    }

    if (reqUrl.pathname === '/online-exam/submit' && req.method === 'POST') {
      let body = '';
      req.on('data', (chunk) => {
        body += chunk;
      });
      req.on('end', () => {
        const params = new URLSearchParams(body);
        const q1 = params.get('q1') || '';
        const q2 = params.get('q2') || '';
        const q3 = params.get('q3') || '';
        let score = 0;
        if (q1.toUpperCase() === 'B') score += 1;
        if (q2.toUpperCase() === 'A') score += 1;
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(`<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><title>Online Exam Submission Confirmed</title></head><body><main>
          <h1>Online Exam Submission Confirmed</h1>
          <p>Your online exam answers were received and graded by the server. Objective score: ${score} out of 2 correct. Question 3 written response recorded (${q3 ? 'provided' : 'blank'}).</p>
        </main></body></html>`);
      });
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
