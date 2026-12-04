import { extractPageFromDocument, stripTrackingParams } from '../../shared/extractor.js';
import { extractExamFromDocument } from '../../shared/exam-engine.js';
import { parseLegacyPptBuffer, parsePdfBuffer, parsePlainOrHtmlDocument, parsePptxBuffer } from '../../shared/document-reader.js';
import { answerQuestion, explainSimply, extractKeyTerms, summarizePage } from '../../shared/ai-engine.js';

const STORAGE_KEY = 'navi-browser-state-v1';
const EXAM_SUBMISSIONS_KEY = 'navi-exam-submissions-v1';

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

  async fetchPage(url, lang = 'en') {
    const cleanUrl = stripTrackingParams(url);

    // 1. Electron Desktop: fetch & extract in main process (Node + Readability + linkedom)
    if (this.isDesktopElectron) {
      return window.naviNative.fetchPage(cleanUrl, lang);
    }

    // 2. Capacitor Mobile: native HTTP plugin bypasses CORS, parse with browser DOMParser
    if (this.isMobileCapacitor) {
      try {
        const res = await fetch(cleanUrl);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const html = await res.text();
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const page = extractPageFromDocument(doc, res.url || cleanUrl);
        const exam = extractExamFromDocument(doc, res.url || cleanUrl);
        if (exam) page.exam = exam;
        return { ok: true, page };
      } catch (err) {
        return { ok: false, error: err.message || 'Unable to load webpage on mobile.' };
      }
    }

    // 3. Companion HTTP server (/api/fetch) when served by server/index.js or Vite dev proxy
    try {
      const apiRes = await fetch(`/api/fetch?url=${encodeURIComponent(cleanUrl)}&lang=${encodeURIComponent(lang)}`);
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

  async searchWeb(query, lang = 'en') {
    if (this.isDesktopElectron) {
      return window.naviNative.searchWeb(query, lang);
    }

    const wikiHost = /[\u1200-\u137F]/.test(query) || lang === 'am'
      ? 'am.wikipedia.org'
      : lang === 'om'
      ? 'om.wikipedia.org'
      : 'en.wikipedia.org';

    if (this.isMobileCapacitor) {
      try {
        const wikiUrl = `https://${wikiHost}/w/api.php?action=opensearch&search=${encodeURIComponent(query)}&limit=8&namespace=0&format=json`;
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
      const res = await fetch(`/api/search?q=${encodeURIComponent(query)}&lang=${encodeURIComponent(lang)}`);
      if (res.ok) return await res.json();
    } catch {
      // Fallback to Wikipedia JSONP/CORS OpenSearch
    }

    try {
      const wikiUrl = `https://${wikiHost}/w/api.php?action=opensearch&search=${encodeURIComponent(query)}&limit=8&namespace=0&format=json&origin=*`;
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

  async suggestSearch(query, lang = 'en') {
    const q = (query || '').trim();
    if (!q) return { ok: true, suggestions: [] };

    if (this.isDesktopElectron && window.naviNative.suggestSearch) {
      try {
        return await window.naviNative.suggestSearch(q, lang);
      } catch {
        return { ok: false, suggestions: [] };
      }
    }

    if (!this.isMobileCapacitor) {
      try {
        const res = await fetch(`/api/suggest?q=${encodeURIComponent(q)}&lang=${encodeURIComponent(lang)}`);
        if (res.ok) return await res.json();
      } catch {
        // Fallback to Wikipedia OpenSearch
      }
    }

    try {
      const wikiHost = /[\u1200-\u137F]/.test(q) || lang === 'am'
        ? 'am.wikipedia.org'
        : lang === 'om'
        ? 'om.wikipedia.org'
        : 'en.wikipedia.org';
      const wikiUrl = `https://${wikiHost}/w/api.php?action=opensearch&search=${encodeURIComponent(q)}&limit=6&namespace=0&format=json&origin=*`;
      const res = await fetch(wikiUrl);
      const data = await res.json();
      return { ok: true, suggestions: Array.isArray(data?.[1]) ? data[1] : [] };
    } catch {
      return { ok: false, suggestions: [] };
    }
  },

  onOpenUrlInNavi(callback) {
    if (this.isDesktopElectron && window.naviNative.onOpenUrlInNavi) {
      return window.naviNative.onOpenUrlInNavi(callback);
    }
    return () => {};
  },

  async searchSocial(platform, query, lang = 'en') {
    if (this.isDesktopElectron) {
      return window.naviNative.searchSocial(platform, query, lang);
    }

    if (!this.isMobileCapacitor) {
      try {
        const res = await fetch(
          `/api/search-social?platform=${encodeURIComponent(platform)}&q=${encodeURIComponent(query)}&lang=${encodeURIComponent(lang)}`
        );
        if (res.ok) return await res.json();
      } catch {
        // Fall through
      }
    }

    const sitePrefix =
      platform === 'youtube'
        ? 'site:youtube.com/watch'
        : platform === 'tiktok'
        ? 'site:tiktok.com'
        : platform === 'instagram'
        ? 'site:instagram.com'
        : platform === 'x'
        ? 'site:x.com'
        : '';
    return this.searchWeb(`${sitePrefix} ${query}`.trim(), lang);
  },

  async getAiDefaults() {
    if (this.isDesktopElectron && window.naviNative.getAiDefaults) {
      try {
        return await window.naviNative.getAiDefaults();
      } catch {
        return null;
      }
    }
    if (!this.isMobileCapacitor) {
      try {
        const res = await fetch('/api/ai-defaults');
        if (res.ok) return await res.json();
      } catch {
        // ignore if standalone static hosting without companion server
      }
    }
    return null;
  },

  async askAI({ page, question, mode = 'qa', settings = {}, activeParagraphText = '' }) {
    const provider = settings.aiProvider || 'local';
    const lang = settings.language || 'en';

    if (provider !== 'local') {
      const context = (page?.blocks || [])
        .filter((b) => b.text)
        .map((b) => b.text)
        .join('\n\n');
      const promptMap = {
        summary: 'Summarize this webpage in 3 concise bullet points suitable for speech.',
        explain: 'Explain the main idea of this webpage in simple, plain language.',
        terms: 'List 4 to 5 key terms from this page with short definitions.',
        qa: question,
      };
      const payload = {
        provider,
        apiKey: settings.aiApiKey,
        endpoint: settings.aiEndpoint,
        model: settings.aiModel,
        pageTitle: page?.title || 'Webpage',
        pageContext: context,
        question: promptMap[mode] || question,
        language: lang,
      };

      if (this.isDesktopElectron) {
        const result = await window.naviNative.askExternalAI(payload);
        if (result?.ok) {
          return { answer: result.answer, citation: `Navi AI (${provider})` };
        }
      } else if (!this.isMobileCapacitor) {
        try {
          const res = await fetch('/api/ask-ai', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });
          const result = await res.json();
          if (res.ok && result?.ok) {
            return { answer: result.answer, citation: `Navi AI (${provider})` };
          }
        } catch {
          // Fall back to local AI cleanly
        }
      }
    }

    // Local on-device intelligent AI engine (default & fallback)
    if (mode === 'summary') {
      const citation = lang === 'am' ? 'በመሣሪያ ላይ ያለ ማጠቃለያ' : lang === 'om' ? 'Cuunfaa meeshaa irraa' : 'Local On-Device Summary';
      return { answer: summarizePage(page, lang).join(' '), citation };
    }
    if (mode === 'explain') {
      const citation = lang === 'am' ? 'ቀላል ማብራሪያ' : lang === 'om' ? 'Ibsa Salphaa' : 'Plain-Language Guide';
      return { answer: explainSimply(page, activeParagraphText, lang), citation };
    }
    if (mode === 'terms') {
      const citation = lang === 'am' ? 'ቁልፍ ቃላት' : lang === 'om' ? 'Jechoota Ijoo' : 'Extracted Key Terms';
      return { answer: extractKeyTerms(page, lang), citation };
    }
    return answerQuestion(page, question, lang);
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

  async openLocalFile() {
    if (this.isDesktopElectron) {
      return window.naviNative.openLocalFile();
    }

    return new Promise((resolve) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.pdf,.pptx,.ppt,.txt,.md,.json,.html,.htm';
      input.onchange = async () => {
        const file = input.files?.[0];
        if (!file) {
          resolve({ ok: false, canceled: true });
          return;
        }
        try {
          const name = file.name;
          const lower = name.toLowerCase();
          const buffer = await file.arrayBuffer();
          let page;

          if (lower.endsWith('.pdf')) {
            const pdfjsLib = await import('pdfjs-dist/legacy/build/pdf.mjs');
            pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
              'pdfjs-dist/legacy/build/pdf.worker.min.mjs',
              import.meta.url
            ).toString();
            page = await parsePdfBuffer(buffer, name, pdfjsLib);
          } else if (lower.endsWith('.pptx')) {
            page = await parsePptxBuffer(buffer, name, (xml) => new DOMParser().parseFromString(xml, 'text/xml'));
          } else if (lower.endsWith('.ppt')) {
            page = parseLegacyPptBuffer(buffer, name);
          } else {
            const text = new TextDecoder('utf-8').decode(buffer);
            page = parsePlainOrHtmlDocument(text, name, (html) => new DOMParser().parseFromString(html, 'text/html'));
          }

          resolve({ ok: true, page });
        } catch (err) {
          resolve({ ok: false, error: err.message || 'Unable to parse selected file.' });
        }
      };
      input.click();
    });
  },

  async saveExamSubmission(receipt) {
    try {
      const existing = JSON.parse(localStorage.getItem(EXAM_SUBMISSIONS_KEY) || '[]');
      existing.unshift(receipt);
      localStorage.setItem(EXAM_SUBMISSIONS_KEY, JSON.stringify(existing.slice(0, 100)));
    } catch {
      // ignore storage quota errors
    }
    if (this.isDesktopElectron) {
      return window.naviNative.saveExamSubmission(receipt);
    }
    return { ok: true };
  },

  async submitOnlineExam(payload) {
    if (this.isDesktopElectron) {
      return window.naviNative.submitOnlineExam(payload);
    }

    if (this.isMobileCapacitor) {
      try {
        const params = new URLSearchParams();
        for (const item of payload.answers || []) {
          if (item?.inputName && item.value !== undefined) {
            params.append(item.inputName, String(item.value));
          }
        }
        const method = String(payload.formMethod || 'POST').toUpperCase();
        let target = payload.formAction || payload.pageUrl;
        const init = { method };
        if (method === 'GET') {
          const u = new URL(target);
          for (const [k, v] of params.entries()) u.searchParams.set(k, v);
          target = u.toString();
        } else {
          init.headers = { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' };
          init.body = params.toString();
        }
        const res = await fetch(target, init);
        const html = await res.text();
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const page = extractPageFromDocument(doc, res.url || target);
        return {
          ok: res.ok,
          confirmationTitle: page.title,
          confirmationSummary: page.siteOverview?.summaryLine || page.speakableBlocks?.[0]?.text || page.title,
          responsePage: page,
        };
      } catch (err) {
        return { ok: false, error: err.message || 'Mobile online submission failed.' };
      }
    }

    try {
      const res = await fetch('/api/submit-exam', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      return await res.json();
    } catch (err) {
      return { ok: false, error: err.message || 'Online exam submission failed.' };
    }
  },
};
