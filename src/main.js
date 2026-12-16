import './styles/main.css';
import { normalizeUrlInput } from '../shared/extractor.js';
import {
  buildGuidePage,
  buildHomePage,
  buildPracticeExamPage,
  buildSearchResultsPage,
  buildWelcomePage,
  buildYouTubeSearchPage,
  getNavigationGuideSections,
  getQuickSites,
} from '../shared/default-pages.js';
import { getLanguageMeta, normalizeAppLanguage, t } from '../shared/i18n.js';
import {
  buildElementDirectorySpeech,
  buildSearchResultsSpeech,
  matchPageElement,
  parseVoiceCommand,
  summarizePage,
} from '../shared/ai-engine.js';
import {
  formatExamReviewSpeech,
  formatQuestionForSpeech,
  generateStudyQuizFromPage,
  gradeAndSummarizeSubmission,
  parseExamVoiceReply,
} from '../shared/exam-engine.js';
import { platformBridge } from './platform/bridge.js';
import {
  describeResolvedVoice,
  formatAccentLabel,
  NaviTTSEngine,
  resolveBestVoice,
  SPEECH_SPEEDS,
} from './engines/tts.js';
import { NaviVoiceEngine } from './engines/voice.js';
import { createInitialStore, createTab, getActiveTab } from './state/store.js';
import {
  buildVoiceOptionsMarkup,
  escapeHtml,
  mountBrowserShell,
  renderAiDrawer,
  renderMobileDock,
  renderModal,
  renderOmniboxSuggestions,
  renderReader,
  renderTabStrip,
  renderToolbar,
  renderVoiceSuggestions,
} from './ui/renderers.js';

const state = createInitialStore();
state.omnibox = { open: false, query: '', items: [], activeIndex: -1 };
state.voiceSuggestions = { items: [] };
let webviewEl = null;
let webviewPreloadPath = '';
let lastWebviewUrl = '';
let omniboxSuggestTimer = null;
let omniboxSeq = 0;
let voiceSuggestTimer = null;
let voiceSuggestSeq = 0;

const tts = new NaviTTSEngine({
  onStateChange: (status, idx) => {
    state.speechStatus = status;
    const lang = normalizeAppLanguage(state.settings.language);
    const tab = getActiveTab(state);
    const total = tab.page?.speakableBlocks?.length || 0;
    if (status === 'speaking') {
      state.stickyStatus = '';
      state.statusText = t(lang, 'statusSpeaking', { current: idx + 1, total });
    } else if (status === 'paused') {
      state.stickyStatus = '';
      state.statusText = t(lang, 'statusPaused', { current: idx + 1, total });
    } else {
      // Keep an error message (e.g. a file that failed to open) visible after it has been spoken
      state.statusText = state.stickyStatus || t(lang, 'statusReadyBlocks', { total });
    }
    renderToolbar(state);
    renderReader(state);
    renderMobileDock(state);
  },
  onParagraphChange: (idx, block) => {
    const tab = getActiveTab(state);
    tab.activeParagraphIndex = idx;
    const el = document.getElementById(block.id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    if (webviewEl && (state.viewMode === 'live' || state.viewMode === 'split')) {
      try {
        webviewEl.send('navi:highlight-block', block.id);
      } catch {
        // ignore if webview not ready
      }
    }
  },
  onComplete: () => {
    const lang = normalizeAppLanguage(state.settings.language);
    state.statusText = t(lang, 'statusFinishedReading');
    renderToolbar(state);
  },
});

const voice = new NaviVoiceEngine({
  onListeningChange: (listening) => {
    state.isListening = listening;
    const lang = normalizeAppLanguage(state.settings.language);
    state.statusText = listening
      ? t(lang, 'statusListening')
      : t(lang, 'statusMicMuted');
    renderToolbar(state);
    renderMobileDock(state);
  },
  onResult: (transcript) => {
    handleVoiceTranscript(transcript);
  },
  onError: (message) => {
    state.statusText = message;
    renderToolbar(state);
    renderMobileDock(state);
    // Automatically open the accessible typed voice bar if speech API is unavailable/offline
    if (/unavailable|offline|No microphone/i.test(message)) {
      state.activeModal = 'voice';
      renderModal(state, tts.getVoices());
    }
  },
});

function applyThemeAndRootClasses() {
  const html = document.documentElement;
  html.lang = normalizeAppLanguage(state.settings.language);
  if (state.settings.theme === 'dark') {
    html.classList.add('dark');
  } else {
    html.classList.remove('dark');
  }
  syncWebviewA11y();
}

function syncWebviewA11y() {
  if (!webviewEl) return;
  try {
    webviewEl.send('navi:apply-a11y-styles', {
      highContrast: state.settings.highContrastLive,
      theme: state.settings.theme,
      dyslexiaSpacing: state.settings.dyslexiaSpacing,
    });
  } catch {
    // webview may still be loading
  }
}

function syncTtsToActiveTab() {
  const tab = getActiveTab(state);
  const blocks = tab.page?.speakableBlocks || [];
  const lang = normalizeAppLanguage(state.settings.language);
  voice.setLanguage(lang);
  tts.setLanguage(lang);
  tts.setRate(state.settings.speechRate);
  tts.setVoicePreferences({
    voiceURI: state.settings.voiceURI,
    accent: state.settings.voiceAccent,
    gender: state.settings.voiceGender,
    language: lang,
  });
  tts.loadBlocks(blocks, tab.activeParagraphIndex || 0);
}

function rebuildInternalTabForLanguage(tab, lang) {
  let rebuilt = null;
  if (tab.url === 'navi://welcome') rebuilt = buildWelcomePage(lang);
  else if (tab.url === 'navi://home') rebuilt = buildHomePage(lang);
  else if (tab.url === 'navi://guide') rebuilt = buildGuidePage(lang);
  else if (tab.url === 'navi://exam-practice') rebuilt = buildPracticeExamPage(lang);
  if (rebuilt) {
    tab.page = rebuilt;
    tab.title = rebuilt.title;
    const maxIdx = Math.max(0, (rebuilt.speakableBlocks?.length || 1) - 1);
    tab.activeParagraphIndex = Math.min(tab.activeParagraphIndex || 0, maxIdx);
  }
  tab.summaryBullets = summarizePage(tab.page, lang);
}

function setAppLanguage(newLang, announce = true) {
  const code = normalizeAppLanguage(newLang);
  const prevCode = normalizeAppLanguage(state.settings.language);
  state.settings.language = code;

  // Keep speech accent aligned if user hasn't pinned a specific non-matching accent
  const meta = getLanguageMeta(code);
  const prevMeta = getLanguageMeta(prevCode);
  if (state.settings.voiceAccent === 'auto' || state.settings.voiceAccent === prevMeta.bcp47) {
    state.settings.voiceAccent = code === 'en' ? 'auto' : meta.bcp47;
    state.settings.voiceURI = '';
  }

  for (const tab of state.tabs) {
    rebuildInternalTabForLanguage(tab, code);
  }

  tts.stop(false);
  state.speechStatus = 'idle';
  syncTtsToActiveTab();
  const msg = t(code, 'statusLanguageChanged', { name: meta.nativeLabel });
  state.statusText = msg;
  persistState();
  renderAll();
  if (announce) {
    tts.speakOneShot(msg);
  }
}

function renderAll() {
  applyThemeAndRootClasses();
  renderTabStrip(state);
  renderToolbar(state);
  renderLiveWebviewSection();
  renderReader(state);
  renderAiDrawer(state);
  renderMobileDock(state);
  renderModal(state, tts.getVoices());
}

function persistState() {
  platformBridge.saveState({
    settings: state.settings,
    bookmarks: state.bookmarks,
    historyEntries: state.historyEntries.slice(0, 60),
  });
}

function ensureElectronWebview(container) {
  if (webviewEl && container.contains(webviewEl)) return webviewEl;

  container.innerHTML = '';
  const wv = document.createElement('webview');
  wv.id = 'navi-chromium-webview';
  wv.className = 'w-full h-full';
  wv.setAttribute('partition', 'persist:navi-browser');
  if (webviewPreloadPath) {
    wv.setAttribute('preload', webviewPreloadPath);
  }
  wv.setAttribute('allowpopups', 'false');

  wv.addEventListener('did-finish-load', () => {
    syncWebviewA11y();
    try {
      wv.send('navi:extract-live-dom');
    } catch {
      // ignore
    }
  });

  wv.addEventListener('did-navigate', (e) => {
    const tab = getActiveTab(state);
    if (e.url && e.url !== 'about:blank' && tab.url !== e.url) {
      tab.url = e.url;
      lastWebviewUrl = e.url;
      if (tab.history[tab.historyIndex] !== e.url) {
        tab.history = tab.history.slice(0, tab.historyIndex + 1);
        tab.history.push(e.url);
        tab.historyIndex = tab.history.length - 1;
      }
      renderToolbar(state);
    }
  });

  wv.addEventListener('page-title-updated', (e) => {
    const tab = getActiveTab(state);
    if (e.title) {
      tab.title = e.title;
      renderTabStrip(state);
    }
  });

  wv.addEventListener('ipc-message', (event) => {
    if (event.channel === 'navi:dom-extracted' && event.args?.[0]) {
      const extracted = event.args[0];
      const tab = getActiveTab(state);
      if (extracted.blocks?.length > 0 && tab.url === extracted.url) {
        const hadExam = Boolean(tab.page?.exam);
        tab.page = extracted;
        tab.title = extracted.title || tab.title;
        tab.summaryBullets = summarizePage(extracted);
        if (extracted.mediaState) {
          state.mediaState = extracted.mediaState;
        }
        if (extracted.exam && !hadExam) {
          tab.examSession = {
            active: true,
            currentIndex: 0,
            pendingAnswer: null,
            pendingSubmit: false,
          };
        }
        syncTtsToActiveTab();
        renderTabStrip(state);
        renderReader(state);
        renderAiDrawer(state);
        if (extracted.exam && !hadExam) {
          speakCurrentExamQuestion(`Online exam detected: ${extracted.title}. ${extracted.exam.questions.length} questions.`);
        }
      }
    }

    if (event.channel === 'navi:media-status' && event.args?.[0]) {
      const { announcement, mediaState } = event.args[0];
      if (mediaState) {
        state.mediaState = mediaState;
      }
      if (announcement) {
        state.statusText = announcement;
        tts.speakOneShot(announcement);
      }
      renderReader(state);
      renderToolbar(state);
    }
  });

  container.appendChild(wv);
  webviewEl = wv;
  return wv;
}

function renderLiveWebviewSection() {
  const section = document.getElementById('live-webview-section');
  const banner = document.getElementById('live-webview-banner');
  const container = document.getElementById('live-webview-container');
  if (!section || !banner || !container) return;

  const showLive = state.viewMode === 'live' || state.viewMode === 'split';
  section.classList.toggle('hidden', !showLive);
  section.classList.toggle('flex', showLive);
  if (!showLive) return;

  const tab = getActiveTab(state);
  const lang = normalizeAppLanguage(state.settings.language);
  const isInternal = tab.url.startsWith('navi://');

  banner.innerHTML = `
    <div class="flex items-center gap-gutter-sm">
      <span class="material-symbols-outlined text-light-secondary dark:text-dark-secondary text-title-md" aria-hidden="true">web</span>
      <span class="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
        ${escapeHtml(platformBridge.isDesktopElectron ? t(lang, 'liveChromiumTitle') : t(lang, 'livePreviewTitle'))} • ${escapeHtml(tab.title)}
      </span>
    </div>
    <div class="flex items-center gap-gutter-xs">
      <button type="button" data-action="extract-from-live" class="px-gutter-sm py-1 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm">
        ${escapeHtml(t(lang, 'syncAiSpeech'))}
      </button>
      <button type="button" data-action="set-view-mode" data-mode="reader" class="px-gutter-sm py-1 rounded-full bg-light-secondary dark:bg-dark-secondary text-light-on-secondary dark:text-dark-on-secondary font-label text-label-sm">
        ${escapeHtml(t(lang, 'readerViewBtn'))}
      </button>
    </div>
  `;

  if (isInternal) {
    lastWebviewUrl = '';
    webviewEl = null;
    container.innerHTML = `
      <div class="w-full h-full flex flex-col items-center justify-center p-gutter-lg text-center gap-gutter-md bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface">
        <span class="material-symbols-outlined text-display-lg text-light-secondary dark:text-dark-secondary" aria-hidden="true">article</span>
        <p class="font-body text-body-lg max-w-md">
          ${escapeHtml(t(lang, 'internalLiveHint', { title: tab.title }))}
        </p>
      </div>
    `;
    return;
  }

  if (platformBridge.isDesktopElectron) {
    const wv = ensureElectronWebview(container);
    if (lastWebviewUrl !== tab.url) {
      lastWebviewUrl = tab.url;
      wv.src = tab.url;
    }
  } else {
    webviewEl = null;
    container.innerHTML = `
      <div class="w-full h-full flex flex-col">
        <div class="px-gutter-md py-gutter-xs bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container font-label text-label-sm flex items-center justify-between gap-gutter-sm">
          <span>${escapeHtml(t(lang, 'mobileIframeNote'))}</span>
          <button type="button" data-action="set-view-mode" data-mode="reader" class="underline font-semibold shrink-0">${escapeHtml(t(lang, 'readerViewBtn'))}</button>
        </div>
        <iframe src="${escapeHtml(tab.url)}" title="${escapeHtml(tab.title)}" class="w-full flex-1 border-0 bg-white" sandbox="allow-scripts allow-same-origin allow-forms allow-popups"></iframe>
      </div>
    `;
  }
}

function buildLocalOmniboxSuggestions(rawInput) {
  const lang = normalizeAppLanguage(state.settings.language);
  const trimmed = (rawInput || '').trim();
  const items = [];
  const seenTargets = new Set();
  const addItem = (item) => {
    const key = `${item.kind}:${item.target}`.toLowerCase();
    if (!seenTargets.has(key)) {
      seenTargets.add(key);
      items.push(item);
    }
  };

  if (trimmed) {
    const parsed = normalizeUrlInput(trimmed);
    if (parsed.type === 'url' || parsed.type === 'internal') {
      addItem({
        kind: 'url',
        label: t(lang, 'omniboxGoUrl', { url: parsed.url }),
        sublabel: parsed.url,
        badge: 'URL',
        target: parsed.url,
      });
    } else {
      addItem({
        kind: 'search',
        label: t(lang, 'omniboxSearchWeb', { query: parsed.query }),
        sublabel: '',
        badge: t(lang, 'omniboxSuggestionTag'),
        target: parsed.query,
      });
    }
  }

  const q = trimmed.toLowerCase();
  for (const b of state.bookmarks || []) {
    if (!q || b.title.toLowerCase().includes(q) || b.url.toLowerCase().includes(q)) {
      addItem({
        kind: 'bookmark',
        label: b.title,
        sublabel: b.url,
        badge: t(lang, 'omniboxBookmarkTag'),
        target: b.url,
      });
    }
    if (items.length >= 5) break;
  }

  for (const h of state.historyEntries || []) {
    if (!q || h.title.toLowerCase().includes(q) || h.url.toLowerCase().includes(q)) {
      addItem({
        kind: 'history',
        label: h.title,
        sublabel: h.url,
        badge: t(lang, 'omniboxHistoryTag'),
        target: h.url,
      });
    }
    if (items.length >= 7) break;
  }

  for (const s of getQuickSites(lang)) {
    if (!q || s.title.toLowerCase().includes(q) || s.displayUrl.toLowerCase().includes(q)) {
      addItem({
        kind: 'bookmark',
        label: s.title,
        sublabel: s.url,
        badge: t(lang, 'omniboxShortcutTag'),
        target: s.url,
      });
    }
    if (items.length >= 8) break;
  }

  return items;
}

function closeOmnibox() {
  if (!state.omnibox.open) return;
  state.omnibox = { open: false, query: '', items: [], activeIndex: -1 };
  renderOmniboxSuggestions(state);
}

function triggerOmniboxSuggest(rawInput) {
  const lang = normalizeAppLanguage(state.settings.language);
  const query = (rawInput || '').trim();
  const localItems = buildLocalOmniboxSuggestions(query);
  state.omnibox = { open: localItems.length > 0, query, items: localItems, activeIndex: -1 };
  renderOmniboxSuggestions(state);

  if (omniboxSuggestTimer) clearTimeout(omniboxSuggestTimer);
  if (!query || query.length < 2 || /^https?:\/\//i.test(query) || /^navi:\/\//i.test(query)) return;

  const seq = ++omniboxSeq;
  omniboxSuggestTimer = setTimeout(async () => {
    const res = await platformBridge.suggestSearch(query, lang);
    if (seq !== omniboxSeq || !state.omnibox.open) return;
    const liveList = res?.suggestions || [];
    const merged = [...localItems];
    const seenLabels = new Set(merged.map((m) => m.target.toLowerCase()));
    for (const sug of liveList) {
      if (!seenLabels.has(sug.toLowerCase())) {
        seenLabels.add(sug.toLowerCase());
        merged.push({
          kind: 'search',
          label: sug,
          sublabel: '',
          badge: t(lang, 'omniboxSuggestionTag'),
          target: sug,
        });
      }
      if (merged.length >= 10) break;
    }
    state.omnibox = { ...state.omnibox, items: merged };
    renderOmniboxSuggestions(state);
  }, 180);
}

function triggerVoiceModalSuggest(rawInput) {
  const lang = normalizeAppLanguage(state.settings.language);
  const query = (rawInput || '').trim();
  if (voiceSuggestTimer) clearTimeout(voiceSuggestTimer);
  if (!query || query.length < 2) {
    state.voiceSuggestions = { items: [] };
    renderVoiceSuggestions(state);
    return;
  }
  const seq = ++voiceSuggestSeq;
  voiceSuggestTimer = setTimeout(async () => {
    const res = await platformBridge.suggestSearch(query, lang);
    if (seq !== voiceSuggestSeq || state.activeModal !== 'voice') return;
    const items = (res?.suggestions || []).slice(0, 6);
    state.voiceSuggestions = { items };
    renderVoiceSuggestions(state);
  }, 180);
}

function speakSearchResults(specificIndex = null) {
  const tab = getActiveTab(state);
  const lang = normalizeAppLanguage(state.settings.language);
  const speech = buildSearchResultsSpeech(tab.page, lang, specificIndex);
  state.statusText = speech.slice(0, 120) + (speech.length > 120 ? '...' : '');
  renderToolbar(state);
  tts.speakOneShot(speech);
}

async function explainSearchResultsWithAi(specificIndex = null) {
  const tab = getActiveTab(state);
  const lang = normalizeAppLanguage(state.settings.language);
  const results = tab.page?.searchResults || [];
  if (results.length === 0) {
    await handleAiAction('summary');
    return;
  }
  if (typeof specificIndex === 'number' && results[specificIndex]) {
    const item = results[specificIndex];
    const prompt =
      lang === 'am'
        ? `ይህን የፍለጋ ውጤት እና ድረ-ገጽ በቀላሉ አብራራ፦ "${item.title}" (${item.url}) — ${item.snippet}`
        : lang === 'om'
        ? `Bu'aa barbaachaa fi weebsaayitii kana salphaatti ibsi: "${item.title}" (${item.url}) — ${item.snippet}`
        : `Explain what this search result website is about and whether it helps answer "${tab.page.searchQuery}": "${item.title}" (${item.url}) — ${item.snippet}`;
    await handleAiAction('qa', prompt);
    return;
  }

  const summaryList = results
    .slice(0, 6)
    .map((r) => `${r.index}. ${r.title} (${r.displayHost}): ${r.snippet}`)
    .join('\n');
  const prompt =
    lang === 'am'
      ? `ለ"${tab.page.searchQuery}" የተገኙትን እነዚህን የፍለጋ ውጤቶች አጠቃልልና በጣም ጠቃሚውን ምረጥ፦\n${summaryList}`
      : lang === 'om'
      ? `Bu'aawwan barbaachaa "${tab.page.searchQuery}"f argaman kana cuunfiitii isa gaarii ibsi:\n${summaryList}`
      : `Summarize these search results for "${tab.page.searchQuery}" and highlight the best sites to open:\n${summaryList}`;
  await handleAiAction('qa', prompt);
}

async function navigateTo(rawInput, { pushHistory = true, autoSpeak = null } = {}) {
  state.stickyStatus = '';
  const tab = getActiveTab(state);
  const lang = normalizeAppLanguage(state.settings.language);
  closeOmnibox();
  const parsed = normalizeUrlInput(rawInput);

  tts.stop(false);
  state.speechStatus = 'idle';
  tab.error = null;

  if (parsed.type === 'internal') {
    const page =
      parsed.url === 'navi://welcome'
        ? buildWelcomePage(lang)
        : parsed.url === 'navi://exam-practice'
        ? buildPracticeExamPage(lang)
        : parsed.url === 'navi://guide'
        ? buildGuidePage(lang)
        : buildHomePage(lang);
    tab.url = page.url;
    tab.title = page.title;
    tab.page = page;
    tab.activeParagraphIndex = page.url === 'navi://welcome' ? 1 : 0;
    tab.summaryBullets = summarizePage(page, lang);
    tab.examSession = {
      active: Boolean(page.exam),
      currentIndex: 0,
      pendingAnswer: null,
      pendingSubmit: false,
    };
    if (pushHistory && tab.history[tab.historyIndex] !== page.url) {
      tab.history = tab.history.slice(0, tab.historyIndex + 1);
      tab.history.push(page.url);
      tab.historyIndex = tab.history.length - 1;
    }
    syncTtsToActiveTab();
    state.statusText = t(lang, 'statusOpened', { title: page.title });
    renderAll();
    if (page.exam) {
      speakCurrentExamQuestion(`${page.title}.`);
    }
    return;
  }

  if (parsed.type === 'search') {
    tab.loading = true;
    tab.url = `navi://search?q=${encodeURIComponent(parsed.query)}`;
    tab.title = `${parsed.query}`;
    state.statusText = t(lang, 'statusSearching', { query: parsed.query });
    renderAll();

    const [searchRes, suggestRes] = await Promise.all([
      platformBridge.searchWeb(parsed.query, lang),
      platformBridge.suggestSearch(parsed.query, lang).catch(() => ({ suggestions: [] })),
    ]);
    tab.loading = false;
    const page = buildSearchResultsPage(
      parsed.query,
      searchRes.results || [],
      lang,
      suggestRes?.suggestions || []
    );
    tab.page = page;
    tab.activeParagraphIndex = 0;
    tab.summaryBullets = summarizePage(page, lang);
    if (pushHistory) {
      tab.history = tab.history.slice(0, tab.historyIndex + 1);
      tab.history.push(tab.url);
      tab.historyIndex = tab.history.length - 1;
    }
    syncTtsToActiveTab();
    state.statusText = t(lang, 'statusFoundResults', { count: page.searchResults.length, query: parsed.query });
    renderAll();
    if (autoSpeak ?? state.settings.autoReadOnLoad) {
      tts.speakThenPlay(page.siteOverview?.spokenBriefing || '', 0);
    }
    return;
  }

  // External HTTP(S) URL
  const targetUrl = parsed.url;
  tab.loading = true;
  tab.url = targetUrl;
  tab.title = targetUrl.replace(/^https?:\/\//i, '').split('/')[0];
  state.statusText = t(lang, 'statusLoadingUrl', { title: tab.title });
  if (pushHistory && tab.history[tab.historyIndex] !== targetUrl) {
    tab.history = tab.history.slice(0, tab.historyIndex + 1);
    tab.history.push(targetUrl);
    tab.historyIndex = tab.history.length - 1;
  }
  renderAll();

  const res = await platformBridge.fetchPage(targetUrl, lang);
  tab.loading = false;

  if (!res.ok || !res.page) {
    if (platformBridge.isDesktopElectron) {
      // Fall back to live Chromium <webview> inside Navi if static fetch was blocked or JS-only
      state.viewMode = 'split';
      state.statusText = t(lang, 'statusLoadingUrl', { title: tab.title });
      renderAll();
      return;
    }
    tab.error = res.error || `Could not load ${targetUrl}.`;
    state.statusText = t(lang, 'statusLoadError', { url: targetUrl });
    renderAll();
    return;
  }

  tab.page = res.page;
  tab.url = res.page.url || targetUrl;
  tab.title = res.page.title || tab.title;
  tab.activeParagraphIndex = 0;
  tab.summaryBullets = summarizePage(res.page, lang);
  tab.qaMessages = [];
  tab.examSession = {
    active: Boolean(res.page.exam),
    currentIndex: 0,
    pendingAnswer: null,
    pendingSubmit: false,
  };

  state.historyEntries.unshift({
    title: tab.title,
    url: tab.url,
    visitedAt: new Date().toISOString(),
  });
  state.historyEntries = state.historyEntries.slice(0, 60);
  persistState();

  syncTtsToActiveTab();
  state.statusText = t(lang, 'statusLoadedSummary', {
    title: tab.title,
    headings: res.page.headings?.length || 0,
    buttons: res.page.buttons?.length || 0,
    links: res.page.links?.length || 0,
  });

  if (
    platformBridge.isDesktopElectron &&
    (res.page.socialPlatform || res.page.media || (res.page.speakableBlocks?.length || 0) === 0)
  ) {
    state.viewMode = 'split';
  }
  renderAll();

  if (res.page.exam) {
    speakCurrentExamQuestion(`Exam detected: ${res.page.title}. ${res.page.exam.questions.length} questions.`);
  } else if (res.page.socialPlatform && platformBridge.isDesktopElectron) {
    // Allow live Chromium <webview> to render SPA content/video and sync automatically
    tts.speakOneShot(`Opened ${tab.title} on ${res.page.socialPlatform}. Live video and feed controls are ready.`);
  } else if (autoSpeak ?? state.settings.autoReadOnLoad) {
    const briefing = res.page.siteOverview?.spokenBriefing || `Opened ${tab.title}.`;
    tts.speakThenPlay(briefing, 0);
  }
}

function jumpHeading(direction = 1) {
  const tab = getActiveTab(state);
  const lang = normalizeAppLanguage(state.settings.language);
  const headings = tab.page?.headings || [];
  if (headings.length === 0) {
    state.statusText = t(lang, 'statusNoHeadings');
    renderToolbar(state);
    return;
  }

  const blocks = tab.page.blocks || [];
  const speakable = tab.page.speakableBlocks || [];
  const currentSpeakBlock = speakable[tab.activeParagraphIndex];
  const currentBlockIdx = currentSpeakBlock ? blocks.indexOf(currentSpeakBlock) : -1;

  let chosen = null;
  if (direction > 0) {
    chosen = headings.find((h) => h.blockIndex > currentBlockIdx) || headings[0];
  } else {
    const prevList = headings.filter((h) => h.blockIndex < currentBlockIdx);
    chosen = prevList.length > 0 ? prevList[prevList.length - 1] : headings[headings.length - 1];
  }

  const headingEl = document.getElementById(chosen.id);
  if (headingEl) {
    headingEl.focus();
    headingEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  // Find first speakable paragraph after this heading
  const nextSpeakable = blocks.slice(chosen.blockIndex + 1).find((b) => speakable.includes(b));
  if (nextSpeakable) {
    tab.activeParagraphIndex = speakable.indexOf(nextSpeakable);
    tts.loadBlocks(speakable, tab.activeParagraphIndex);
  }

  state.statusText = t(lang, 'statusHeading', { text: chosen.text });
  renderToolbar(state);
  renderReader(state);
  tts.speakOneShot(chosen.text);
}

async function handleAiAction(mode, customQuestion = '') {
  const tab = getActiveTab(state);
  const lang = normalizeAppLanguage(state.settings.language);
  const page = tab.page;
  const activePara = page?.speakableBlocks?.[tab.activeParagraphIndex]?.text || '';

  const labelMap = {
    explain: t(lang, 'explainSimply'),
    headings: t(lang, 'listHeadings'),
    terms: t(lang, 'keyTerms'),
    images: t(lang, 'describeImages'),
    summary: t(lang, 'pageSummaryTitle'),
  };

  const userQuestion = customQuestion || labelMap[mode] || t(lang, 'pageSummaryTitle');
  tab.qaMessages.push({ role: 'user', text: userQuestion });
  state.aiDrawerOpen = true;
  state.statusText = t(lang, 'statusAiAnalyzing');
  renderAiDrawer(state);
  renderToolbar(state);

  let reply;
  if (mode === 'headings' || mode === 'images') {
    reply = await platformBridge.askAI({
      page,
      question: userQuestion,
      mode: 'qa',
      settings: { ...state.settings, aiProvider: 'local' },
    });
  } else {
    reply = await platformBridge.askAI({
      page,
      question: userQuestion,
      mode: customQuestion ? 'qa' : mode,
      settings: state.settings,
      activeParagraphText: activePara,
    });
  }

  tab.qaMessages.push({ role: 'ai', text: reply.answer, citation: reply.citation });
  state.statusText = `Navi AI: ${reply.answer.slice(0, 75)}${reply.answer.length > 75 ? '...' : ''}`;
  renderAiDrawer(state);
  renderToolbar(state);

  const thread = document.getElementById('qa-thread');
  if (thread) thread.scrollTop = thread.scrollHeight;

  if (state.settings.speakAiReplies) {
    tts.speakOneShot(reply.answer);
  }
}

function speakDirectory(kind) {
  const tab = getActiveTab(state);
  const lang = normalizeAppLanguage(state.settings.language);
  const text = buildElementDirectorySpeech(tab.page, kind, lang);
  state.statusText = text.slice(0, 100) + (text.length > 100 ? '...' : '');
  renderToolbar(state);
  tts.speakOneShot(text);
}

async function activatePageButton({ btnId = '', label = '', href = '' }) {
  if (href) {
    await navigateTo(href, { autoSpeak: true });
    return;
  }
  if (/search/i.test(label)) {
    const siteSearchInput = document.getElementById('site-search-input');
    if (siteSearchInput) {
      siteSearchInput.focus();
      tts.speakOneShot(`Focused search box on this website. Type your query or say search this site for.`);
      return;
    }
  }
  if (webviewEl && platformBridge.isDesktopElectron) {
    try {
      webviewEl.send('navi:click-element', { btnId, label });
      state.statusText = `Activated button: ${label}`;
      renderToolbar(state);
      tts.speakOneShot(`Clicked ${label}.`);
      return;
    } catch {
      // fall through
    }
  }
  state.statusText = `Button "${label}" detected. Switch to Live web view to interact with dynamic controls.`;
  renderToolbar(state);
  tts.speakOneShot(`Button ${label}. Switch to Live web view to activate dynamic scripts.`);
}

async function runSiteSearch(query) {
  const tab = getActiveTab(state);
  const forms = (tab.page?.forms || []).filter((f) => f.isSearch);
  if (forms.length > 0 && forms[0].action && forms[0].method === 'GET') {
    try {
      const target = new URL(forms[0].action);
      const paramName = forms[0].inputs?.[0]?.name || 'q';
      target.searchParams.set(paramName, query);
      await navigateTo(target.toString(), { autoSpeak: true });
      return;
    } catch {
      // fall through to domain-scoped web search
    }
  }
  let host = '';
  try {
    host = new URL(tab.url).hostname;
  } catch {
    host = '';
  }
  await navigateTo(host ? `site:${host} ${query}` : query, { autoSpeak: true });
}

async function openLocalDocument() {
  state.stickyStatus = '';
  state.statusText = 'Opening file picker for PDF book, PowerPoint, or exam...';
  renderToolbar(state);
  let res;
  try {
    res = await platformBridge.openLocalFile();
  } catch (err) {
    res = { ok: false, error: err?.message || 'Unable to open file.' };
  }
  if (!res?.ok || !res.page) {
    const message = res?.canceled
      ? 'File opening canceled.'
      : `Could not open file: ${res?.error || 'unknown error'}`;
    // Speak first: speakOneShot updates the status line, so set the message afterwards to keep it visible.
    if (!res?.canceled) {
      tts.speakOneShot(message);
      state.stickyStatus = message;
    }
    state.statusText = message;
    renderToolbar(state);
    return;
  }

  const tab = getActiveTab(state);
  const page = res.page;
  tts.stop(false);
  tab.error = null;
  tab.loading = false;
  tab.page = page;
  tab.url = page.url;
  tab.title = page.title;
  tab.activeParagraphIndex = 0;
  tab.summaryBullets = summarizePage(page, normalizeAppLanguage(state.settings.language));
  tab.qaMessages = [];
  tab.examSession = {
    active: Boolean(page.exam),
    currentIndex: 0,
    pendingAnswer: null,
    pendingSubmit: false,
  };

  syncTtsToActiveTab();
  state.statusText = `Opened ${page.title}`;
  renderAll();

  if (page.exam) {
    speakCurrentExamQuestion(`Offline exam opened: ${page.title}. ${page.exam.questions.length} questions.`);
  } else {
    const briefing = page.siteOverview?.spokenBriefing || `Opened ${page.title}.`;
    tts.speakThenPlay(briefing, 0);
  }
}

function startStudyQuizFromActivePage() {
  const tab = getActiveTab(state);
  const lang = normalizeAppLanguage(state.settings.language);
  const quiz = generateStudyQuizFromPage(tab.page, lang);
  if (!quiz) {
    const msg =
      lang === 'am'
        ? 'የጥናት ፈተና ለማዘጋጀት በዚህ ገጽ ላይ በቂ ጽሑፍ የለም። መጀመሪያ PDF፣ PowerPoint ወይም ጽሑፍ ይክፈቱ።'
        : lang === 'om'
        ? 'Qormaata qopheessuuf fuula kana irratti barreeffamni gahaan hin jiru. Jalqaba kitaaba PDF ykn PowerPoint bani.'
        : 'Not enough text on this page to generate a study quiz. Open a PDF book, PowerPoint, or article first.';
    state.statusText = msg;
    renderToolbar(state);
    tts.speakOneShot(msg);
    return;
  }
  tab.page = { ...tab.page, exam: quiz };
  tab.examSession = { active: true, currentIndex: 0, pendingAnswer: null, pendingSubmit: false };
  renderReader(state);
  speakCurrentExamQuestion(`${quiz.title}.`);
}

function speakCurrentExamQuestion(prefix = '') {
  const tab = getActiveTab(state);
  const lang = normalizeAppLanguage(state.settings.language);
  const exam = tab.page?.exam;
  if (!exam?.questions?.length) return;
  const idx = Math.max(0, Math.min(tab.examSession.currentIndex || 0, exam.questions.length - 1));
  tab.examSession.currentIndex = idx;
  const q = exam.questions[idx];
  const speech = `${prefix ? prefix + ' ' : ''}${formatQuestionForSpeech(q, exam.questions.length, lang)}`;
  state.statusText = t(lang, 'examProgressMeta', {
    current: q.index,
    total: exam.questions.length,
    answered: exam.questions.filter((item) => item.confirmed).length,
  });
  renderToolbar(state);
  tts.speakOneShot(speech);
}

function proposeExamAnswer(answer, label) {
  const tab = getActiveTab(state);
  const lang = normalizeAppLanguage(state.settings.language);
  if (!tab.page?.exam) return;
  tab.examSession.pendingAnswer = { answer, label: label || answer };
  tab.examSession.pendingSubmit = false;
  const msg = t(lang, 'pendingAnswerBanner', { label: tab.examSession.pendingAnswer.label });
  state.statusText = msg;
  renderReader(state);
  renderToolbar(state);
  tts.speakOneShot(msg);
}

function confirmExamAnswer() {
  const tab = getActiveTab(state);
  const lang = normalizeAppLanguage(state.settings.language);
  const exam = tab.page?.exam;
  const pending = tab.examSession?.pendingAnswer;
  if (!exam || !pending) return;

  const idx = tab.examSession.currentIndex || 0;
  const q = exam.questions[idx];
  q.selectedAnswer = pending.answer;
  q.confirmed = true;
  tab.examSession.pendingAnswer = null;

  if (webviewEl && platformBridge.isDesktopElectron && q.inputName) {
    try {
      const opt = q.options?.find((o) => o.key === pending.answer);
      webviewEl.send('navi:fill-exam-answer', {
        questionId: q.id,
        inputName: q.inputName,
        answer: opt ? opt.value : pending.answer,
        optionKey: opt ? opt.key : '',
        optionLabel: opt ? opt.label : '',
      });
    } catch {
      // ignore if not in live webview
    }
  }

  const nextIdx = idx + 1;
  if (nextIdx < exam.questions.length) {
    tab.examSession.currentIndex = nextIdx;
    renderReader(state);
    const recNote =
      lang === 'am'
        ? `የጥያቄ ${q.index} መልስ ተመዝግቧል።`
        : lang === 'om'
        ? `Deebiin gaaffii ${q.index} galmaa'eera.`
        : `Recorded answer for question ${q.index}.`;
    speakCurrentExamQuestion(recNote);
  } else {
    const doneMsg =
      lang === 'am'
        ? `ሁሉም ${exam.questions.length} ጥያቄዎች ተመልሰዋል። መልሶችን ገምግም ወይም ፈተናውን አስገባ ይበሉ።`
        : lang === 'om'
        ? `Gaaffileen ${exam.questions.length} hundi deebi'aniiru. Deebiiwwan ilaali ykn qormaata ergi jedhi.`
        : `Recorded answer for question ${q.index}. All ${exam.questions.length} questions answered. Say review answers or submit exam.`;
    state.statusText = doneMsg;
    renderReader(state);
    renderToolbar(state);
    tts.speakOneShot(doneMsg);
  }
}

function cancelExamAnswer() {
  const tab = getActiveTab(state);
  const lang = normalizeAppLanguage(state.settings.language);
  if (!tab.examSession) return;
  tab.examSession.pendingAnswer = null;
  renderReader(state);
  speakCurrentExamQuestion(
    lang === 'am' ? 'መልስ ተሰርዟል።' : lang === 'om' ? 'Deebiin haqameera.' : 'Answer cleared.'
  );
}

function moveExamQuestion(deltaOrIndex, isAbsolute = false) {
  const tab = getActiveTab(state);
  const exam = tab.page?.exam;
  if (!exam?.questions?.length) return;
  const target = isAbsolute ? deltaOrIndex : (tab.examSession.currentIndex || 0) + deltaOrIndex;
  if (target < 0 || target >= exam.questions.length) return;
  tab.examSession.currentIndex = target;
  tab.examSession.pendingAnswer = null;
  tab.examSession.pendingSubmit = false;
  renderReader(state);
  speakCurrentExamQuestion();
}

function reviewExamAnswers() {
  const tab = getActiveTab(state);
  const lang = normalizeAppLanguage(state.settings.language);
  const speech = formatExamReviewSpeech(tab.page?.exam, lang);
  state.statusText = speech.slice(0, 100) + '...';
  renderToolbar(state);
  tts.speakOneShot(speech);
}

function requestExamSubmit() {
  const tab = getActiveTab(state);
  const lang = normalizeAppLanguage(state.settings.language);
  const exam = tab.page?.exam;
  if (!exam) return;
  const answered = exam.questions.filter((q) => q.confirmed).length;
  tab.examSession.pendingSubmit = true;
  tab.examSession.pendingAnswer = null;
  const prompt = t(lang, 'pendingSubmitBanner', { answered, total: exam.questions.length });
  state.statusText = prompt;
  renderReader(state);
  renderToolbar(state);
  tts.speakOneShot(prompt);
}

async function confirmExamSubmit() {
  const tab = getActiveTab(state);
  const lang = normalizeAppLanguage(state.settings.language);
  const exam = tab.page?.exam;
  if (!exam) return;

  const receipt = gradeAndSummarizeSubmission(exam, lang);
  exam.submitted = true;
  tab.examSession.pendingSubmit = false;
  tab.examSession.active = false;

  const formattedAnswers = exam.questions.map((q) => {
    const opt = q.options?.find((o) => o.key === q.selectedAnswer);
    return {
      question: q.prompt,
      inputName: q.inputName,
      answer: q.selectedAnswer,
      value: opt ? opt.value : q.selectedAnswer || '',
      confirmed: q.confirmed,
    };
  });

  let serverNotice = '';
  if (!exam.isOffline) {
    if (webviewEl && platformBridge.isDesktopElectron && (state.viewMode === 'live' || state.viewMode === 'split')) {
      try {
        webviewEl.send('navi:submit-exam-form');
        serverNotice = ' Submitted directly in live webpage view.';
      } catch {
        // fallback to HTTP form submission
      }
    }
    if (!serverNotice && exam.formAction && /^https?:\/\//i.test(exam.formAction)) {
      const onlineRes = await platformBridge.submitOnlineExam({
        formAction: exam.formAction,
        formMethod: exam.formMethod || 'POST',
        pageUrl: exam.url,
        answers: formattedAnswers,
      });
      if (onlineRes?.ok) {
        serverNotice = ` Online server confirmed: ${onlineRes.confirmationSummary}`;
      } else if (onlineRes?.error) {
        serverNotice = ` Local backup saved; online server note: ${onlineRes.error}`;
      }
    }
  }

  receipt.spokenReceipt = `${receipt.spokenReceipt}${serverNotice}`;
  exam.submissionReceipt = receipt;

  await platformBridge.saveExamSubmission({
    examTitle: exam.title,
    url: exam.url,
    ...receipt,
    answers: formattedAnswers,
  });

  state.statusText = receipt.spokenReceipt;
  renderReader(state);
  renderToolbar(state);
  tts.speakOneShot(receipt.spokenReceipt);
}

function restartExam() {
  const tab = getActiveTab(state);
  const exam = tab.page?.exam;
  if (!exam) return;
  exam.submitted = false;
  exam.submissionReceipt = null;
  exam.questions.forEach((q) => {
    q.selectedAnswer = null;
    q.confirmed = false;
  });
  tab.examSession = { active: true, currentIndex: 0, pendingAnswer: null, pendingSubmit: false };
  renderReader(state);
  speakCurrentExamQuestion('Restarted exam.');
}

let sleepTimerHandle = null;

function formatTimerClock(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${mins} minutes${rem ? ` ${rem} seconds` : ''}`;
}

function startSleepTimer(seconds) {
  const secs = Math.max(5, Math.floor(Number(seconds) || 600));
  if (sleepTimerHandle) clearInterval(sleepTimerHandle);
  state.sleepTimer = { active: true, remainingSeconds: secs };

  sleepTimerHandle = setInterval(() => {
    if (!state.sleepTimer.active) {
      clearInterval(sleepTimerHandle);
      sleepTimerHandle = null;
      return;
    }
    state.sleepTimer.remainingSeconds -= 1;
    if (state.sleepTimer.remainingSeconds <= 0) {
      clearInterval(sleepTimerHandle);
      sleepTimerHandle = null;
      state.sleepTimer = { active: false, remainingSeconds: 0 };
      if (webviewEl && platformBridge.isDesktopElectron) {
        try {
          webviewEl.send('navi:media-control', { action: 'pause' });
        } catch {
          // ignore
        }
      }
      tts.stop();
      state.statusText = 'Sleep timer finished. Playback paused.';
      renderAll();
      tts.speakOneShot('Sleep timer finished. Playback has been paused.');
    } else if (state.sleepTimer.remainingSeconds % 15 === 0 || state.sleepTimer.remainingSeconds <= 10) {
      renderToolbar(state);
      renderReader(state);
    }
  }, 1000);

  const msg = `Sleep timer set for ${formatTimerClock(secs)}.`;
  state.statusText = msg;
  renderToolbar(state);
  renderReader(state);
  tts.speakOneShot(msg);
}

function cancelSleepTimer() {
  if (sleepTimerHandle) {
    clearInterval(sleepTimerHandle);
    sleepTimerHandle = null;
  }
  state.sleepTimer = { active: false, remainingSeconds: 0 };
  state.statusText = 'Sleep timer cancelled.';
  renderToolbar(state);
  renderReader(state);
  tts.speakOneShot('Sleep timer cancelled.');
}

function sendMediaControl(cmd) {
  if (webviewEl && platformBridge.isDesktopElectron) {
    if (state.viewMode === 'reader') {
      state.viewMode = 'split';
      renderLiveWebviewSection();
    }
    try {
      webviewEl.send('navi:media-control', cmd);
      return;
    } catch {
      // fall through
    }
  }
  const msg = 'Open the video in Split or Live web view on Navi Desktop to control playback directly.';
  state.statusText = msg;
  renderToolbar(state);
  tts.speakOneShot(msg);
}

async function searchSocialPlatformInBrowser(platform, query) {
  const tab = getActiveTab(state);
  const lang = normalizeAppLanguage(state.settings.language);
  tts.stop(false);
  tab.loading = true;
  tab.error = null;
  tab.url = `navi://${platform}-search?q=${encodeURIComponent(query)}`;
  tab.title = `${platform.toUpperCase()}: ${query}`;
  state.statusText = t(lang, 'statusSearching', { query: `${platform} ${query}` });
  renderAll();

  const res = await platformBridge.searchSocial(platform, query, lang);
  tab.loading = false;
  const items = res.results || [];
  const page =
    platform === 'youtube'
      ? buildYouTubeSearchPage(query, items, lang)
      : buildSearchResultsPage(`${platform}: ${query}`, items, lang);
  tab.page = page;
  tab.activeParagraphIndex = 0;
  tab.summaryBullets = summarizePage(page, lang);
  if (tab.history[tab.historyIndex] !== tab.url) {
    tab.history = tab.history.slice(0, tab.historyIndex + 1);
    tab.history.push(tab.url);
    tab.historyIndex = tab.history.length - 1;
  }
  syncTtsToActiveTab();
  state.statusText = `Found ${items.length} ${platform} results for ${query}`;
  renderAll();
  tts.speakThenPlay(page.siteOverview?.spokenBriefing || '', 0);
}

async function handleVoiceTranscript(transcript) {
  const tab = getActiveTab(state);

  // Intercept exam answers, confirmations, and submission commands when Exam Mode is active
  if (tab.page?.exam && tab.examSession?.active && !tab.page.exam.submitted) {
    const currentQ = tab.page.exam.questions[tab.examSession.currentIndex || 0];
    const examCmd = parseExamVoiceReply(
      transcript,
      currentQ,
      Boolean(tab.examSession.pendingAnswer),
      Boolean(tab.examSession.pendingSubmit)
    );
    if (examCmd) {
      switch (examCmd.intent) {
        case 'exam_propose_answer':
          proposeExamAnswer(examCmd.answer, examCmd.label);
          return;
        case 'exam_confirm_answer':
          confirmExamAnswer();
          return;
        case 'exam_cancel_answer':
          cancelExamAnswer();
          return;
        case 'exam_repeat':
          speakCurrentExamQuestion();
          return;
        case 'exam_next':
          moveExamQuestion(1);
          return;
        case 'exam_prev':
          moveExamQuestion(-1);
          return;
        case 'exam_goto':
          moveExamQuestion(examCmd.index, true);
          return;
        case 'exam_review':
          reviewExamAnswers();
          return;
        case 'exam_request_submit':
          requestExamSubmit();
          return;
        case 'exam_confirm_submit':
          await confirmExamSubmit();
          return;
        case 'exam_cancel_submit':
          tab.examSession.pendingSubmit = false;
          renderReader(state);
          tts.speakOneShot('Submission cancelled. You can review or edit any question.');
          return;
        case 'exam_exit':
          tab.examSession.active = false;
          tts.speakOneShot('Paused exam mode.');
          return;
        default:
          break;
      }
    }
  }

  const cmd = parseVoiceCommand(transcript);
  const lang = normalizeAppLanguage(state.settings.language);
  state.statusText = `Heard "${transcript}"`;

  switch (cmd.intent) {
    case 'switch_language':
      setAppLanguage(cmd.language, true);
      return;
    case 'open_local_file':
      await openLocalDocument();
      return;
    case 'exam_start':
      if (tab.page?.exam) {
        tab.examSession.active = true;
        speakCurrentExamQuestion('Exam mode active.');
      } else {
        await navigateTo('navi://exam-practice');
      }
      return;
    case 'study_quiz':
      startStudyQuizFromActivePage();
      return;
    case 'search_social':
      await searchSocialPlatformInBrowser(cmd.platform, cmd.query);
      return;
    case 'media_action':
      sendMediaControl({ action: cmd.action });
      return;
    case 'media_speed':
      if (typeof cmd.rate === 'number') {
        sendMediaControl({ action: 'set_speed', rate: cmd.rate });
      } else {
        sendMediaControl({ action: 'delta_speed', delta: cmd.delta || 0.25 });
      }
      return;
    case 'media_seek':
      sendMediaControl({
        action: cmd.mode === 'absolute' ? 'seek_absolute' : 'seek_relative',
        seconds: cmd.seconds,
      });
      return;
    case 'media_status':
      if (state.mediaState?.hasMedia) {
        const msg = `Video at ${Math.floor(state.mediaState.currentTime)} seconds of ${Math.floor(
          state.mediaState.duration
        )} seconds, playback speed ${state.mediaState.playbackRate}x.`;
        state.statusText = msg;
        renderToolbar(state);
        tts.speakOneShot(msg);
      } else {
        sendMediaControl({ action: 'status' });
      }
      return;
    case 'media_sync_feed':
      if (webviewEl) {
        webviewEl.send('navi:extract-live-dom');
        tts.speakOneShot('Synced social feed and posts.');
      }
      return;
    case 'sleep_timer_set':
      startSleepTimer(cmd.seconds);
      return;
    case 'sleep_timer_cancel':
      cancelSleepTimer();
      return;
    case 'sleep_timer_status':
      tts.speakOneShot(
        state.sleepTimer.active
          ? `Sleep timer has ${formatTimerClock(state.sleepTimer.remainingSeconds)} remaining.`
          : 'No sleep timer is currently active.'
      );
      return;
    case 'navigate':
      await navigateTo(cmd.target, { autoSpeak: true });
      break;
    case 'open_on_page': {
      const match = matchPageElement(tab.page, cmd.target);
      if (match?.kind === 'link') {
        tts.speakOneShot(`Opening ${match.item.text}`);
        await navigateTo(match.item.href, { autoSpeak: true });
      } else if (match?.kind === 'button') {
        await activatePageButton({
          btnId: match.item.id,
          label: match.item.label,
          href: match.item.href,
        });
      } else if (match?.kind === 'heading') {
        const headingEl = document.getElementById(match.item.id);
        if (headingEl) {
          headingEl.focus();
          headingEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
        const blocks = tab.page.blocks || [];
        const speakable = tab.page.speakableBlocks || [];
        const nextPara = blocks.slice(match.item.blockIndex + 1).find((b) => speakable.includes(b));
        const startIdx = nextPara ? speakable.indexOf(nextPara) : 0;
        tts.speakThenPlay(`Section ${match.item.text}.`, startIdx);
      } else {
        await navigateTo(cmd.target, { autoSpeak: true });
      }
      break;
    }
    case 'site_search':
      await runSiteSearch(cmd.query);
      break;
    case 'read_overview':
      speakDirectory('overview');
      break;
    case 'read_buttons':
      speakDirectory('buttons');
      break;
    case 'read_links':
      speakDirectory('links');
      break;
    case 'read_forms':
      speakDirectory('forms');
      break;
    case 'read_everything':
      speakDirectory('everything');
      break;
    case 'read_results':
      speakSearchResults();
      break;
    case 'read_result_n':
      speakSearchResults(cmd.index);
      break;
    case 'explain_results':
      await explainSearchResultsWithAi();
      break;
    case 'explain_result_n':
      await explainSearchResultsWithAi(cmd.index);
      break;
    case 'suggest_search': {
      const sugRes = await platformBridge.suggestSearch(cmd.query, lang);
      const list = sugRes?.suggestions || [];
      if (list.length > 0) {
        state.voiceSuggestions = { items: list.slice(0, 6) };
        const spoken = t(lang, 'suggestionsSpokenPrefix', {
          query: cmd.query,
          items: list.slice(0, 5).join(', '),
        });
        state.statusText = spoken;
        renderToolbar(state);
        tts.speakOneShot(spoken);
      } else {
        tts.speakOneShot(t(lang, 'noSuggestionsSpoken', { query: cmd.query }));
        await navigateTo(cmd.query, { autoSpeak: true });
      }
      break;
    }
    case 'back':
      triggerHistory(-1);
      break;
    case 'forward':
      triggerHistory(1);
      break;
    case 'reload':
      navigateTo(getActiveTab(state).url, { pushHistory: false });
      break;
    case 'new_tab':
      openNewTab();
      break;
    case 'close_tab':
      closeTab(state.activeTabId);
      break;
    case 'next_tab': {
      const idx = state.tabs.findIndex((t) => t.id === state.activeTabId);
      switchTab(state.tabs[(idx + 1) % state.tabs.length].id);
      break;
    }
    case 'switch_tab':
      if (state.tabs[cmd.index]) switchTab(state.tabs[cmd.index].id);
      break;
    case 'speech_play':
      tts.play();
      break;
    case 'speech_pause':
      tts.pause();
      break;
    case 'speech_stop':
      tts.stop();
      break;
    case 'speech_faster':
      stepSpeechSpeed(1, true);
      break;
    case 'speech_slower':
      stepSpeechSpeed(-1, true);
      break;
    case 'next_paragraph':
      jumpParagraph(1);
      break;
    case 'prev_paragraph':
      jumpParagraph(-1);
      break;
    case 'next_heading':
      jumpHeading(1);
      break;
    case 'prev_heading':
      jumpHeading(-1);
      break;
    case 'ai_summarize':
      await handleAiAction('summary');
      break;
    case 'ai_explain':
      await handleAiAction('explain');
      break;
    case 'ai_headings':
      await handleAiAction('headings');
      break;
    case 'ai_terms':
      await handleAiAction('terms');
      break;
    case 'describe_images':
      await handleAiAction('images');
      break;
    case 'ai_ask':
      await handleAiAction('qa', cmd.question);
      break;
    case 'theme_dark':
      state.settings.theme = 'dark';
      persistState();
      renderAll();
      break;
    case 'theme_light':
      state.settings.theme = 'light';
      persistState();
      renderAll();
      break;
    case 'view_reader':
      state.viewMode = 'reader';
      renderAll();
      break;
    case 'view_live':
      state.viewMode = 'live';
      renderAll();
      break;
    case 'view_split':
      state.viewMode = 'split';
      renderAll();
      break;
    case 'zoom_in':
      stepZoom(1);
      break;
    case 'zoom_out':
      stepZoom(-1);
      break;
    case 'bookmark_add':
      toggleBookmark();
      break;
    case 'open_settings':
      state.activeModal = 'settings';
      renderModal(state, tts.getVoices());
      break;
    case 'open_guide':
      state.activeModal = 'guide';
      renderModal(state, tts.getVoices());
      speakNavigationGuide();
      break;
    case 'voice_gender': {
      state.settings.voiceGender = cmd.gender;
      state.settings.voiceURI = '';
      syncTtsToActiveTab();
      persistState();
      const genderLabel =
        cmd.gender === 'male'
          ? t(lang, 'genderMale')
          : cmd.gender === 'female'
          ? t(lang, 'genderFemale')
          : t(lang, 'genderAny');
      const gMsg = t(lang, 'voiceGenderSwitched', { gender: genderLabel });
      state.statusText = gMsg;
      renderToolbar(state);
      tts.speakOneShot(gMsg);
      break;
    }
    case 'voice_accent': {
      state.settings.voiceAccent = cmd.accent;
      state.settings.voiceURI = '';
      syncTtsToActiveTab();
      persistState();
      const aMsg = t(lang, 'voiceAccentSwitched', { label: formatAccentLabel(cmd.accent) });
      state.statusText = aMsg;
      renderToolbar(state);
      tts.speakOneShot(aMsg);
      break;
    }
    default:
      state.statusText = t(lang, 'statusUnrecognizedCmd', { transcript });
      renderToolbar(state);
      tts.speakOneShot(state.statusText);
  }
}

function triggerHistory(delta) {
  const tab = getActiveTab(state);
  const nextIdx = tab.historyIndex + delta;
  if (nextIdx < 0 || nextIdx >= tab.history.length) return;
  tab.historyIndex = nextIdx;
  navigateTo(tab.history[nextIdx], { pushHistory: false });
}

function openNewTab(url = 'navi://home') {
  const lang = normalizeAppLanguage(state.settings.language);
  tts.stop(false);
  const newTab = createTab(url, null, lang);
  state.tabs.push(newTab);
  state.activeTabId = newTab.id;
  state.activeModal = null;
  lastWebviewUrl = '';
  syncTtsToActiveTab();
  state.statusText = t(lang, 'statusNewTab', { count: state.tabs.length });
  renderAll();
  const urlInput = document.getElementById('url-input');
  if (urlInput) {
    urlInput.focus();
    urlInput.select();
  }
}

function switchTab(tabId) {
  if (!state.tabs.some((tItem) => tItem.id === tabId)) return;
  const lang = normalizeAppLanguage(state.settings.language);
  tts.stop(false);
  state.speechStatus = 'idle';
  state.activeTabId = tabId;
  state.activeModal = null;
  lastWebviewUrl = '';
  syncTtsToActiveTab();
  const tab = getActiveTab(state);
  state.statusText = t(lang, 'statusSwitchedTab', { title: tab.title });
  renderAll();
}

function closeTab(tabId) {
  if (state.tabs.length <= 1) return;
  const idx = state.tabs.findIndex((tItem) => tItem.id === tabId);
  if (idx === -1) return;
  state.tabs.splice(idx, 1);
  if (state.activeTabId === tabId) {
    const nextTab = state.tabs[Math.min(idx, state.tabs.length - 1)];
    state.activeTabId = nextTab.id;
    lastWebviewUrl = '';
    syncTtsToActiveTab();
  }
  renderAll();
}

function speakNavigationGuide() {
  const lang = normalizeAppLanguage(state.settings.language);
  const sections = getNavigationGuideSections(lang);
  const speech = sections
    .map((sec) => `${sec.title}. ${sec.items.map((it) => `${it.key}: ${it.desc}`).join(' ')}`)
    .join(' ');
  state.statusText = t(lang, 'guideTitle');
  renderToolbar(state);
  tts.speakOneShot(speech);
}

function stepExamOption(delta) {
  const tab = getActiveTab(state);
  const exam = tab.page?.exam;
  if (!exam) return false;
  const q = exam.questions[tab.examSession.currentIndex || 0];
  if (!q?.options?.length) return false;

  const currentKey = tab.examSession.pendingAnswer?.answer || q.selectedAnswer || '';
  const curIdx = q.options.findIndex((o) => o.key === currentKey);
  const nextIdx =
    curIdx === -1
      ? delta > 0
        ? 0
        : q.options.length - 1
      : (curIdx + delta + q.options.length) % q.options.length;
  const opt = q.options[nextIdx];
  proposeExamAnswer(opt.key, `${opt.key}: ${opt.label}`);
  return true;
}

function stepSpeechSpeed(delta, clamp = false) {
  const lang = normalizeAppLanguage(state.settings.language);
  let idx = SPEECH_SPEEDS.indexOf(state.settings.speechRate);
  if (idx === -1) idx = SPEECH_SPEEDS.indexOf(1.1);
  const nextIdx = clamp
    ? Math.max(0, Math.min(SPEECH_SPEEDS.length - 1, idx + delta))
    : (idx + delta + SPEECH_SPEEDS.length) % SPEECH_SPEEDS.length;
  state.settings.speechRate = SPEECH_SPEEDS[nextIdx];
  tts.setRate(state.settings.speechRate);
  const boundaryNote =
    clamp && nextIdx === 0
      ? t(lang, 'speedMinNote')
      : clamp && nextIdx === SPEECH_SPEEDS.length - 1
      ? t(lang, 'speedMaxNote')
      : '';
  state.statusText = t(lang, 'statusSpeedSet', { rate: state.settings.speechRate, note: boundaryNote });
  persistState();
  renderToolbar(state);
  if (clamp) {
    tts.speakOneShot(t(lang, 'speedAnnouncement', { rate: state.settings.speechRate, note: boundaryNote }));
  }
}

function jumpParagraph(delta, speakOnMove = false) {
  const tab = getActiveTab(state);
  const lang = normalizeAppLanguage(state.settings.language);
  const total = tab.page?.speakableBlocks?.length || 0;
  if (total === 0) return;
  const next = Math.max(0, Math.min(total - 1, (tab.activeParagraphIndex || 0) + delta));
  tab.activeParagraphIndex = next;
  const block = tab.page.speakableBlocks[next];
  if (state.speechStatus === 'speaking') {
    tts.play(next);
    return;
  }
  tts.loadBlocks(tab.page.speakableBlocks, next);
  state.statusText = t(lang, 'statusParagraphPos', { current: next + 1, total });
  renderToolbar(state);
  renderReader(state);
  const el = block ? document.getElementById(block.id) : null;
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  if (speakOnMove && block?.text) {
    tts.speakOneShot(`${t(lang, 'statusParagraphPos', { current: next + 1, total })}. ${block.text}`);
  }
}

function stepZoom(delta) {
  const lang = normalizeAppLanguage(state.settings.language);
  const levels = [100, 125, 150, 175, 200];
  const idx = levels.indexOf(state.settings.zoom);
  const next = levels[Math.max(0, Math.min(levels.length - 1, (idx === -1 ? 0 : idx) + delta))];
  state.settings.zoom = next;
  state.statusText = t(lang, 'statusZoom', { zoom: next });
  persistState();
  renderReader(state);
  renderToolbar(state);
}

function toggleBookmark() {
  const tab = getActiveTab(state);
  const lang = normalizeAppLanguage(state.settings.language);
  const existingIdx = state.bookmarks.findIndex((b) => b.url === tab.url);
  if (existingIdx >= 0) {
    state.bookmarks.splice(existingIdx, 1);
    state.statusText = t(lang, 'statusBookmarkRemoved', { title: tab.title });
  } else {
    state.bookmarks.unshift({
      title: tab.title,
      url: tab.url,
      addedAt: new Date().toISOString(),
    });
    state.statusText = t(lang, 'statusBookmarked', { title: tab.title });
  }
  persistState();
  renderToolbar(state);
}

function wireEventDelegation() {
  const app = document.getElementById('app');

  app.addEventListener('input', (e) => {
    if (e.target.id === 'url-input') {
      triggerOmniboxSuggest(e.target.value);
      return;
    }
    if (e.target.id === 'voice-command-input') {
      triggerVoiceModalSuggest(e.target.value);
    }
  });

  app.addEventListener('keydown', (e) => {
    if (e.target.id !== 'url-input') return;
    const items = state.omnibox?.items || [];
    if (!state.omnibox?.open || items.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      const next = (state.omnibox.activeIndex + 1) % items.length;
      state.omnibox.activeIndex = next;
      renderOmniboxSuggestions(state);
      const chosen = items[next];
      if (chosen) {
        state.statusText = chosen.label;
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const prev = state.omnibox.activeIndex <= 0 ? items.length - 1 : state.omnibox.activeIndex - 1;
      state.omnibox.activeIndex = prev;
      renderOmniboxSuggestions(state);
      const chosen = items[prev];
      if (chosen) {
        state.statusText = chosen.label;
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      closeOmnibox();
    } else if (e.key === 'Enter' && state.omnibox.activeIndex >= 0 && items[state.omnibox.activeIndex]) {
      e.preventDefault();
      const picked = items[state.omnibox.activeIndex];
      closeOmnibox();
      navigateTo(picked.target, { autoSpeak: true });
    }
  });

  app.addEventListener('submit', (e) => {
    if (e.target.id === 'url-form') {
      e.preventDefault();
      const input = document.getElementById('url-input');
      if (input && input.value.trim()) {
        closeOmnibox();
        navigateTo(input.value.trim());
      }
      return;
    }

    if (e.target.id === 'ai-ask-form') {
      e.preventDefault();
      const input = document.getElementById('ai-question-input');
      const q = (input?.value || '').trim();
      if (!q) return;
      input.value = '';
      handleAiAction('qa', q);
      return;
    }

    if (e.target.id === 'voice-command-form') {
      e.preventDefault();
      const input = document.getElementById('voice-command-input');
      const cmd = (input?.value || '').trim();
      if (!cmd) return;
      state.activeModal = null;
      renderModal(state, tts.getVoices());
      handleVoiceTranscript(cmd);
      return;
    }

    if (e.target.id === 'site-search-form') {
      e.preventDefault();
      const input = document.getElementById('site-search-input');
      const q = (input?.value || '').trim();
      if (!q) return;
      runSiteSearch(q);
      return;
    }

    if (e.target.id === 'exam-text-answer-form') {
      e.preventDefault();
      const input = document.getElementById('exam-text-input');
      const val = (input?.value || '').trim();
      if (!val) return;
      proposeExamAnswer(val, val);
    }
  });

  app.addEventListener('click', (e) => {
    // Close omnibox if clicking outside #url-form / #omnibox-suggestions
    if (!e.target.closest('#url-form') && !e.target.closest('#omnibox-suggestions')) {
      closeOmnibox();
    }

    // Close modal if user clicked dark backdrop outside dialog
    if (e.target.id === 'navi-modal-layer') {
      state.activeModal = null;
      renderModal(state, tts.getVoices());
      return;
    }

    const actionEl = e.target.closest('[data-action]');
    if (!actionEl) return;

    const action = actionEl.dataset.action;
    const tab = getActiveTab(state);

    switch (action) {
      case 'switch-tab':
        switchTab(actionEl.dataset.tabId);
        break;
      case 'close-tab':
        closeTab(actionEl.dataset.tabId);
        break;
      case 'new-tab':
        openNewTab();
        break;
      case 'set-view-mode':
        state.viewMode = actionEl.dataset.mode || 'reader';
        state.statusText = `Switched to ${state.viewMode} view`;
        renderAll();
        break;
      case 'toggle-theme':
        state.settings.theme = state.settings.theme === 'dark' ? 'light' : 'dark';
        state.statusText = `Theme set to ${state.settings.theme} mode`;
        persistState();
        renderAll();
        break;
      case 'go-home':
        state.activeModal = null;
        navigateTo('navi://home');
        break;
      case 'nav-back':
        triggerHistory(-1);
        break;
      case 'nav-forward':
        triggerHistory(1);
        break;
      case 'nav-reload':
        navigateTo(tab.url, { pushHistory: false });
        break;
      case 'navigate-link':
        state.activeModal = null;
        if (actionEl.dataset.url) navigateTo(actionEl.dataset.url);
        break;
      case 'pick-omnibox-item': {
        const idx = Number(actionEl.dataset.index ?? -1);
        const picked = state.omnibox?.items?.[idx];
        closeOmnibox();
        if (picked?.target) {
          navigateTo(picked.target, { autoSpeak: true });
        }
        break;
      }
      case 'search-query':
        if (actionEl.dataset.query) navigateTo(actionEl.dataset.query, { autoSpeak: true });
        break;
      case 'read-search-results':
        speakSearchResults();
        break;
      case 'explain-search-results':
        explainSearchResultsWithAi();
        break;
      case 'explain-search-result':
        explainSearchResultsWithAi(Number(actionEl.dataset.resultIndex ?? 0));
        break;
      case 'toggle-mic':
        voice.start();
        break;
      case 'toggle-speech':
        tts.toggle(tab.activeParagraphIndex);
        break;
      case 'stop-speech':
        tts.stop();
        break;
      case 'cycle-speed':
        stepSpeechSpeed(1);
        break;
      case 'next-heading':
        jumpHeading(1);
        break;
      case 'toggle-ai-drawer':
        state.aiDrawerOpen = !state.aiDrawerOpen;
        renderAiDrawer(state);
        renderReader(state);
        renderToolbar(state);
        renderMobileDock(state);
        break;
      case 'select-paragraph': {
        const idx = Number(actionEl.dataset.speakIndex || 0);
        tab.activeParagraphIndex = idx;
        tts.play(idx);
        break;
      }
      case 'speak-from-heading': {
        const headingBlockIdx = Number(actionEl.dataset.blockIndex || 0);
        const blocks = tab.page.blocks || [];
        const speakable = tab.page.speakableBlocks || [];
        const firstPara = blocks.slice(headingBlockIdx + 1).find((b) => speakable.includes(b));
        const idx = firstPara ? speakable.indexOf(firstPara) : 0;
        tab.activeParagraphIndex = idx;
        tts.play(idx);
        break;
      }
      case 'speak-text':
        if (actionEl.dataset.speak) tts.speakOneShot(actionEl.dataset.speak);
        break;
      case 'speak-summary':
        tts.speakOneShot((tab.summaryBullets || []).join(' '));
        break;
      case 'speak-guide':
        speakNavigationGuide();
        break;
      case 'speak-directory':
        speakDirectory(actionEl.dataset.kind || 'overview');
        break;
      case 'activate-page-button':
        activatePageButton({
          btnId: actionEl.dataset.btnId || '',
          label: actionEl.dataset.btnLabel || '',
          href: actionEl.dataset.url || '',
        });
        break;
      case 'open-local-file':
        openLocalDocument();
        break;
      case 'start-study-quiz':
        startStudyQuizFromActivePage();
        break;
      case 'exam-propose':
        proposeExamAnswer(actionEl.dataset.answer || '', actionEl.dataset.label || '');
        break;
      case 'exam-confirm':
        confirmExamAnswer();
        break;
      case 'exam-cancel-answer':
        cancelExamAnswer();
        break;
      case 'exam-repeat':
        speakCurrentExamQuestion();
        break;
      case 'exam-prev':
        moveExamQuestion(-1);
        break;
      case 'exam-next':
        moveExamQuestion(1);
        break;
      case 'exam-review':
        reviewExamAnswers();
        break;
      case 'exam-request-submit':
        requestExamSubmit();
        break;
      case 'exam-confirm-submit':
        confirmExamSubmit();
        break;
      case 'exam-cancel-submit':
        tab.examSession.pendingSubmit = false;
        renderReader(state);
        tts.speakOneShot('Submission cancelled.');
        break;
      case 'exam-restart':
        restartExam();
        break;
      case 'media-ctrl':
        sendMediaControl({ action: actionEl.dataset.cmd || 'toggle' });
        break;
      case 'media-seek':
        sendMediaControl({ action: 'seek_relative', seconds: Number(actionEl.dataset.seconds || 15) });
        break;
      case 'media-speed':
        sendMediaControl({ action: 'set_speed', rate: Number(actionEl.dataset.rate || 1.0) });
        break;
      case 'sleep-timer-set':
        startSleepTimer(Number(actionEl.dataset.seconds || 300));
        break;
      case 'sleep-timer-cancel':
        cancelSleepTimer();
        break;
      case 'ai-quick':
        handleAiAction(actionEl.dataset.mode);
        break;
      case 'toggle-bookmark':
        toggleBookmark();
        break;
      case 'remove-bookmark':
        state.bookmarks = state.bookmarks.filter((b) => b.url !== actionEl.dataset.url);
        persistState();
        renderModal(state, tts.getVoices());
        renderToolbar(state);
        break;
      case 'open-modal':
        state.activeModal = actionEl.dataset.modal;
        renderModal(state, tts.getVoices());
        break;
      case 'close-modal':
        state.activeModal = null;
        renderModal(state, tts.getVoices());
        break;
      case 'run-voice-sample':
        state.activeModal = null;
        renderModal(state, tts.getVoices());
        handleVoiceTranscript(actionEl.dataset.command);
        break;
      case 'extract-from-live':
        if (webviewEl) {
          webviewEl.send('navi:extract-live-dom');
          state.statusText = 'Synced AI & speech with live webpage.';
          renderToolbar(state);
        }
        break;
      case 'test-voice-settings': {
        const testLang = normalizeAppLanguage(document.getElementById('set-language')?.value || state.settings.language);
        const accent = document.getElementById('set-voice-accent')?.value || 'auto';
        const gender = document.getElementById('set-voice-gender')?.value || 'any';
        const voiceURI = document.getElementById('set-voice')?.value || '';
        const resolved = resolveBestVoice(tts.getVoices(), { voiceURI, accent, gender });
        const label = resolved.voice ? `${resolved.voice.name}` : formatAccentLabel(accent);
        tts.speakOneShot(t(testLang, 'testVoicePhrase', { label }), { voiceURI, accent, gender });
        break;
      }
      case 'save-settings': {
        const newLang = normalizeAppLanguage(document.getElementById('set-language')?.value || state.settings.language);
        state.settings.theme = document.getElementById('set-theme')?.value || 'light';
        state.settings.zoom = Number(document.getElementById('set-zoom')?.value || 100);
        state.settings.voiceAccent = document.getElementById('set-voice-accent')?.value || 'auto';
        state.settings.voiceGender = document.getElementById('set-voice-gender')?.value || 'any';
        state.settings.voiceURI = document.getElementById('set-voice')?.value || '';
        state.settings.speechRate = Number(document.getElementById('set-speech-rate')?.value || state.settings.speechRate || 1.1);
        tts.setRate(state.settings.speechRate);
        state.settings.dyslexiaSpacing = Boolean(document.getElementById('set-dyslexia')?.checked);
        state.settings.highContrastLive = Boolean(document.getElementById('set-contrast-live')?.checked);
        state.settings.autoReadOnLoad = Boolean(document.getElementById('set-autoread')?.checked);
        state.settings.privacyShield = Boolean(document.getElementById('set-privacy')?.checked);
        state.settings.aiProvider = document.getElementById('set-ai-provider')?.value || 'local';
        state.settings.aiModel = document.getElementById('set-ai-model')?.value.trim() || '';
        state.settings.aiApiKey = document.getElementById('set-ai-key')?.value.trim() || '';
        state.settings.aiEndpoint = document.getElementById('set-ai-endpoint')?.value.trim() || '';

        platformBridge.setPrivacyShield(state.settings.privacyShield);
        state.activeModal = null;
        if (newLang !== state.settings.language) {
          setAppLanguage(newLang, false);
        }
        syncTtsToActiveTab();
        state.statusText = t(newLang, 'statusPreferencesSaved');
        persistState();
        renderAll();
        break;
      }
      default:
        break;
    }
  });

  app.addEventListener('change', (e) => {
    const id = e.target?.id;
    if (id === 'quick-lang-select') {
      setAppLanguage(e.target.value, true);
      return;
    }

    if (id === 'set-language') {
      const chosenLang = normalizeAppLanguage(e.target.value);
      const meta = getLanguageMeta(chosenLang);
      const accentEl = document.getElementById('set-voice-accent');
      if (accentEl) {
        accentEl.value = chosenLang === 'en' ? 'auto' : meta.bcp47;
      }
    }

    if (id !== 'set-language' && id !== 'set-voice-accent' && id !== 'set-voice-gender' && id !== 'set-voice') return;

    const accentEl = document.getElementById('set-voice-accent');
    const genderEl = document.getElementById('set-voice-gender');
    const voiceEl = document.getElementById('set-voice');
    const previewEl = document.getElementById('voice-match-preview');
    if (!accentEl || !genderEl || !voiceEl) return;

    const modalLang = normalizeAppLanguage(document.getElementById('set-language')?.value || state.settings.language);
    const accent = accentEl.value || 'auto';
    const gender = genderEl.value || 'any';
    const allVoices = tts.getVoices();

    if (id === 'set-language' || id === 'set-voice-accent' || id === 'set-voice-gender') {
      voiceEl.innerHTML = buildVoiceOptionsMarkup(allVoices, { accent, gender, selectedURI: '', lang: modalLang });
      voiceEl.value = '';
    }

    if (previewEl) {
      const resolved = resolveBestVoice(allVoices, {
        voiceURI: voiceEl.value || '',
        accent,
        gender,
      });
      previewEl.textContent = describeResolvedVoice(resolved, gender, accent);
    }
  });

  // Global keyboard shortcuts for screen-reader & keyboard-first users
  window.addEventListener('keydown', (e) => {
    const tag = document.activeElement?.tagName?.toLowerCase();
    const isTyping = tag === 'input' || tag === 'textarea' || tag === 'select';

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'l') {
      e.preventDefault();
      const input = document.getElementById('url-input');
      if (input) {
        input.focus();
        input.select();
      }
      return;
    }

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 't') {
      e.preventDefault();
      openNewTab();
      return;
    }

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'w') {
      e.preventDefault();
      closeTab(state.activeTabId);
      return;
    }

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'o') {
      e.preventDefault();
      openLocalDocument();
      return;
    }

    if (e.altKey && e.key === 'ArrowLeft') {
      e.preventDefault();
      triggerHistory(-1);
      return;
    }

    if (e.altKey && e.key === 'ArrowRight') {
      e.preventDefault();
      triggerHistory(1);
      return;
    }

    if (e.key === 'Escape') {
      if (state.activeModal) {
        state.activeModal = null;
        renderModal(state, tts.getVoices());
      } else if (state.isListening) {
        voice.stop();
      }
      return;
    }

    if (isTyping || state.activeModal) return;

    const activeTab = getActiveTab(state);
    const inActiveExam = Boolean(activeTab.page?.exam && activeTab.examSession?.active && !activeTab.page.exam.submitted);

    if (e.shiftKey && e.key === 'ArrowUp') {
      e.preventDefault();
      stepSpeechSpeed(1, true);
      return;
    }
    if (e.shiftKey && e.key === 'ArrowDown') {
      e.preventDefault();
      stepSpeechSpeed(-1, true);
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (inActiveExam && stepExamOption(1)) return;
      jumpParagraph(1, true);
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (inActiveExam && stepExamOption(-1)) return;
      jumpParagraph(-1, true);
      return;
    }
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      if (inActiveExam) {
        moveExamQuestion(1);
      } else {
        jumpHeading(1);
      }
      return;
    }
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      if (inActiveExam) {
        moveExamQuestion(-1);
      } else {
        jumpHeading(-1);
      }
      return;
    }
    if (e.key === 'Enter' && inActiveExam && !['button', 'a', 'summary'].includes(tag)) {
      if (activeTab.examSession.pendingSubmit) {
        e.preventDefault();
        confirmExamSubmit();
        return;
      }
      if (activeTab.examSession.pendingAnswer) {
        e.preventDefault();
        confirmExamAnswer();
        return;
      }
    }

    if (e.key === 'F1' || e.key.toLowerCase() === 'g') {
      e.preventDefault();
      state.activeModal = 'guide';
      renderModal(state, tts.getVoices());
      speakNavigationGuide();
      return;
    }

    if (e.code === 'Space' && !['button', 'a', 'summary'].includes(tag)) {
      e.preventDefault();
      tts.toggle(activeTab.activeParagraphIndex);
    } else if (e.key.toLowerCase() === 'm') {
      e.preventDefault();
      voice.start();
    } else if (e.key.toLowerCase() === 'h') {
      e.preventDefault();
      jumpHeading(e.shiftKey ? -1 : 1);
    } else if (e.key.toLowerCase() === 'a') {
      e.preventDefault();
      state.aiDrawerOpen = !state.aiDrawerOpen;
      renderAiDrawer(state);
      renderReader(state);
      renderToolbar(state);
    } else if (e.key.toLowerCase() === 'd') {
      e.preventDefault();
      state.settings.theme = state.settings.theme === 'dark' ? 'light' : 'dark';
      persistState();
      renderAll();
    } else if (e.key === '=' || e.key === '+') {
      e.preventDefault();
      stepZoom(1);
    } else if (e.key === '-') {
      e.preventDefault();
      stepZoom(-1);
    }
  });

  window.addEventListener('resize', () => {
    renderAiDrawer(state);
  });
}

async function bootstrap() {
  const root = document.getElementById('app');
  mountBrowserShell(root);
  wireEventDelegation();

  if (platformBridge.isDesktopElectron) {
    webviewPreloadPath = await platformBridge.getWebviewPreloadPath();
    platformBridge.onOpenUrlInNavi((url) => {
      if (url) {
        openNewTab('navi://home');
        navigateTo(url, { autoSpeak: true });
      }
    });
  }

  const saved = await platformBridge.loadState();
  if (saved) {
    if (saved.settings) state.settings = { ...state.settings, ...saved.settings };
    if (Array.isArray(saved.bookmarks)) state.bookmarks = saved.bookmarks;
    if (Array.isArray(saved.historyEntries)) state.historyEntries = saved.historyEntries;
  }

  const aiDefaults = await platformBridge.getAiDefaults();
  if (aiDefaults?.hasGeminiKey) {
    if (!saved?.settings?.aiProvider || saved.settings.aiProvider === 'local') {
      state.settings.aiProvider = aiDefaults.defaultProvider || 'gemini';
    }
    if (!state.settings.aiModel || state.settings.aiModel === 'gemini-2.5-flash') {
      state.settings.aiModel = aiDefaults.defaultGeminiModel || 'gemini-3.5-flash-lite';
    }
  }

  const savedLang = normalizeAppLanguage(state.settings.language);
  state.settings.language = savedLang;
  for (const tab of state.tabs) {
    rebuildInternalTabForLanguage(tab, savedLang);
  }
  const activeTab = getActiveTab(state);
  state.statusText = t(savedLang, 'statusReadyDefault', {
    current: (activeTab.activeParagraphIndex || 0) + 1,
    total: activeTab.page?.speakableBlocks?.length || 1,
  });

  platformBridge.setPrivacyShield(state.settings.privacyShield);
  syncTtsToActiveTab();
  renderAll();

  if ('speechSynthesis' in window) {
    window.speechSynthesis.onvoiceschanged = () => {
      if (state.activeModal === 'settings') {
        renderModal(state, tts.getVoices());
      }
    };
  }

  // Register PWA service worker for Mobile/Web Standalone mode (skip file:// in Electron)
  if ('serviceWorker' in navigator && window.location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

bootstrap();
