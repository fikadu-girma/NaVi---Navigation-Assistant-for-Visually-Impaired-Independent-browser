import { extractPageFromDocument, stripTrackingParams } from '../../shared/extractor.js';
import { answerQuestion, explainSimply, extractKeyTerms, summarizePage } from '../../shared/ai-engine.js';

const STORAGE_KEY = 'navi-browser-state-v1';

export function detectRuntime() {
  if (typeof window !== 'undefined' && window.naviNative?.isDesktop) {
    return 'electron';
  }
  if (typeof window !== 'undefined' && window.Capacitor?.isNativePlatform?.()) {
    return 'capacitor';
  }
  return 'web';
}

export const platformBridge = {
  get runtime() {
    return detectRuntime();
  },

  get isDesktopElectron() {
    return detectRuntime() === 'electron';
  },

  get isMobileCapacitor() {
    return detectRuntime() === 'capacitor';
  },

  async fetchPage(url) {
    const cleanUrl = stripTrackingParams(url);

    // 1. Electron Desktop: fetch & extract in main process (Node + Readability + linkedom)
    if (this.isDesktopElectron) {
      return window.naviNative.fetchPage(cleanUrl);
    }

    // 2. Capacitor Mobile: native HTTP plugin bypasses CORS, parse with browser DOMParser
    if (this.isMobileCapacitor) {
      try {
        const res = await fetch(cleanUrl);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const html = await res.text();
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const page = extractPageFromDocument(doc, res.url || cleanUrl);
        return { ok: true, page };
      } catch (err) {
        return { ok: false, error: err.message || 'Unable to load webpage on mobile.' };
      }
    }

    // 3. Companion HTTP server (/api/fetch) when served by server/index.js or Vite dev proxy
    try {
      const apiRes = await fetch(`/api/fetch?url=${encodeURIComponent(cleanUrl)}`);
      if (apiRes.ok) {
        return await apiRes.json();
      }
    } catch {
      // Fallback to direct fetch if CORS allows (e.g., CORS-enabled APIs)
    }

    try {
      const directRes = await fetch(cleanUrl);
      if (!directRes.ok) throw new Error(`HTTP ${directRes.status}`);
      const html = await directRes.text();
      const doc = new DOMParser().parseFromString(html, 'text/html');
      return { ok: true, page: extractPageFromDocument(doc, cleanUrl) };
    } catch (err) {
      return {
        ok: false,
        error: `Could not reach "${cleanUrl}" in standalone web mode (${err.message}). Run Navi Desktop or the Companion Server for full CORS-free browsing.`,
      };
    }
  },

  async searchWeb(query) {
    if (this.isDesktopElectron) {
      return window.naviNative.searchWeb(query);
    }

    if (this.isMobileCapacitor) {
      try {
        const wikiUrl = `https://en.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(query)}&limit=8&namespace=0&format=json`;
        const res = await fetch(wikiUrl);
        const data = await res.json();
        const titles = data[1] || [];
        const snippets = data[2] || [];
        const urls = data[3] || [];
        return {
          ok: true,
          results: titles.map((t, i) => ({
            title: t,
            url: urls[i],
            snippet: snippets[i] || `Wikipedia entry for ${t}`,
            source: 'Wikipedia',
          })),
        };
      } catch (err) {
        return { ok: false, results: [], error: err.message };
      }
    }

    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(query)}`);
      if (res.ok) return await res.json();
    } catch {
      // Fallback to Wikipedia JSONP/CORS OpenSearch
    }

    try {
      const wikiUrl = `https://en.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(query)}&limit=8&namespace=0&format=json&origin=*`;
      const res = await fetch(wikiUrl);
      const data = await res.json();
      const titles = data[1] || [];
      const snippets = data[2] || [];
      const urls = data[3] || [];
      return {
        ok: true,
        results: titles.map((t, i) => ({
          title: t,
          url: urls[i],
          snippet: snippets[i] || `Wikipedia entry for ${t}`,
          source: 'Wikipedia',
        })),
      };
    } catch (err) {
      return { ok: false, results: [], error: err.message };
    }
  },

  async askAI({ page, question, mode = 'qa', settings = {}, activeParagraphText = '' }) {
    const provider = settings.aiProvider || 'local';

    if (provider !== 'local' && this.isDesktopElectron) {
      const context = (page?.blocks || [])
        .filter((b) => b.text)
        .map((b) => b.text)
        .join('\n\n');
      const promptMap = {
        summary: 'Summarize this webpage in 3 concise bullet points suitable for speech.',
        explain: 'Explain the main idea of this webpage in simple, plain English.',
        terms: 'List 4 to 5 key terms from this page with short definitions.',
        qa: question,
      };
      const result = await window.naviNative.askExternalAI({
        provider,
        apiKey: settings.aiApiKey,
        endpoint: settings.aiEndpoint,
        model: settings.aiModel,
        pageTitle: page?.title || 'Webpage',
        pageContext: context,
        question: promptMap[mode] || question,
      });
      if (result.ok) {
        return { answer: result.answer, citation: `Navi AI (${provider})` };
      }
    }

    // Local on-device intelligent AI engine (default & fallback)
    if (mode === 'summary') {
      return { answer: summarizePage(page).join(' '), citation: 'Local On-Device Summary' };
    }
    if (mode === 'explain') {
      return { answer: explainSimply(page, activeParagraphText), citation: 'Plain-English Guide' };
    }
    if (mode === 'terms') {
      return { answer: extractKeyTerms(page), citation: 'Extracted Key Terms' };
    }
    return answerQuestion(page, question);
  },

  async loadState() {
    if (this.isDesktopElectron) {
      const res = await window.naviNative.loadState();
      if (res?.ok && res.data) return res.data;
    }
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  },

  async saveState(state) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore quota errors
    }
    if (this.isDesktopElectron) {
      await window.naviNative.saveState(state);
    }
  },

  async setPrivacyShield(enabled) {
    if (this.isDesktopElectron) {
      await window.naviNative.setPrivacyShield(enabled);
    }
  },

  async getWebviewPreloadPath() {
    if (this.isDesktopElectron) {
      return window.naviNative.getWebviewPreloadPath();
    }
    return '';
  },
};
