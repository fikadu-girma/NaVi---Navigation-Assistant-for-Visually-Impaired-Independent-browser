import { parseHTML } from 'linkedom';
import { Readability } from '@mozilla/readability';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import { parseLegacyPptBuffer, parsePdfBuffer, parsePptxBuffer } from './document-reader.js';
import { extractExamFromDocument } from './exam-engine.js';
import { extractPageFromDocument, stripTrackingParams } from './extractor.js';

const STANDARD_USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36';
const WIKIMEDIA_USER_AGENT =
  'NaviAccessibleBrowser/1.0 (https://navi-browser.local; accessibility-support)';

async function fetchWikipediaViaApi(parsedUrl, fetchImpl) {
  const host = parsedUrl.hostname;
  const match = parsedUrl.pathname.match(/^\/wiki\/(.+)$/);
  if (!match) return null;

  const pageSlug = decodeURIComponent(match[1]);
  const apiUrl = `https://${host}/w/api.php?action=parse&page=${encodeURIComponent(
    pageSlug
  )}&prop=text|displaytitle&format=json&redirects=1&origin=*`;

  const res = await fetchImpl(apiUrl, {
    headers: { 'User-Agent': WIKIMEDIA_USER_AGENT, Accept: 'application/json' },
  });
  if (!res.ok) return null;

  const data = await res.json();
  if (!data?.parse?.text?.['*']) return null;

  const cleanTitle = (data.parse.displaytitle || data.parse.title || pageSlug).replace(/<[^>]+>/g, '');
  const html = `<!DOCTYPE html><html><head><title>${cleanTitle}</title></head><body><main><h1>${cleanTitle}</h1>${data.parse.text['*']}</main></body></html>`;
  const { document } = parseHTML(html);
  return extractPageFromDocument(document, parsedUrl.toString(), Readability);
}

/**
 * Fetch an external URL and parse it into Navi's Accessible PageModel.
 */
export async function fetchAndExtractPage(rawUrl, { timeoutMs = 12000, fetchImpl = fetch } = {}) {
  const targetUrl = stripTrackingParams(rawUrl);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let parsedUrl;
  try {
    parsedUrl = new URL(targetUrl);
  } catch {
    throw new Error(`Invalid URL: ${rawUrl}`);
  }

  const isWikipedia = /(^|\.)wikipedia\.org$/i.test(parsedUrl.hostname);

  try {
    const response = await fetchImpl(targetUrl, {
      signal: controller.signal,
      redirect: 'follow',
      headers: {
        'User-Agent': isWikipedia ? WIKIMEDIA_USER_AGENT : STANDARD_USER_AGENT,
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
      },
    });

    if (!response.ok) {
      if (isWikipedia && (response.status === 429 || response.status === 403)) {
        const wikiPage = await fetchWikipediaViaApi(parsedUrl, fetchImpl);
        if (wikiPage) return wikiPage;
      }
      throw new Error(`HTTP ${response.status} ${response.statusText}`);
    }

    const contentType = (response.headers.get('content-type') || '').toLowerCase();
    const finalUrl = stripTrackingParams(response.url || targetUrl);
    const lowerUrl = finalUrl.toLowerCase();

    if (contentType.includes('application/pdf') || lowerUrl.endsWith('.pdf')) {
      const buf = await response.arrayBuffer();
      const name = decodeURIComponent(finalUrl.split('/').pop() || 'Document.pdf');
      return await parsePdfBuffer(buf, name, pdfjsLib);
    }

    if (
      contentType.includes('officedocument.presentationml.presentation') ||
      lowerUrl.endsWith('.pptx')
    ) {
      const buf = await response.arrayBuffer();
      const name = decodeURIComponent(finalUrl.split('/').pop() || 'Presentation.pptx');
      return await parsePptxBuffer(buf, name, (xml) => parseHTML(xml).document);
    }

    if (contentType.includes('application/vnd.ms-powerpoint') || lowerUrl.endsWith('.ppt')) {
      const buf = await response.arrayBuffer();
      const name = decodeURIComponent(finalUrl.split('/').pop() || 'Presentation.ppt');
      return parseLegacyPptBuffer(buf, name);
    }

    if (contentType.includes('application/json') || contentType.startsWith('text/plain')) {
      const rawText = await response.text();
      return {
        url: finalUrl,
        title: finalUrl,
        siteName: new URL(finalUrl).hostname,
        byline: contentType,
        isSecure: finalUrl.startsWith('https://'),
        headings: [{ id: 'heading-1', level: 2, text: 'Document content', blockIndex: 0 }],
        landmarks: [{ role: 'main', label: 'Plain text document' }],
        images: [],
        icons: [],
        buttons: [],
        forms: [],
        links: [],
        blocks: [
          { id: 'block-1', headingId: 'heading-1', type: 'heading', level: 2, text: 'Document content', sectionTitle: 'Document content' },
          { id: 'block-2', type: 'paragraph', text: rawText.slice(0, 8000), sectionTitle: 'Document content', links: [] },
        ],
        speakableBlocks: [
          { id: 'block-2', type: 'paragraph', text: rawText.slice(0, 8000), sectionTitle: 'Document content', links: [] },
        ],
      };
    }

    const html = await response.text();
    const { document } = parseHTML(html);
    try {
      Object.defineProperty(document, 'baseURI', { value: finalUrl, configurable: true });
    } catch {
      // ignore if read-only
    }
    const page = extractPageFromDocument(document, finalUrl, Readability);
    const exam = extractExamFromDocument(document, finalUrl);
    if (exam) page.exam = exam;
    return page;
  } catch (err) {
    if (isWikipedia) {
      const wikiPage = await fetchWikipediaViaApi(parsedUrl, fetchImpl).catch(() => null);
      if (wikiPage) return wikiPage;
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Search the web via DuckDuckGo HTML with Wikipedia OpenSearch fallback.
 */
export async function searchWeb(query, fetchImpl = fetch) {
  const cleanQuery = (query || '').trim();
  if (!cleanQuery) return [];

  // 1. Try DuckDuckGo HTML endpoint
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const ddgUrl = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(cleanQuery)}`;
    const res = await fetchImpl(ddgUrl, {
      signal: controller.signal,
      headers: {
        'User-Agent': STANDARD_USER_AGENT,
        'Accept-Language': 'en-US,en;q=0.9',
      },
    });
    clearTimeout(timer);

    if (res.ok) {
      const html = await res.text();
      const { document } = parseHTML(html);
      const results = [];
      for (const item of document.querySelectorAll('.result')) {
        if (results.length >= 8) break;
        const a = item.querySelector('.result__a');
        const snippetEl = item.querySelector('.result__snippet');
        if (!a) continue;
        let href = a.getAttribute('href') || '';
        if (href.includes('uddg=')) {
          try {
            const u = new URL(href.startsWith('//') ? `https:${href}` : href);
            href = decodeURIComponent(u.searchParams.get('uddg') || href);
          } catch {
            // keep original href
          }
        }
        const title = (a.textContent || '').replace(/\s+/g, ' ').trim();
        const snippet = (snippetEl?.textContent || '').replace(/\s+/g, ' ').trim();
        if (title && /^https?:\/\//i.test(href)) {
          results.push({ title, url: stripTrackingParams(href), snippet, source: 'DuckDuckGo' });
        }
      }
      if (results.length > 0) return results;
    }
  } catch {
    // Fall through to Wikipedia OpenSearch
  }

  // 2. Fallback: Wikipedia OpenSearch API
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    const wikiUrl = `https://en.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(cleanQuery)}&limit=8&namespace=0&format=json`;
    const res = await fetchImpl(wikiUrl, {
      signal: controller.signal,
      headers: { 'User-Agent': WIKIMEDIA_USER_AGENT },
    });
    clearTimeout(timer);
    if (res.ok) {
      const data = await res.json();
      const titles = data[1] || [];
      const snippets = data[2] || [];
      const urls = data[3] || [];
      return titles.map((title, idx) => ({
        title,
        url: urls[idx],
        snippet: snippets[idx] || `Wikipedia encyclopedia entry for ${title}`,
        source: 'Wikipedia',
      }));
    }
  } catch {
    // Return empty results cleanly
  }

  return [];
}

/**
 * Submit an online HTML exam form and extract the server's confirmation page.
 */
export async function submitOnlineExam(
  { formAction, formMethod = 'POST', answers = [], pageUrl = '' },
  fetchImpl = fetch
) {
  const target = stripTrackingParams(formAction || pageUrl);
  if (!target || !/^https?:\/\//i.test(target)) {
    throw new Error('Online exam submission requires an http/https form action URL.');
  }

  const params = new URLSearchParams();
  for (const item of answers) {
    if (item?.inputName && item.value !== undefined && item.value !== null) {
      params.append(item.inputName, String(item.value));
    }
  }

  const method = String(formMethod || 'POST').toUpperCase();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);

  try {
    let fetchUrl = target;
    const init = {
      method,
      signal: controller.signal,
      redirect: 'follow',
      headers: {
        'User-Agent': STANDARD_USER_AGENT,
        Accept: 'text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8',
      },
    };

    if (method === 'GET') {
      const u = new URL(target);
      for (const [k, v] of params.entries()) {
        u.searchParams.set(k, v);
      }
      fetchUrl = u.toString();
    } else {
      init.headers['Content-Type'] = 'application/x-www-form-urlencoded;charset=UTF-8';
      init.body = params.toString();
    }

    const res = await fetchImpl(fetchUrl, init);
    const bodyText = await res.text();
    if (!res.ok) {
      throw new Error(`Exam server returned HTTP ${res.status}`);
    }

    const ct = (res.headers.get('content-type') || '').toLowerCase();
    if (ct.includes('application/json')) {
      const json = JSON.parse(bodyText);
      return {
        ok: true,
        confirmationTitle: 'Online Exam Submitted',
        confirmationSummary: json.message || json.summary || JSON.stringify(json),
      };
    }

    const { document } = parseHTML(bodyText);
    const responsePage = extractPageFromDocument(document, res.url || fetchUrl, Readability);
    const fullBody = (responsePage.speakableBlocks || []).map((b) => b.text).join(' ').trim();
    const summary = fullBody || responsePage.siteOverview?.summaryLine || responsePage.title;

    return {
      ok: true,
      confirmationTitle: responsePage.title || 'Online Exam Submitted',
      confirmationSummary: summary,
      responsePage,
    };
  } finally {
    clearTimeout(timer);
  }
}
