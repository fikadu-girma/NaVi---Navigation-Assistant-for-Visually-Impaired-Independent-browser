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

function buildAcceptLanguage(lang = 'en') {
  if (lang === 'am') return 'am-ET,am;q=0.95,en-US;q=0.8,en;q=0.7';
  if (lang === 'om') return 'om-ET,om;q=0.95,en-US;q=0.8,en;q=0.7';
  return 'en-US,en;q=0.9,am;q=0.5,om;q=0.5';
}

function getWikipediaHost(lang = 'en', query = '') {
  if (/[\u1200-\u137F]/.test(query) || lang === 'am') return 'am.wikipedia.org';
  if (lang === 'om') return 'om.wikipedia.org';
  return 'en.wikipedia.org';
}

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
export async function fetchAndExtractPage(rawUrl, { timeoutMs = 12000, fetchImpl = fetch, lang = 'en' } = {}) {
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
        'Accept-Language': buildAcceptLanguage(lang),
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

    const ytId = extractYouTubeVideoId(finalUrl);
    const socialPlatform = detectSocialPlatform(finalUrl);
    if (socialPlatform) page.socialPlatform = socialPlatform;
    if (ytId) {
      page.media = {
        platform: 'youtube',
        videoId: ytId,
        embedUrl: `https://www.youtube-nocookie.com/embed/${ytId}?enablejsapi=1&autoplay=1`,
        watchUrl: `https://www.youtube.com/watch?v=${ytId}`,
      };
    }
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
export async function searchWeb(query, fetchImpl = fetch, lang = 'en') {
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
        'Accept-Language': buildAcceptLanguage(lang),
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

  // 2. Fallback: Wikipedia OpenSearch API (language-aware: am, om, or en)
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    const wikiHost = getWikipediaHost(lang, cleanQuery);
    const wikiUrl = `https://${wikiHost}/w/api.php?action=opensearch&search=${encodeURIComponent(cleanQuery)}&limit=8&namespace=0&format=json`;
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
 * Live search autocomplete suggestions across English, Amharic, and Afaan Oromo.
 * Combines Google Suggest (language-aware hl=en/am/om) with DuckDuckGo Autocomplete
 * and Wikipedia OpenSearch fallback.
 */
export async function getSearchSuggestions(query, fetchImpl = fetch, lang = 'en') {
  const cleanQuery = (query || '').trim();
  if (!cleanQuery || cleanQuery.length < 1) return [];

  const hl = /[\u1200-\u137F]/.test(cleanQuery) || lang === 'am' ? 'am' : lang === 'om' ? 'om' : 'en';
  const results = [];
  const seen = new Set();
  const addSuggestion = (item) => {
    const val = String(item || '').trim();
    const key = val.toLowerCase();
    if (val && !seen.has(key)) {
      seen.add(key);
      results.push(val);
    }
  };

  // Query Google Suggest & DuckDuckGo Autocomplete in parallel with short timeout
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  try {
    const ggUrl = `https://suggestqueries.google.com/complete/search?client=firefox&hl=${encodeURIComponent(hl)}&q=${encodeURIComponent(cleanQuery)}`;
    const ddgUrl = `https://duckduckgo.com/ac/?q=${encodeURIComponent(cleanQuery)}&type=list`;

    const [ggRes, ddgRes] = await Promise.allSettled([
      fetchImpl(ggUrl, { signal: controller.signal, headers: { 'User-Agent': STANDARD_USER_AGENT } }).then((r) =>
        r.ok ? r.json() : null
      ),
      fetchImpl(ddgUrl, { signal: controller.signal, headers: { 'User-Agent': STANDARD_USER_AGENT } }).then((r) =>
        r.ok ? r.json() : null
      ),
    ]);

    if (ggRes.status === 'fulfilled' && Array.isArray(ggRes.value?.[1])) {
      ggRes.value[1].forEach(addSuggestion);
    }
    if (ddgRes.status === 'fulfilled' && Array.isArray(ddgRes.value?.[1])) {
      ddgRes.value[1].forEach(addSuggestion);
    }
  } catch {
    // ignore timeout/network errors
  } finally {
    clearTimeout(timer);
  }

  if (results.length > 0) {
    return results.slice(0, 8);
  }

  // Fallback: Wikipedia OpenSearch titles
  try {
    const wikiHost = getWikipediaHost(lang, cleanQuery);
    const wikiUrl = `https://${wikiHost}/w/api.php?action=opensearch&search=${encodeURIComponent(cleanQuery)}&limit=6&namespace=0&format=json`;
    const res = await fetchImpl(wikiUrl, { headers: { 'User-Agent': WIKIMEDIA_USER_AGENT } });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data?.[1])) {
        data[1].forEach(addSuggestion);
      }
    }
  } catch {
    // ignore
  }

  return results.slice(0, 8);
}

export function extractYouTubeVideoId(rawUrl) {
  try {
    const u = new URL(rawUrl);
    const host = u.hostname.replace(/^www\.|^m\./i, '').toLowerCase();
    if (host === 'youtu.be') {
      return u.pathname.split('/').filter(Boolean)[0] || '';
    }
    if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      if (u.searchParams.get('v')) return u.searchParams.get('v');
      const m = u.pathname.match(/^\/(?:shorts|embed|live)\/([^/?]+)/);
      if (m) return m[1];
    }
  } catch {
    // ignore
  }
  return '';
}

export function detectSocialPlatform(rawUrl) {
  try {
    const host = new URL(rawUrl).hostname.replace(/^www\.|^m\.|^mobile\./i, '').toLowerCase();
    if (host === 'youtube.com' || host === 'youtu.be') return 'youtube';
    if (host === 'tiktok.com') return 'tiktok';
    if (host === 'instagram.com') return 'instagram';
    if (host === 'x.com' || host === 'twitter.com') return 'x';
    if (host === 'reddit.com' || host === 'old.reddit.com') return 'reddit';
    if (host === 'facebook.com' || host === 'fb.com') return 'facebook';
  } catch {
    // ignore
  }
  return '';
}

function collectYouTubeVideosFromNode(node, out, seen) {
  if (!node || typeof node !== 'object' || out.length >= 12) return;
  if (node.videoRenderer && node.videoRenderer.videoId) {
    const vr = node.videoRenderer;
    const videoId = vr.videoId;
    if (!seen.has(videoId)) {
      seen.add(videoId);
      const title =
        vr.title?.runs?.map((r) => r.text).join('') ||
        vr.title?.simpleText ||
        'YouTube Video';
      const channel =
        vr.ownerText?.runs?.map((r) => r.text).join('') ||
        vr.longBylineText?.runs?.map((r) => r.text).join('') ||
        'YouTube Creator';
      const duration = vr.lengthText?.simpleText || 'Video';
      const views = vr.shortViewCountText?.simpleText || vr.viewCountText?.simpleText || '';
      const snippet =
        vr.detailedMetadataSnippets?.[0]?.snippetText?.runs?.map((r) => r.text).join('') ||
        `${channel} • ${duration}${views ? ' • ' + views : ''}`;
      out.push({
        videoId,
        title,
        url: `https://www.youtube.com/watch?v=${videoId}`,
        channel,
        duration,
        views,
        snippet,
        thumbnail: vr.thumbnail?.thumbnails?.[0]?.url || '',
        source: 'YouTube',
      });
    }
    return;
  }
  if (Array.isArray(node)) {
    for (const item of node) {
      if (out.length >= 12) break;
      collectYouTubeVideosFromNode(item, out, seen);
    }
    return;
  }
  for (const val of Object.values(node)) {
    if (out.length >= 12) break;
    if (val && typeof val === 'object') {
      collectYouTubeVideosFromNode(val, out, seen);
    }
  }
}

export function parseYouTubeSearchHtml(html) {
  const marker = 'var ytInitialData = ';
  let idx = html.indexOf(marker);
  if (idx === -1) {
    idx = html.indexOf('window["ytInitialData"] = ');
  }
  if (idx === -1) return [];

  const jsonStart = html.indexOf('{', idx);
  if (jsonStart === -1) return [];

  let depth = 0;
  let inString = false;
  let escaped = false;
  let jsonEnd = -1;

  for (let i = jsonStart; i < html.length; i++) {
    const ch = html[i];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (ch === '\\' && inString) {
      escaped = true;
      continue;
    }
    if (ch === '"') {
      inString = !inString;
      continue;
    }
    if (!inString) {
      if (ch === '{') depth += 1;
      else if (ch === '}') {
        depth -= 1;
        if (depth === 0) {
          jsonEnd = i + 1;
          break;
        }
      }
    }
  }

  if (jsonEnd === -1) return [];
  try {
    const data = JSON.parse(html.slice(jsonStart, jsonEnd));
    const videos = [];
    collectYouTubeVideosFromNode(data, videos, new Set());
    return videos;
  } catch {
    return [];
  }
}

export async function searchYouTube(query, fetchImpl = fetch, lang = 'en') {
  const cleanQuery = (query || '').trim();
  if (!cleanQuery) return [];

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 9000);
    const ytUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(cleanQuery)}`;
    const res = await fetchImpl(ytUrl, {
      signal: controller.signal,
      headers: {
        'User-Agent': STANDARD_USER_AGENT,
        'Accept-Language': buildAcceptLanguage(lang),
      },
    });
    clearTimeout(timer);
    if (res.ok) {
      const html = await res.text();
      const videos = parseYouTubeSearchHtml(html);
      if (videos.length > 0) return videos;
    }
  } catch {
    // Fall through to DuckDuckGo scoped search
  }

  const fallback = await searchWeb(`site:youtube.com/watch ${cleanQuery}`, fetchImpl, lang);
  return fallback.map((r) => ({
    videoId: extractYouTubeVideoId(r.url),
    title: r.title,
    url: r.url,
    channel: 'YouTube',
    duration: 'Video',
    views: '',
    snippet: r.snippet,
    source: 'YouTube',
  }));
}

export async function searchSocialPlatform(platform, query, fetchImpl = fetch, lang = 'en') {
  if (platform === 'youtube') {
    return searchYouTube(query, fetchImpl, lang);
  }
  const siteMap = {
    tiktok: 'site:tiktok.com',
    instagram: 'site:instagram.com',
    x: '(site:x.com OR site:twitter.com)',
    reddit: 'site:reddit.com',
    facebook: 'site:facebook.com',
  };
  const prefix = siteMap[platform] || '';
  const results = await searchWeb(`${prefix} ${query}`.trim(), fetchImpl, lang);
  return results.map((r) => ({
    ...r,
    source: platform ? platform.toUpperCase() : r.source,
  }));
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
