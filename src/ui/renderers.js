import { getNavigationGuideSections, getQuickSites } from '../../shared/default-pages.js';
import { getLanguageMeta, normalizeAppLanguage, SUPPORTED_LANGUAGES, t } from '../../shared/i18n.js';
import {
  describeResolvedVoice,
  filterVoicesByPreferences,
  getAvailableAccents,
  inferVoiceGender,
  resolveBestVoice,
  SPEECH_SPEEDS,
} from '../engines/tts.js';
import { getActiveTab } from '../state/store.js';

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildVoiceOptionsMarkup(voices = [], { accent = 'auto', gender = 'any', selectedURI = '', lang = 'en' } = {}) {
  let voicePool = filterVoicesByPreferences(voices, { accent, gender });
  if (voicePool.length === 0 && accent !== 'auto') {
    voicePool = filterVoicesByPreferences(voices, { accent, gender: 'any' });
  }
  if (voicePool.length === 0 && gender !== 'any') {
    voicePool = filterVoicesByPreferences(voices, { accent: 'auto', gender });
  }
  if (voicePool.length === 0) {
    voicePool = voices;
  }
  return `<option value="">${escapeHtml(t(lang, 'autoMatchVoiceOpt'))}</option>${voicePool
    .slice(0, 35)
    .map((v) => {
      const g = inferVoiceGender(v);
      const gTag = g === 'neutral' ? '' : ` • ${g.charAt(0).toUpperCase() + g.slice(1)}`;
      return `<option value="${escapeHtml(v.voiceURI)}" ${selectedURI === v.voiceURI ? 'selected' : ''}>${escapeHtml(v.name)} (${escapeHtml(v.lang)}${gTag})</option>`;
    })
    .join('')}`;
}

function getDisplayUrl(url) {
  if (!url) return '';
  return url.replace(/^https?:\/\//i, '');
}

function getZoomScaleClass(zoom) {
  const map = {
    100: 'text-[100%]',
    125: 'text-[115%]',
    150: 'text-[130%]',
    175: 'text-[145%]',
    200: 'text-[160%]',
  };
  return map[zoom] || 'text-[100%]';
}

function formatClock(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds || 0));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

/**
 * Renders the static outer shell once so live <webview> instances are never unnecessarily recreated.
 */
export function mountBrowserShell(rootEl, lang = 'en') {
  rootEl.innerHTML = `
    <div id="navi-root" class="min-h-screen flex flex-col bg-light-surface text-light-on-surface dark:bg-dark-surface dark:text-dark-on-surface pb-20 lg:pb-0">
      <a id="skip-to-content-link" href="#reader-main" class="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-gutter-md focus:py-gutter-sm focus:rounded-full focus:bg-light-primary focus:text-light-on-primary dark:focus:bg-dark-primary dark:focus:text-dark-on-primary font-label text-label-md">
        ${escapeHtml(t(lang, 'skipToContent'))}
      </a>

      <!-- Top Tab Strip + Language + Mode Switcher -->
      <div id="navi-tab-strip" class="bg-light-surface-container dark:bg-dark-surface-container border-b border-light-outline-variant dark:border-dark-outline-variant px-gutter-sm sm:px-gutter-lg py-gutter-xs"></div>

      <!-- Top Browser & Voice Command Chrome -->
      <header id="navi-header" class="sticky top-0 z-30 bg-light-surface-container-low dark:bg-dark-surface-container-low border-b border-light-outline-variant dark:border-dark-outline-variant px-gutter-sm sm:px-gutter-lg py-gutter-sm">
        <div class="max-w-[1440px] mx-auto flex flex-col gap-gutter-sm">
          <!-- Row 1: Brand, Navigation, URL/Search Bar, Mic, Settings -->
          <div id="navi-toolbar-row1" class="flex flex-wrap items-center justify-between gap-gutter-sm sm:gap-gutter-md"></div>
          <!-- Row 2: Speech Playback & Landmark Controls -->
          <nav id="navi-toolbar-row2" aria-label="Speech playback and page landmark controls" class="flex flex-wrap items-center justify-between gap-gutter-sm pt-gutter-xs border-t border-light-outline-variant dark:border-dark-outline-variant"></nav>
        </div>
      </header>

      <!-- Main Workspace -->
      <div id="navi-workspace" class="flex-1 max-w-[1440px] w-full mx-auto px-gutter-sm sm:px-gutter-lg py-gutter-md sm:py-gutter-lg grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
        <!-- Main Content Column (Reader and/or Live Chromium View) -->
        <div id="navi-main-col" class="lg:col-span-8 flex flex-col gap-gutter-md min-w-0">
          <!-- Live Web View Host (persistent so Electron <webview> keeps state) -->
          <section id="live-webview-section" aria-label="Live webpage view" class="hidden rounded-lg overflow-hidden border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest flex-col">
            <div id="live-webview-banner" class="flex flex-wrap items-center justify-between gap-gutter-sm px-gutter-md py-gutter-xs bg-light-surface-container-low dark:bg-dark-surface-container-low border-b border-light-outline-variant dark:border-dark-outline-variant"></div>
            <div id="live-webview-container" class="w-full h-[65vh] min-h-[460px] bg-white relative"></div>
          </section>

          <!-- Accessible Reader View -->
          <main id="reader-main" tabindex="-1" class="rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md sm:p-gutter-xl flex flex-col gap-gutter-lg"></main>
        </div>

        <!-- Desktop Right Rail / Mobile Slide-up Sheet: Navi AI Assistant -->
        <aside id="ai-assistant-panel" aria-label="Navi AI Assistant" class="lg:col-span-4 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-md"></aside>
      </div>

      <!-- Mobile Bottom Accessibility Dock (< lg) -->
      <nav id="mobile-bottom-dock" aria-label="Mobile quick accessibility controls" class="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-light-surface-container-low dark:bg-dark-surface-container-low border-t border-light-outline-variant dark:border-dark-outline-variant px-gutter-sm pt-gutter-xs navi-safe-bottom"></nav>

      <!-- Modal Layer (Settings, Voice Command Bar, Bookmarks, History, Mobile Tabs) -->
      <div id="navi-modal-layer" class="hidden fixed inset-0 z-50 bg-black/55 backdrop-blur-[1px] items-center justify-center p-gutter-md" role="dialog" aria-modal="true"></div>
    </div>
  `;
}

export function renderTabStrip(state) {
  const host = document.getElementById('navi-tab-strip');
  if (!host) return;
  const activeTab = getActiveTab(state);
  const lang = normalizeAppLanguage(state.settings.language);

  const skipLink = document.getElementById('skip-to-content-link');
  if (skipLink) skipLink.textContent = t(lang, 'skipToContent');

  const tabsHtml = state.tabs
    .map((tab, idx) => {
      const isActive = tab.id === activeTab.id;
      return `
        <div role="presentation" class="inline-flex items-center max-w-[230px] min-w-[130px] rounded-full border transition-colors duration-state-change ease-state-change ${
          isActive
            ? 'bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border-light-primary dark:border-dark-primary text-light-on-surface dark:text-dark-on-surface'
            : 'bg-light-surface-container-low dark:bg-dark-surface-container-low border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high'
        }">
          <button
            type="button"
            role="tab"
            aria-selected="${isActive}"
            data-action="switch-tab"
            data-tab-id="${escapeHtml(tab.id)}"
            title="${escapeHtml(tab.title)} (${escapeHtml(tab.url)})"
            class="flex-1 min-w-0 flex items-center gap-gutter-xs pl-gutter-md pr-gutter-xs py-1.5 text-left font-label text-label-sm truncate rounded-l-full"
          >
            <span class="material-symbols-outlined text-body-md ${isActive ? 'text-light-primary dark:text-dark-primary' : ''}" aria-hidden="true">${
              tab.loading ? 'hourglass_top' : tab.url.startsWith('navi://') ? 'explore' : 'public'
            }</span>
            <span class="truncate">${idx + 1}. ${escapeHtml(tab.title || t(lang, 'newTab'))}</span>
          </button>
          ${
            state.tabs.length > 1
              ? `<button
                  type="button"
                  data-action="close-tab"
                  data-tab-id="${escapeHtml(tab.id)}"
                  aria-label="${escapeHtml(t(lang, 'closeTabAria', { title: tab.title }))}"
                  class="inline-flex items-center justify-center w-7 h-7 mr-1 rounded-full hover:bg-light-surface-variant dark:hover:bg-dark-surface-variant text-light-on-surface-variant dark:text-dark-on-surface-variant"
                >
                  <span class="material-symbols-outlined text-body-md" aria-hidden="true">close</span>
                </button>`
              : ''
          }
        </div>
      `;
    })
    .join('');

  const viewBtn = (mode, icon, label) => {
    const active = state.viewMode === mode;
    return `
      <button
        type="button"
        data-action="set-view-mode"
        data-mode="${mode}"
        aria-pressed="${active}"
        class="inline-flex items-center gap-1 px-gutter-sm py-1 rounded-full font-label text-label-sm transition-colors duration-state-change ${
          active
            ? 'bg-light-secondary text-light-on-secondary dark:bg-dark-secondary dark:text-dark-on-secondary'
            : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-highest dark:hover:bg-dark-surface-container-highest'
        }"
      >
        <span class="material-symbols-outlined text-body-md" aria-hidden="true">${icon}</span>
        <span class="hidden sm:inline">${escapeHtml(label)}</span>
      </button>
    `;
  };

  host.innerHTML = `
    <div class="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-gutter-sm">
      <div class="flex items-center gap-gutter-xs overflow-x-auto navi-tab-scroll flex-1 min-w-0 py-0.5" role="tablist" aria-label="Browser tabs">
        ${tabsHtml}
        <button
          type="button"
          data-action="new-tab"
          aria-label="${escapeHtml(t(lang, 'newTabAria'))}"
          class="inline-flex items-center justify-center gap-1 shrink-0 min-h-8 px-gutter-sm rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface font-label text-label-sm hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
        >
          <span class="material-symbols-outlined text-body-md" aria-hidden="true">add</span>
          <span class="hidden md:inline">${escapeHtml(t(lang, 'newTab'))}</span>
        </button>
      </div>

      <div class="flex items-center gap-gutter-xs shrink-0">
        <div class="inline-flex items-center gap-1 px-gutter-sm py-0.5 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant">
          <span class="material-symbols-outlined text-body-md text-light-secondary dark:text-dark-secondary" aria-hidden="true">translate</span>
          <select
            id="quick-lang-select"
            aria-label="${escapeHtml(t(lang, 'switchLanguageAria'))}"
            class="bg-transparent border-0 font-label text-label-sm text-light-on-surface dark:text-dark-on-surface focus:outline-none cursor-pointer pr-1"
          >
            ${SUPPORTED_LANGUAGES.map(
              (l) => `<option value="${l.code}" ${lang === l.code ? 'selected' : ''}>${escapeHtml(l.nativeLabel)}</option>`
            ).join('')}
          </select>
        </div>

        <div role="group" aria-label="${escapeHtml(t(lang, 'viewModeGroupAria'))}" class="inline-flex items-center p-0.5 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant">
          ${viewBtn('reader', 'article', t(lang, 'viewReader'))}
          ${viewBtn('live', 'web', t(lang, 'viewLive'))}
          ${viewBtn('split', 'vertical_split', t(lang, 'viewSplit'))}
        </div>

        <button
          type="button"
          data-action="open-modal"
          data-modal="bookmarks"
          aria-label="${escapeHtml(t(lang, 'bookmarksAria'))}"
          class="hidden sm:inline-flex items-center justify-center w-8 h-8 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
        >
          <span class="material-symbols-outlined text-body-md" aria-hidden="true">bookmarks</span>
        </button>

        <button
          type="button"
          data-action="open-modal"
          data-modal="history"
          aria-label="${escapeHtml(t(lang, 'historyAria'))}"
          class="hidden sm:inline-flex items-center justify-center w-8 h-8 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
        >
          <span class="material-symbols-outlined text-body-md" aria-hidden="true">history</span>
        </button>

        <button
          type="button"
          data-action="toggle-theme"
          aria-label="${escapeHtml(state.settings.theme === 'dark' ? t(lang, 'themeLightAria') : t(lang, 'themeDarkAria'))}"
          class="inline-flex items-center justify-center w-8 h-8 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
        >
          <span class="material-symbols-outlined text-body-md" aria-hidden="true">${state.settings.theme === 'dark' ? 'light_mode' : 'contrast'}</span>
        </button>
      </div>
    </div>
  `;
}

export function renderToolbar(state) {
  const row1 = document.getElementById('navi-toolbar-row1');
  const row2 = document.getElementById('navi-toolbar-row2');
  if (!row1 || !row2) return;

  const lang = normalizeAppLanguage(state.settings.language);
  const activeTab = getActiveTab(state);
  const canBack = activeTab.historyIndex > 0;
  const canForward = activeTab.historyIndex < activeTab.history.length - 1;
  const isBookmarked = state.bookmarks.some((b) => b.url === activeTab.url);
  const isSpeaking = state.speechStatus === 'speaking';

  row1.innerHTML = `
    <div class="flex items-center gap-gutter-sm">
      <button type="button" data-action="go-home" aria-label="${escapeHtml(t(lang, 'navHomeAria'))}" class="flex items-center gap-gutter-sm text-left rounded-full pr-gutter-xs">
        <span class="inline-flex items-center justify-center w-9 h-9 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary shrink-0">
          <span class="material-symbols-outlined text-title-lg" aria-hidden="true">explore</span>
        </span>
        <span class="flex flex-col">
          <span class="font-title text-title-md text-light-on-surface dark:text-dark-on-surface leading-none">Navi</span>
          <span class="hidden sm:inline font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">${escapeHtml(t(lang, 'brandSubtitle'))}</span>
        </span>
      </button>
    </div>

    <div class="flex-1 flex items-center gap-gutter-xs sm:gap-gutter-sm min-w-[240px] max-w-3xl">
      <div class="flex items-center gap-gutter-xs" role="group" aria-label="Page history">
        <button
          type="button"
          data-action="nav-back"
          ${canBack ? '' : 'disabled'}
          aria-label="${escapeHtml(t(lang, 'navBackAria'))}"
          class="inline-flex items-center justify-center w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant disabled:opacity-40 hover:bg-light-surface-container dark:hover:bg-dark-surface-container"
        >
          <span class="material-symbols-outlined text-title-lg" aria-hidden="true">arrow_back</span>
        </button>
        <button
          type="button"
          data-action="nav-forward"
          ${canForward ? '' : 'disabled'}
          aria-label="${escapeHtml(t(lang, 'navForwardAria'))}"
          class="hidden sm:inline-flex items-center justify-center w-11 h-11 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant disabled:opacity-40 hover:bg-light-surface-container dark:hover:bg-dark-surface-container"
        >
          <span class="material-symbols-outlined text-title-lg" aria-hidden="true">arrow_forward</span>
        </button>
        <button
          type="button"
          data-action="nav-reload"
          aria-label="${escapeHtml(t(lang, 'navReloadAria'))}"
          class="inline-flex items-center justify-center w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container"
        >
          <span class="material-symbols-outlined text-title-lg ${activeTab.loading ? 'animate-spin' : ''}" aria-hidden="true">${
            activeTab.loading ? 'progress_activity' : 'refresh'
          }</span>
        </button>
      </div>

      <div class="relative flex-1 min-w-0">
        <form id="url-form" role="search" class="flex items-center w-full min-h-11 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline dark:border-dark-outline px-gutter-md gap-gutter-sm focus-within:border-light-primary dark:focus-within:border-dark-primary focus-within:ring-2 focus-within:ring-light-primary dark:focus-within:ring-dark-primary">
          <span class="material-symbols-outlined text-light-tertiary dark:text-dark-tertiary text-title-lg" aria-hidden="true">${
            activeTab.page?.isSecure ? 'lock' : 'public'
          }</span>
          <input
            id="url-input"
            type="search"
            role="combobox"
            autocomplete="off"
            aria-autocomplete="list"
            aria-expanded="${Boolean(state.omnibox?.open && state.omnibox?.items?.length)}"
            aria-controls="omnibox-suggestions"
            aria-label="${escapeHtml(t(lang, 'urlAria'))}"
            value="${escapeHtml(getDisplayUrl(activeTab.url))}"
            placeholder="${escapeHtml(t(lang, 'urlPlaceholder'))}"
            class="flex-1 min-w-0 bg-transparent border-0 p-0 font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant focus:outline-none"
          >
          <kbd class="hidden md:inline-block px-gutter-sm py-0.5 rounded-sm bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant font-mono text-mono-sm">Ctrl+L</kbd>
          <button type="submit" aria-label="${escapeHtml(t(lang, 'urlGoAria'))}" class="inline-flex items-center justify-center w-9 h-9 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high">
            <span class="material-symbols-outlined text-title-lg" aria-hidden="true">arrow_forward</span>
          </button>
        </form>
        <div id="omnibox-suggestions" role="listbox" aria-label="${escapeHtml(t(lang, 'omniboxSuggestionsLabel'))}" class="hidden absolute left-0 right-0 top-full mt-1 z-50 rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border-2 border-light-primary dark:border-dark-primary shadow-xl overflow-hidden max-h-[340px] overflow-y-auto"></div>
      </div>
    </div>

    <div class="flex items-center gap-gutter-sm">
      <button
        id="mic-toggle-btn"
        type="button"
        data-action="toggle-mic"
        aria-pressed="${state.isListening}"
        class="hidden sm:inline-flex items-center justify-center gap-gutter-sm min-h-11 px-gutter-lg py-gutter-sm rounded-full ${
          state.isListening
            ? 'bg-light-primary-container text-light-on-primary ring-2 ring-light-primary dark:ring-dark-primary'
            : 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:bg-light-primary-container'
        } font-label text-label-lg transition-colors duration-state-change"
      >
        <span class="material-symbols-outlined text-title-lg" aria-hidden="true">${state.isListening ? 'hearing' : 'mic'}</span>
        <span>${escapeHtml(state.isListening ? t(lang, 'listening') : t(lang, 'speakCommand'))}</span>
        <kbd class="px-gutter-sm py-0.5 rounded-sm bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary font-mono text-mono-sm">M</kbd>
      </button>

      <button
        type="button"
        data-action="open-modal"
        data-modal="voice"
        aria-label="${escapeHtml(t(lang, 'voiceBarAria'))}"
        title="${escapeHtml(t(lang, 'voiceBarAria'))}"
        class="hidden sm:inline-flex items-center justify-center w-11 h-11 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container"
      >
        <span class="material-symbols-outlined text-title-lg" aria-hidden="true">keyboard_voice</span>
      </button>

      <button
        type="button"
        data-action="open-local-file"
        aria-label="${escapeHtml(t(lang, 'openLocalFileAria'))}"
        title="${escapeHtml(t(lang, 'openLocalFileAria'))}"
        class="inline-flex items-center justify-center gap-1 min-h-10 sm:min-h-11 px-gutter-sm sm:px-gutter-md rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container font-label text-label-sm"
      >
        <span class="material-symbols-outlined text-title-lg text-light-secondary dark:text-dark-secondary" aria-hidden="true">folder_open</span>
        <span class="hidden xl:inline">${escapeHtml(t(lang, 'openLocalFile'))}</span>
      </button>

      <button
        type="button"
        data-action="toggle-bookmark"
        aria-pressed="${isBookmarked}"
        aria-label="${escapeHtml(isBookmarked ? t(lang, 'bookmarkRemoveAria') : t(lang, 'bookmarkAddAria'))}"
        class="inline-flex items-center justify-center w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container"
      >
        <span class="material-symbols-outlined text-title-lg ${isBookmarked ? 'text-light-primary dark:text-dark-primary' : ''}" aria-hidden="true">${
          isBookmarked ? 'bookmark_added' : 'bookmark_add'
        }</span>
      </button>

      <button
        type="button"
        data-action="open-modal"
        data-modal="guide"
        aria-label="${escapeHtml(t(lang, 'guideAria'))}"
        title="${escapeHtml(t(lang, 'guideAria'))}"
        class="inline-flex items-center justify-center gap-1 min-h-10 sm:min-h-11 px-gutter-sm rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container font-label text-label-sm"
      >
        <span class="material-symbols-outlined text-title-lg text-light-secondary dark:text-dark-secondary" aria-hidden="true">help</span>
        <span class="hidden xl:inline">${escapeHtml(t(lang, 'guide'))}</span>
      </button>

      <button
        type="button"
        data-action="open-modal"
        data-modal="settings"
        aria-label="${escapeHtml(t(lang, 'settingsAria'))}"
        class="inline-flex items-center justify-center w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container"
      >
        <span class="material-symbols-outlined text-title-lg" aria-hidden="true">accessibility_new</span>
      </button>
    </div>
  `;

  const voiceBadgeText =
    state.settings.voiceAccent === 'auto' && state.settings.voiceGender === 'any'
      ? `${t(lang, 'voice')} (${getLanguageMeta(lang).shortLabel})`
      : `${state.settings.voiceAccent === 'auto' ? getLanguageMeta(lang).shortLabel : state.settings.voiceAccent}${
          state.settings.voiceGender === 'any'
            ? ''
            : ` • ${state.settings.voiceGender.charAt(0).toUpperCase() + state.settings.voiceGender.slice(1)}`
        }`;

  row2.innerHTML = `
    <div class="hidden lg:flex flex-wrap items-center gap-gutter-sm">
      <button
        id="speech-toggle-btn"
        type="button"
        data-action="toggle-speech"
        aria-pressed="${isSpeaking}"
        class="inline-flex items-center justify-center gap-gutter-sm min-h-11 px-gutter-md py-gutter-xs rounded-full bg-light-secondary dark:bg-dark-secondary text-light-on-secondary dark:text-dark-on-secondary font-label text-label-md hover:opacity-95"
      >
        <span class="material-symbols-outlined text-title-lg" aria-hidden="true">${isSpeaking ? 'pause' : 'play_arrow'}</span>
        <span>${escapeHtml(isSpeaking ? t(lang, 'pauseReading') : state.speechStatus === 'paused' ? t(lang, 'resumeReading') : t(lang, 'readPage'))}</span>
        <kbd class="px-gutter-sm py-0.5 rounded-sm bg-light-on-secondary-container dark:bg-dark-secondary-container text-light-on-secondary dark:text-dark-on-secondary-container font-mono text-mono-sm">Space</kbd>
      </button>

      <button
        type="button"
        data-action="stop-speech"
        class="inline-flex items-center justify-center gap-gutter-xs min-h-11 px-gutter-md py-gutter-xs rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest text-light-on-surface dark:text-dark-on-surface border border-light-outline dark:border-dark-outline font-label text-label-md hover:bg-light-surface-container dark:hover:bg-dark-surface-container"
      >
        <span class="material-symbols-outlined text-title-lg" aria-hidden="true">stop</span>
        <span>${escapeHtml(t(lang, 'stop'))}</span>
      </button>

      <button
        type="button"
        data-action="cycle-speed"
        aria-label="${escapeHtml(t(lang, 'speedAria', { rate: state.settings.speechRate }))}"
        class="inline-flex items-center justify-center gap-gutter-xs min-h-11 px-gutter-md py-gutter-xs rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest text-light-on-surface dark:text-dark-on-surface border border-light-outline dark:border-dark-outline font-label text-label-md tabular-nums hover:bg-light-surface-container dark:hover:bg-dark-surface-container"
      >
        <span class="material-symbols-outlined text-title-lg" aria-hidden="true">speed</span>
        <span>${escapeHtml(t(lang, 'speedSuffix', { rate: state.settings.speechRate }))}</span>
      </button>

      <button
        type="button"
        data-action="open-modal"
        data-modal="settings"
        aria-label="${escapeHtml(t(lang, 'voiceSettingsAria'))}"
        class="inline-flex items-center justify-center gap-gutter-xs min-h-11 px-gutter-md py-gutter-xs rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest text-light-on-surface dark:text-dark-on-surface border border-light-outline dark:border-dark-outline font-label text-label-md hover:bg-light-surface-container dark:hover:bg-dark-surface-container"
      >
        <span class="material-symbols-outlined text-title-lg text-light-secondary dark:text-dark-secondary" aria-hidden="true">record_voice_over</span>
        <span>${escapeHtml(voiceBadgeText)}</span>
      </button>

      <div class="h-6 w-px bg-light-outline-variant dark:bg-dark-outline-variant" aria-hidden="true"></div>

      <button
        type="button"
        data-action="next-heading"
        class="inline-flex items-center justify-center gap-gutter-xs min-h-11 px-gutter-md py-gutter-xs rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest text-light-on-surface dark:text-dark-on-surface border border-light-outline dark:border-dark-outline font-label text-label-md hover:bg-light-surface-container dark:hover:bg-dark-surface-container"
      >
        <span class="material-symbols-outlined text-title-lg" aria-hidden="true">format_h2</span>
        <span>${escapeHtml(t(lang, 'nextHeading'))}</span>
        <kbd class="px-gutter-sm py-0.5 rounded-sm bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant font-mono text-mono-sm">H</kbd>
      </button>

      <button
        type="button"
        data-action="toggle-ai-drawer"
        aria-pressed="${state.aiDrawerOpen}"
        class="inline-flex items-center justify-center gap-gutter-xs min-h-11 px-gutter-md py-gutter-xs rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest text-light-on-surface dark:text-dark-on-surface border border-light-outline dark:border-dark-outline font-label text-label-md hover:bg-light-surface-container dark:hover:bg-dark-surface-container"
      >
        <span class="material-symbols-outlined text-title-lg text-light-secondary dark:text-dark-secondary" aria-hidden="true">auto_awesome</span>
        <span>${escapeHtml(state.aiDrawerOpen ? t(lang, 'hideAi') : t(lang, 'showAi'))}</span>
        <kbd class="px-gutter-sm py-0.5 rounded-sm bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant font-mono text-mono-sm">A</kbd>
      </button>
    </div>

    <div role="status" aria-live="polite" class="flex items-center gap-gutter-sm px-gutter-md py-1.5 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant max-w-full">
      <span class="material-symbols-outlined text-light-secondary dark:text-dark-secondary text-title-lg shrink-0" aria-hidden="true">graphic_eq</span>
      <span id="spoken-status-text" class="font-label text-label-md text-light-on-surface dark:text-dark-on-surface truncate">
        ${escapeHtml(state.statusText)}
      </span>
      ${
        state.sleepTimer?.active
          ? `<span class="font-mono text-mono-sm px-gutter-sm py-0.5 rounded-full bg-light-primary text-light-on-primary shrink-0">${escapeHtml(
              t(lang, 'timerBadge', { clock: formatClock(state.sleepTimer.remainingSeconds) })
            )}</span>`
          : ''
      }
    </div>
  `;
}

export function renderReader(state) {
  const reader = document.getElementById('reader-main');
  const mainCol = document.getElementById('navi-main-col');
  if (!reader || !mainCol) return;

  const lang = normalizeAppLanguage(state.settings.language);
  const showReader = state.viewMode === 'reader' || state.viewMode === 'split';
  reader.classList.toggle('hidden', !showReader);
  reader.classList.toggle('navi-dyslexia-spacing', Boolean(state.settings.dyslexiaSpacing));

  mainCol.className = `${
    state.aiDrawerOpen ? 'lg:col-span-8' : 'lg:col-span-12'
  } flex flex-col gap-gutter-md min-w-0 ${getZoomScaleClass(state.settings.zoom)}`;

  if (!showReader) return;

  const tab = getActiveTab(state);
  const page = tab.page;

  if (tab.loading) {
    reader.innerHTML = `
      <div class="flex flex-col items-center justify-center py-section gap-gutter-md text-center">
        <span class="material-symbols-outlined text-display-lg text-light-secondary dark:text-dark-secondary animate-spin" aria-hidden="true">progress_activity</span>
        <h1 class="font-headline text-headline-md">${escapeHtml(t(lang, 'loadingAccessibleView'))}</h1>
        <p class="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
          ${escapeHtml(t(lang, 'loadingExtracting', { url: tab.url }))}
        </p>
      </div>
    `;
    return;
  }

  if (tab.error) {
    reader.innerHTML = `
      <div class="rounded-lg bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container p-gutter-lg flex flex-col gap-gutter-md">
        <div class="flex items-center gap-gutter-sm">
          <span class="material-symbols-outlined text-headline-md" aria-hidden="true">error</span>
          <h1 class="font-headline text-headline-md">${escapeHtml(t(lang, 'unableToOpenPage'))}</h1>
        </div>
        <p class="font-body text-body-md">${escapeHtml(tab.error)}</p>
        <div class="flex flex-wrap gap-gutter-sm">
          <button type="button" data-action="nav-reload" class="inline-flex items-center gap-gutter-xs min-h-11 px-gutter-md rounded-full bg-light-primary text-light-on-primary font-label text-label-md">
            <span class="material-symbols-outlined text-title-md" aria-hidden="true">refresh</span>
            ${escapeHtml(t(lang, 'tryAgain'))}
          </button>
          <button type="button" data-action="set-view-mode" data-mode="live" class="inline-flex items-center gap-gutter-xs min-h-11 px-gutter-md rounded-full bg-light-surface-container-lowest text-light-on-surface border border-light-outline font-label text-label-md">
            <span class="material-symbols-outlined text-title-md" aria-hidden="true">web</span>
            ${escapeHtml(t(lang, 'openInLiveWebView'))}
          </button>
          <button type="button" data-action="go-home" class="inline-flex items-center gap-gutter-xs min-h-11 px-gutter-md rounded-full bg-light-surface-container-lowest text-light-on-surface border border-light-outline font-label text-label-md">
            ${escapeHtml(t(lang, 'returnHome'))}
          </button>
        </div>
      </div>
    `;
    return;
  }

  const speakableIds = (page.speakableBlocks || []).map((b) => b.id);
  const activeSpeakableBlockId = speakableIds[tab.activeParagraphIndex] || null;

  const blocksHtml = (page.blocks || [])
    .map((block) => {
      if (block.type === 'heading') {
        const sizeClass =
          block.level <= 2
            ? 'font-headline text-headline-md mt-gutter-sm'
            : 'font-title text-title-lg mt-gutter-xs';
        return `
          <h${Math.min(4, Math.max(2, block.level))}
            id="${escapeHtml(block.headingId || block.id)}"
            tabindex="-1"
            class="${sizeClass} text-light-on-surface dark:text-dark-on-surface flex items-center justify-between gap-gutter-sm group"
          >
            <span>${escapeHtml(block.text)}</span>
            <button
              type="button"
              data-action="speak-from-heading"
              data-block-index="${page.blocks.indexOf(block)}"
              aria-label="${escapeHtml(t(lang, 'readAloudFrom', { text: block.text }))}"
              class="opacity-70 group-hover:opacity-100 focus:opacity-100 inline-flex items-center gap-1 px-gutter-sm py-1 rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-secondary dark:text-dark-secondary font-label text-label-sm"
            >
              <span class="material-symbols-outlined text-body-md" aria-hidden="true">volume_up</span>
              <span>${escapeHtml(t(lang, 'readWordBtn'))}</span>
            </button>
          </h${Math.min(4, Math.max(2, block.level))}>
        `;
      }

      if (block.type === 'image') {
        return `
          <section aria-label="${escapeHtml(t(lang, 'aiImageDescTitle'))}" class="grid grid-cols-1 md:grid-cols-12 gap-gutter-md items-stretch my-gutter-xs">
            <figure class="md:col-span-6 rounded-lg overflow-hidden border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low flex items-center justify-center min-h-[190px]">
              <img
                src="${escapeHtml(block.src)}"
                alt="${escapeHtml(block.alt)}"
                loading="lazy"
                onerror="this.style.display='none';this.nextElementSibling.style.display='flex';"
                class="w-full h-56 object-cover"
              >
              <div style="display:none" class="flex-col items-center justify-center p-gutter-md text-center gap-gutter-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                <span class="material-symbols-outlined text-display-lg text-light-secondary dark:text-dark-secondary" aria-hidden="true">image</span>
                <span class="font-label text-label-sm">${escapeHtml(block.caption || 'Figure')}</span>
              </div>
            </figure>

            <article class="md:col-span-6 h-full rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col justify-between gap-gutter-sm">
              <header class="flex flex-col gap-gutter-xs">
                <div class="flex items-center gap-gutter-xs text-light-secondary dark:text-dark-secondary">
                  <span class="material-symbols-outlined text-title-lg" aria-hidden="true">image_search</span>
                  <h3 class="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">${escapeHtml(t(lang, 'aiImageDescTitle'))}</h3>
                </div>
                <p class="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">${escapeHtml(block.caption || t(lang, 'webpageImageFallback'))}</p>
              </header>
              <p class="font-body text-body-md text-light-on-surface dark:text-dark-on-surface text-pretty">
                ${escapeHtml(block.aiDescription)}
              </p>
              <footer class="flex items-center gap-gutter-sm pt-gutter-xs">
                <button
                  type="button"
                  data-action="speak-text"
                  data-speak="${escapeHtml(block.aiDescription)}"
                  class="inline-flex items-center gap-gutter-xs min-h-10 px-gutter-md py-gutter-xs rounded-full bg-light-secondary dark:bg-dark-secondary text-light-on-secondary dark:text-dark-on-secondary font-label text-label-md hover:opacity-95"
                >
                  <span class="material-symbols-outlined text-title-md" aria-hidden="true">volume_up</span>
                  <span>${escapeHtml(t(lang, 'readDescription'))}</span>
                </button>
              </footer>
            </article>
          </section>
        `;
      }

      const speakIdx = speakableIds.indexOf(block.id);
      const isActive = block.id === activeSpeakableBlockId;
      const inlineLinksHtml =
        block.links && block.links.length > 0
          ? `<div class="flex flex-wrap gap-gutter-xs pt-gutter-xs">
              ${block.links
                .slice(0, 4)
                .map(
                  (lnk) => `
                  <button
                    type="button"
                    data-action="navigate-link"
                    data-url="${escapeHtml(lnk.href)}"
                    class="inline-flex items-center gap-1 px-gutter-sm py-1 rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-secondary dark:text-dark-secondary border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
                  >
                    <span class="material-symbols-outlined text-body-sm" aria-hidden="true">link</span>
                    <span class="truncate max-w-[260px]">${escapeHtml(lnk.text)}</span>
                  </button>`
                )
                .join('')}
            </div>`
          : '';

      if (isActive) {
        return `
          <div
            id="${escapeHtml(block.id)}"
            data-speak-index="${speakIdx}"
            aria-current="step"
            class="p-gutter-md rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low border-2 border-light-primary dark:border-dark-primary flex flex-col gap-gutter-xs"
          >
            <div class="flex items-center justify-between gap-gutter-xs">
              <div class="flex items-center gap-gutter-xs">
                <span class="material-symbols-outlined text-light-primary dark:text-dark-primary text-body-lg" aria-hidden="true">volume_up</span>
                <span class="font-label text-label-sm text-light-primary dark:text-dark-primary">${escapeHtml(
                  state.speechStatus === 'speaking' ? t(lang, 'readingAloudNow') : t(lang, 'selectedParagraph')
                )}</span>
              </div>
              <span class="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                ${speakIdx + 1} / ${speakableIds.length}
              </span>
            </div>
            <p class="font-body text-body-lg text-light-on-surface dark:text-dark-on-surface text-pretty max-w-prose">
              ${escapeHtml(block.text)}
            </p>
            ${inlineLinksHtml}
          </div>
        `;
      }

      return `
        <div
          id="${escapeHtml(block.id)}"
          data-action="select-paragraph"
          data-speak-index="${speakIdx}"
          role="button"
          tabindex="0"
          aria-label="${escapeHtml(t(lang, 'readParagraphAria', { index: speakIdx + 1 }))}"
          class="p-gutter-md rounded-md hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low border border-transparent hover:border-light-outline-variant dark:hover:border-dark-outline-variant cursor-pointer transition-colors duration-state-change"
        >
          <p class="font-body text-body-lg text-light-on-surface dark:text-dark-on-surface text-pretty max-w-prose ${
            block.type === 'quote' ? 'border-l-4 border-light-secondary dark:border-dark-secondary pl-gutter-md italic' : ''
          }">
            ${block.type === 'list' ? '• ' : ''}${escapeHtml(block.text)}
          </p>
          ${inlineLinksHtml}
        </div>
      `;
    })
    .join('');

  const quickSites = getQuickSites(lang);
  const quickDestinationsHtml = page.isHomePage
    ? `
      <section aria-label="Quick accessible destinations" class="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
        <button
          type="button"
          data-action="open-local-file"
          class="sm:col-span-2 text-left rounded-lg bg-light-secondary-container dark:bg-dark-secondary-container border-2 border-light-secondary dark:border-dark-secondary p-gutter-md flex items-center justify-between gap-gutter-md hover:opacity-95"
        >
          <div class="flex flex-col gap-gutter-xs">
            <span class="font-label text-label-sm text-light-on-secondary-container dark:text-dark-on-secondary-container">${escapeHtml(t(lang, 'openFileBannerTag'))}</span>
            <h3 class="font-title text-title-lg text-light-on-secondary-container dark:text-dark-on-secondary-container">${escapeHtml(t(lang, 'openFileBannerTitle'))}</h3>
            <p class="font-body text-body-sm text-light-on-secondary-container dark:text-dark-on-secondary-container">${escapeHtml(t(lang, 'openFileBannerDesc'))}</p>
          </div>
          <span class="material-symbols-outlined text-display-lg text-light-on-secondary-container dark:text-dark-on-secondary-container shrink-0" aria-hidden="true">menu_book</span>
        </button>
        ${quickSites
          .map(
            (site) => `
          <button
            type="button"
            data-action="navigate-link"
            data-url="${escapeHtml(site.url)}"
            class="text-left rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col gap-gutter-xs hover:border-light-primary dark:hover:border-dark-primary transition-colors duration-state-change"
          >
            <div class="flex items-center justify-between gap-gutter-sm">
              <span class="font-label text-label-sm px-gutter-sm py-0.5 rounded-full bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container">${escapeHtml(site.category)}</span>
              <span class="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">${escapeHtml(site.displayUrl)}</span>
            </div>
            <h3 class="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">${escapeHtml(site.title)}</h3>
            <p class="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">${escapeHtml(site.description)}</p>
          </button>`
          )
          .join('')}
      </section>
    `
    : '';

  const buttons = page.buttons || [];
  const icons = page.icons || [];
  const forms = page.forms || [];
  const links = page.links || [];
  const images = page.images || [];
  const overview = page.siteOverview || {
    summaryLine: page.byline || page.title,
    inventoryLine: t(lang, 'countsLine', {
      headings: page.headings?.length || 0,
      buttons: buttons.length,
      links: links.length,
      media: images.length + icons.length,
    }),
  };

  const siteOverviewCardHtml = !page.isHomePage
    ? `
      <section aria-label="${escapeHtml(t(lang, 'websiteOverview'))}" class="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col gap-gutter-sm">
        <div class="flex flex-wrap items-center justify-between gap-gutter-sm">
          <div class="flex items-center gap-gutter-xs text-light-secondary dark:text-dark-secondary">
            <span class="material-symbols-outlined text-title-lg" aria-hidden="true">summarize</span>
            <h2 class="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">${escapeHtml(t(lang, 'websiteOverview'))}</h2>
          </div>
          <div class="flex flex-wrap gap-gutter-xs">
            <button type="button" data-action="speak-directory" data-kind="overview" class="inline-flex items-center gap-1 min-h-9 px-gutter-md rounded-full bg-light-secondary dark:bg-dark-secondary text-light-on-secondary dark:text-dark-on-secondary font-label text-label-sm hover:opacity-95">
              <span class="material-symbols-outlined text-body-md" aria-hidden="true">volume_up</span>
              <span>${escapeHtml(t(lang, 'hearOverview'))}</span>
            </button>
            <button type="button" data-action="speak-directory" data-kind="everything" class="inline-flex items-center gap-1 min-h-9 px-gutter-md rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm hover:opacity-95">
              <span class="material-symbols-outlined text-body-md" aria-hidden="true">record_voice_over</span>
              <span>${escapeHtml(t(lang, 'readEverything'))}</span>
            </button>
          </div>
        </div>
        <p class="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">${escapeHtml(overview.summaryLine)}</p>
        <p class="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">${escapeHtml(overview.inventoryLine)}</p>
        <div class="flex flex-wrap gap-gutter-xs pt-gutter-xs" role="group" aria-label="Read website elements aloud">
          <button type="button" data-action="speak-directory" data-kind="buttons" class="min-h-9 px-gutter-md rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm hover:border-light-primary">
            ${escapeHtml(t(lang, 'readButtonsCount', { count: buttons.length }))}
          </button>
          <button type="button" data-action="speak-directory" data-kind="links" class="min-h-9 px-gutter-md rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm hover:border-light-primary">
            ${escapeHtml(t(lang, 'readLinksCount', { count: links.length }))}
          </button>
          <button type="button" data-action="speak-directory" data-kind="images" class="min-h-9 px-gutter-md rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm hover:border-light-primary">
            ${escapeHtml(t(lang, 'readMediaCount', { count: images.length + icons.length }))}
          </button>
          ${
            forms.length > 0
              ? `<button type="button" data-action="speak-directory" data-kind="forms" class="min-h-9 px-gutter-md rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm hover:border-light-primary">
                  ${escapeHtml(t(lang, 'readFormsCount', { count: forms.length }))}
                </button>`
              : ''
          }
          <button type="button" data-action="start-study-quiz" class="min-h-9 px-gutter-md rounded-full bg-light-tertiary dark:bg-dark-tertiary text-light-on-tertiary dark:text-dark-on-tertiary font-label text-label-sm hover:opacity-95">
            ${escapeHtml(t(lang, 'quizMeContent'))}
          </button>
        </div>
      </section>
    `
    : '';

  const siteSearchForms = forms.filter((f) => f.isSearch);
  const siteSearchHtml =
    !page.isHomePage && siteSearchForms.length > 0
      ? `
      <form id="site-search-form" data-action-url="${escapeHtml(siteSearchForms[0].action)}" data-param="${escapeHtml(siteSearchForms[0].inputs[0]?.name || 'q')}" class="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-wrap items-center gap-gutter-sm">
        <span class="material-symbols-outlined text-light-secondary dark:text-dark-secondary text-title-lg" aria-hidden="true">search</span>
        <input id="site-search-input" type="search" aria-label="${escapeHtml(t(lang, 'searchInsideSitePlaceholder', { site: page.siteName }))}" placeholder="${escapeHtml(t(lang, 'searchInsideSitePlaceholder', { site: page.siteName }))}" class="flex-1 min-w-[180px] min-h-10 px-gutter-md rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline dark:border-dark-outline font-body text-body-md">
        <button type="submit" class="min-h-10 px-gutter-md rounded-full bg-light-secondary dark:bg-dark-secondary text-light-on-secondary dark:text-dark-on-secondary font-label text-label-md">${escapeHtml(t(lang, 'searchSiteBtn'))}</button>
      </form>
    `
      : '';

  const pageInteractiveFooter = !page.isHomePage
    ? `
      <section aria-label="Organized website directory" class="flex flex-col gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
        ${
          buttons.length > 0
            ? `<details class="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md">
                <summary class="font-title text-title-md text-light-on-surface dark:text-dark-on-surface cursor-pointer">
                  ${escapeHtml(t(lang, 'buttonsDirectorySummary', { count: buttons.length }))}
                </summary>
                <div class="mt-gutter-md grid grid-cols-1 sm:grid-cols-2 gap-gutter-xs">
                  ${buttons
                    .slice(0, 30)
                    .map(
                      (btn, idx) => `
                    <button
                      type="button"
                      data-action="activate-page-button"
                      data-btn-id="${escapeHtml(btn.id)}"
                      data-btn-label="${escapeHtml(btn.label)}"
                      data-url="${escapeHtml(btn.href || '')}"
                      class="text-left px-gutter-md py-gutter-sm rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant hover:border-light-primary flex items-center justify-between gap-gutter-xs"
                    >
                      <span class="font-label text-label-md text-light-on-surface dark:text-dark-on-surface truncate">${idx + 1}. ${escapeHtml(btn.label)}</span>
                      <span class="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0">${escapeHtml(btn.region)}</span>
                    </button>`
                    )
                    .join('')}
                </div>
              </details>`
            : ''
        }

        ${
          links.length > 0
            ? `<details class="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md">
                <summary class="font-title text-title-md text-light-on-surface dark:text-dark-on-surface cursor-pointer">
                  ${escapeHtml(t(lang, 'linksDirectorySummary', { count: links.length }))}
                </summary>
                <div class="mt-gutter-md grid grid-cols-1 sm:grid-cols-2 gap-gutter-xs">
                  ${links
                    .slice(0, 40)
                    .map(
                      (lnk, idx) => `
                    <button
                      type="button"
                      data-action="navigate-link"
                      data-url="${escapeHtml(lnk.href)}"
                      class="text-left px-gutter-md py-gutter-sm rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant hover:border-light-primary flex items-center justify-between gap-gutter-xs"
                    >
                      <span class="font-body text-body-sm text-light-secondary dark:text-dark-secondary truncate">${idx + 1}. ${escapeHtml(lnk.text)}</span>
                      <span class="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0">${escapeHtml(lnk.region || 'Page')}</span>
                    </button>`
                    )
                    .join('')}
                </div>
              </details>`
            : ''
        }

        ${
          images.length > 0 || icons.length > 0
            ? `<details class="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md">
                <summary class="font-title text-title-md text-light-on-surface dark:text-dark-on-surface cursor-pointer">
                  ${escapeHtml(t(lang, 'imagesIconsSummary', { images: images.length, icons: icons.length }))}
                </summary>
                <div class="mt-gutter-md flex flex-col gap-gutter-xs">
                  ${images
                    .map(
                      (img, idx) => `
                    <div class="flex items-center justify-between gap-gutter-sm p-gutter-sm rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant">
                      <span class="font-body text-body-sm"><strong>${escapeHtml(t(lang, 'imageNum', { index: idx + 1 }))}</strong> ${escapeHtml(img.aiDescription)}</span>
                      <button type="button" data-action="speak-text" data-speak="${escapeHtml(img.aiDescription)}" class="shrink-0 px-gutter-sm py-1 rounded-full bg-light-secondary text-light-on-secondary font-label text-label-sm">${escapeHtml(t(lang, 'listen'))}</button>
                    </div>`
                    )
                    .join('')}
                  ${icons
                    .map(
                      (ic, idx) => `
                    <div class="flex items-center justify-between gap-gutter-sm p-gutter-sm rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant">
                      <span class="font-body text-body-sm"><strong>${escapeHtml(t(lang, 'iconNum', { index: idx + 1 }))}</strong> ${escapeHtml(ic.label)} (${escapeHtml(ic.region)})</span>
                      <button type="button" data-action="speak-text" data-speak="${escapeHtml(ic.label)}" class="shrink-0 px-gutter-sm py-1 rounded-full bg-light-surface-container font-label text-label-sm">${escapeHtml(t(lang, 'listen'))}</button>
                    </div>`
                    )
                    .join('')}
                </div>
              </details>`
            : ''
        }
      </section>
    `
    : '';

  const examPanelHtml = renderExamSection(tab, lang);
  const mediaSocialHtml = renderMediaAndSocialSection(state, tab, lang);
  const searchResultsHtml = renderSearchResultsSection(page, lang);

  reader.innerHTML = `
    <header class="flex flex-col gap-gutter-sm pb-gutter-md border-b border-light-outline-variant dark:border-dark-outline-variant">
      <div class="flex flex-wrap items-center justify-between gap-gutter-sm">
        <span class="font-mono text-mono-sm uppercase text-light-secondary dark:text-dark-secondary">${escapeHtml(page.siteName || t(lang, 'viewReader'))}</span>
        <span class="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
          ${escapeHtml(
            t(lang, 'countsLine', {
              headings: page.headings?.length || 0,
              buttons: buttons.length,
              links: links.length,
              media: images.length + icons.length,
            })
          )}
        </span>
      </div>
      <h1 class="font-display text-display-lg-mobile sm:text-display-lg text-light-on-surface dark:text-dark-on-surface text-balance">
        ${escapeHtml(page.title)}
      </h1>
      ${
        page.byline
          ? `<p class="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">${escapeHtml(page.byline)}</p>`
          : ''
      }
    </header>

    ${mediaSocialHtml}
    ${examPanelHtml}
    ${siteOverviewCardHtml}
    ${siteSearchHtml}
    ${quickDestinationsHtml}
    ${searchResultsHtml}
    <div class="flex flex-col gap-gutter-md ${page.isSearchPage && page.searchResults?.length ? 'sr-only' : ''}">
      ${blocksHtml}
    </div>
    ${pageInteractiveFooter}
  `;
}

function renderSearchResultsSection(page, lang) {
  if (!page?.isSearchPage) return '';
  const results = page.searchResults || [];
  const suggestions = page.relatedSuggestions || [];

  const suggestionsHtml =
    suggestions.length > 0
      ? `<div class="flex flex-wrap items-center gap-gutter-xs pb-gutter-sm" role="group" aria-label="${escapeHtml(t(lang, 'relatedSearchesTitle'))}">
          <span class="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mr-1">${escapeHtml(t(lang, 'relatedSearchesTitle'))}:</span>
          ${suggestions
            .slice(0, 6)
            .map(
              (s) => `
            <button
              type="button"
              data-action="search-query"
              data-query="${escapeHtml(s)}"
              class="px-gutter-md py-1 rounded-full bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm hover:border-light-primary"
            >
              ${escapeHtml(s)}
            </button>`
            )
            .join('')}
        </div>`
      : '';

  if (results.length === 0) {
    return `
      <section aria-label="${escapeHtml(t(lang, 'noSearchResultsTitle'))}" class="flex flex-col gap-gutter-sm">
        ${suggestionsHtml}
      </section>
    `;
  }

  return `
    <section aria-label="${escapeHtml(page.title)}" class="flex flex-col gap-gutter-md">
      <div class="flex flex-wrap items-center gap-gutter-xs">
        <button type="button" data-action="read-search-results" class="inline-flex items-center gap-1 min-h-10 px-gutter-md rounded-full bg-light-secondary dark:bg-dark-secondary text-light-on-secondary dark:text-dark-on-secondary font-label text-label-sm hover:opacity-95">
          <span class="material-symbols-outlined text-body-md" aria-hidden="true">record_voice_over</span>
          <span>${escapeHtml(t(lang, 'readAllResultsBtn'))}</span>
        </button>
        <button type="button" data-action="explain-search-results" class="inline-flex items-center gap-1 min-h-10 px-gutter-md rounded-full bg-light-tertiary dark:bg-dark-tertiary text-light-on-tertiary dark:text-dark-on-tertiary font-label text-label-sm hover:opacity-95">
          <span class="material-symbols-outlined text-body-md" aria-hidden="true">auto_awesome</span>
          <span>${escapeHtml(t(lang, 'explainAllResultsBtn'))}</span>
        </button>
      </div>
      ${suggestionsHtml}
      <ol class="flex flex-col gap-gutter-md" aria-label="${escapeHtml(page.title)}">
        ${results
          .map((res, idx) => {
            const num = res.index || idx + 1;
            const spokenDesc = `${num}. ${res.title}. ${res.displayHost || res.url}. ${res.snippet || ''}`;
            return `
            <li class="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col gap-gutter-xs hover:border-light-primary dark:hover:border-dark-primary transition-colors">
              <div class="flex items-center justify-between gap-gutter-sm">
                <span class="font-mono text-mono-sm text-light-tertiary dark:text-dark-tertiary truncate">${num}. ${escapeHtml(res.url)}</span>
                <span class="font-label text-label-sm px-gutter-sm py-0.5 rounded-full bg-light-surface-container dark:bg-dark-surface-container shrink-0">${escapeHtml(res.source || 'Web')}</span>
              </div>
              <h3 class="font-headline text-headline-md text-light-primary dark:text-dark-primary">
                <button
                  type="button"
                  data-action="navigate-link"
                  data-url="${escapeHtml(res.url)}"
                  class="text-left hover:underline focus:underline"
                >
                  ${escapeHtml(res.title)}
                </button>
              </h3>
              ${
                res.snippet
                  ? `<p class="font-body text-body-md text-light-on-surface dark:text-dark-on-surface text-pretty">${escapeHtml(res.snippet)}</p>`
                  : ''
              }
              <div class="flex flex-wrap gap-gutter-xs pt-gutter-xs">
                <button
                  type="button"
                  data-action="navigate-link"
                  data-url="${escapeHtml(res.url)}"
                  class="inline-flex items-center gap-1 min-h-9 px-gutter-md rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm hover:opacity-95"
                >
                  <span class="material-symbols-outlined text-body-md" aria-hidden="true">open_in_browser</span>
                  <span>${escapeHtml(t(lang, 'openInNaviBtn'))}</span>
                </button>
                <button
                  type="button"
                  data-action="speak-text"
                  data-speak="${escapeHtml(spokenDesc)}"
                  class="inline-flex items-center gap-1 min-h-9 px-gutter-md rounded-full bg-light-secondary dark:bg-dark-secondary text-light-on-secondary dark:text-dark-on-secondary font-label text-label-sm hover:opacity-95"
                >
                  <span class="material-symbols-outlined text-body-md" aria-hidden="true">volume_up</span>
                  <span>${escapeHtml(t(lang, 'readResultBtn'))}</span>
                </button>
                <button
                  type="button"
                  data-action="explain-search-result"
                  data-result-index="${idx}"
                  class="inline-flex items-center gap-1 min-h-9 px-gutter-md rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm hover:border-light-primary"
                >
                  <span class="material-symbols-outlined text-body-md text-light-secondary dark:text-dark-secondary" aria-hidden="true">auto_awesome</span>
                  <span>${escapeHtml(t(lang, 'explainWithGeminiBtn'))}</span>
                </button>
              </div>
            </li>`;
          })
          .join('')}
      </ol>
    </section>
  `;
}

export function renderOmniboxSuggestions(state) {
  const box = document.getElementById('omnibox-suggestions');
  const input = document.getElementById('url-input');
  if (!box || !input) return;

  const items = state.omnibox?.items || [];
  const isOpen = Boolean(state.omnibox?.open && items.length > 0);
  input.setAttribute('aria-expanded', String(isOpen));

  if (!isOpen) {
    box.classList.add('hidden');
    box.innerHTML = '';
    input.removeAttribute('aria-activedescendant');
    return;
  }

  const activeIdx = state.omnibox.activeIndex ?? -1;
  if (activeIdx >= 0 && items[activeIdx]) {
    input.setAttribute('aria-activedescendant', `omnibox-opt-${activeIdx}`);
  } else {
    input.removeAttribute('aria-activedescendant');
  }

  box.classList.remove('hidden');
  box.innerHTML = items
    .map((item, idx) => {
      const selected = idx === activeIdx;
      const icon =
        item.kind === 'url'
          ? 'public'
          : item.kind === 'bookmark'
          ? 'bookmark'
          : item.kind === 'history'
          ? 'history'
          : 'search';
      return `
        <button
          id="omnibox-opt-${idx}"
          type="button"
          role="option"
          aria-selected="${selected}"
          data-action="pick-omnibox-item"
          data-index="${idx}"
          class="w-full text-left px-gutter-md py-gutter-sm flex items-center justify-between gap-gutter-sm border-b last:border-b-0 border-light-outline-variant dark:border-dark-outline-variant ${
            selected
              ? 'bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container'
              : 'hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low'
          }"
        >
          <span class="flex items-center gap-gutter-sm min-w-0 flex-1">
            <span class="material-symbols-outlined text-title-md text-light-secondary dark:text-dark-secondary shrink-0" aria-hidden="true">${icon}</span>
            <span class="flex flex-col min-w-0">
              <span class="font-body text-body-md truncate">${escapeHtml(item.label)}</span>
              ${item.sublabel ? `<span class="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">${escapeHtml(item.sublabel)}</span>` : ''}
            </span>
          </span>
          <span class="font-label text-label-sm px-gutter-sm py-0.5 rounded-full bg-light-surface-container dark:bg-dark-surface-container shrink-0">${escapeHtml(item.badge || '')}</span>
        </button>
      `;
    })
    .join('');
}

export function renderVoiceSuggestions(state) {
  const box = document.getElementById('voice-suggestions');
  if (!box) return;
  const items = state.voiceSuggestions?.items || [];
  if (items.length === 0) {
    box.classList.add('hidden');
    box.innerHTML = '';
    return;
  }
  const lang = normalizeAppLanguage(state.settings.language);
  box.classList.remove('hidden');
  box.innerHTML = `
    <p class="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">${escapeHtml(t(lang, 'voiceSuggestionsLabel'))}</p>
    <div class="flex flex-wrap gap-gutter-xs">
      ${items
        .map(
          (item) => `
        <button
          type="button"
          data-action="run-voice-sample"
          data-command="${escapeHtml(item)}"
          class="px-gutter-md py-1 rounded-full bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container font-label text-label-sm"
        >
          ${escapeHtml(item)}
        </button>`
        )
        .join('')}
    </div>
  `;
}

function renderMediaAndSocialSection(state, tab, lang) {
  const page = tab.page || {};
  const isSocial = Boolean(page.socialPlatform || page.media || state.mediaState?.hasMedia || state.sleepTimer?.active);
  if (!isSocial) return '';

  const ms = state.mediaState || {};
  const platformLabel = (page.socialPlatform || 'Media').toUpperCase();
  const isElectron = typeof window !== 'undefined' && Boolean(window.naviNative?.isDesktop);
  const embedHtml =
    page.media?.embedUrl && !isElectron
      ? `<div class="aspect-video w-full rounded-md overflow-hidden border border-light-outline-variant dark:border-dark-outline-variant bg-black">
          <iframe src="${escapeHtml(page.media.embedUrl)}" title="${escapeHtml(page.title)}" class="w-full h-full border-0" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>
        </div>`
      : '';

  const timerStatus = state.sleepTimer?.active
    ? t(lang, 'sleepTimerLeft', { clock: formatClock(state.sleepTimer.remainingSeconds) })
    : t(lang, 'sleepTimerOff');

  return `
    <section aria-label="Accessible video, speed, and sleep timer controls" class="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border-2 border-light-secondary dark:border-dark-secondary p-gutter-md flex flex-col gap-gutter-sm">
      <div class="flex flex-wrap items-center justify-between gap-gutter-sm">
        <div class="flex items-center gap-gutter-xs text-light-secondary dark:text-dark-secondary">
          <span class="material-symbols-outlined text-title-lg" aria-hidden="true">smart_display</span>
          <h2 class="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">${escapeHtml(t(lang, 'mediaControlsTitle', { platform: platformLabel }))}</h2>
        </div>
        <span class="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          ${ms.hasMedia ? `${formatClock(ms.currentTime)} / ${formatClock(ms.duration)} • ${ms.playbackRate}x` : escapeHtml(timerStatus)}
        </span>
      </div>

      ${embedHtml}

      <div class="flex flex-wrap gap-gutter-xs" role="group" aria-label="Video playback and seek controls">
        <button type="button" data-action="media-ctrl" data-cmd="toggle" class="min-h-10 px-gutter-md rounded-full bg-light-secondary dark:bg-dark-secondary text-light-on-secondary dark:text-dark-on-secondary font-label text-label-sm">
          ${escapeHtml(ms.paused ? t(lang, 'playVideo') : t(lang, 'pauseVideo'))}
        </button>
        <button type="button" data-action="media-seek" data-seconds="-15" class="min-h-10 px-gutter-md rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline dark:border-dark-outline font-label text-label-sm">
          ${escapeHtml(t(lang, 'rewind15'))}
        </button>
        <button type="button" data-action="media-seek" data-seconds="15" class="min-h-10 px-gutter-md rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline dark:border-dark-outline font-label text-label-sm">
          ${escapeHtml(t(lang, 'forward15'))}
        </button>
        <button type="button" data-action="media-ctrl" data-cmd="captions" class="min-h-10 px-gutter-md rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline dark:border-dark-outline font-label text-label-sm">
          ${escapeHtml(t(lang, 'captions'))}
        </button>
        <button type="button" data-action="media-ctrl" data-cmd="like" class="min-h-10 px-gutter-md rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline dark:border-dark-outline font-label text-label-sm">
          ${escapeHtml(t(lang, 'like'))}
        </button>
        <button type="button" data-action="media-ctrl" data-cmd="next" class="min-h-10 px-gutter-md rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline dark:border-dark-outline font-label text-label-sm">
          ${escapeHtml(t(lang, 'nextVideoPost'))}
        </button>
        <button type="button" data-action="extract-from-live" class="min-h-10 px-gutter-md rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline dark:border-dark-outline font-label text-label-sm">
          ${escapeHtml(t(lang, 'syncFeed'))}
        </button>
      </div>

      <div class="flex flex-wrap items-center gap-gutter-xs" role="group" aria-label="Video speed and sleep timer">
        <span class="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mr-1">${escapeHtml(t(lang, 'videoSpeedLabel'))}</span>
        ${[0.5, 0.75, 1.0, 1.25, 1.5, 2.0]
          .map(
            (r) => `
          <button type="button" data-action="media-speed" data-rate="${r}" class="min-h-9 px-gutter-sm rounded-full font-label text-label-sm ${
            Number(ms.playbackRate) === r
              ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
              : 'bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant'
          }">${r}x</button>`
          )
          .join('')}
        <span class="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant ml-2 mr-1">${escapeHtml(t(lang, 'sleepTimerLabel'))}</span>
        ${[5, 15, 30]
          .map(
            (mins) => `
          <button type="button" data-action="sleep-timer-set" data-seconds="${mins * 60}" class="min-h-9 px-gutter-sm rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm">${mins}m</button>`
          )
          .join('')}
        ${
          state.sleepTimer?.active
            ? `<button type="button" data-action="sleep-timer-cancel" class="min-h-9 px-gutter-sm rounded-full bg-light-error text-light-on-error font-label text-label-sm">${escapeHtml(
                t(lang, 'cancelTimerClock', { clock: formatClock(state.sleepTimer.remainingSeconds) })
              )}</button>`
            : ''
        }
      </div>
    </section>
  `;
}

function renderExamSection(tab, lang) {
  const exam = tab.page?.exam;
  if (!exam || !exam.questions?.length) return '';

  const session = tab.examSession || { active: false, currentIndex: 0, pendingAnswer: null, pendingSubmit: false };
  const total = exam.questions.length;
  const idx = Math.max(0, Math.min(session.currentIndex || 0, total - 1));
  const q = exam.questions[idx];
  const answeredCount = exam.questions.filter((item) => item.confirmed).length;

  if (exam.submitted && exam.submissionReceipt) {
    const r = exam.submissionReceipt;
    return `
      <section aria-label="Exam submission confirmation" class="rounded-lg bg-light-tertiary-container dark:bg-dark-tertiary-container text-light-on-tertiary-container dark:text-dark-on-tertiary-container border-2 border-light-tertiary dark:border-dark-tertiary p-gutter-lg flex flex-col gap-gutter-md">
        <div class="flex items-center gap-gutter-sm">
          <span class="material-symbols-outlined text-headline-md" aria-hidden="true">task_alt</span>
          <h2 class="font-headline text-headline-md">${escapeHtml(t(lang, 'examSubmittedTitle'))}</h2>
        </div>
        <p class="font-body text-body-lg">${escapeHtml(r.spokenReceipt)}</p>
        <div class="flex flex-wrap gap-gutter-sm">
          <button type="button" data-action="speak-text" data-speak="${escapeHtml(r.spokenReceipt)}" class="min-h-11 px-gutter-md rounded-full bg-light-surface-container-lowest text-light-on-surface font-label text-label-md">
            ${escapeHtml(t(lang, 'hearReceiptAgain'))}
          </button>
          <button type="button" data-action="exam-restart" class="min-h-11 px-gutter-md rounded-full border border-current font-label text-label-md">
            ${escapeHtml(t(lang, 'retakeExam'))}
          </button>
        </div>
      </section>
    `;
  }

  const optionsHtml =
    q.options && q.options.length > 0
      ? `<div class="grid grid-cols-1 gap-gutter-xs" role="radiogroup" aria-label="Answer choices for question ${q.index}">
          ${q.options
            .map((opt) => {
              const isConfirmed = q.confirmed && q.selectedAnswer === opt.key;
              const isPending = session.pendingAnswer?.answer === opt.key;
              return `
                <button
                  type="button"
                  data-action="exam-propose"
                  data-answer="${escapeHtml(opt.key)}"
                  data-label="${escapeHtml(`${opt.key}: ${opt.label}`)}"
                  aria-pressed="${isConfirmed || isPending}"
                  class="text-left min-h-12 px-gutter-md py-gutter-sm rounded-md border-2 flex items-center justify-between gap-gutter-sm transition-colors ${
                    isConfirmed
                      ? 'bg-light-tertiary-container/20 border-light-tertiary dark:border-dark-tertiary'
                      : isPending
                      ? 'bg-light-primary-container/15 border-light-primary dark:border-dark-primary'
                      : 'bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border-light-outline-variant dark:border-dark-outline-variant hover:border-light-primary'
                  }"
                >
                  <span class="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
                    <strong class="font-mono">${escapeHtml(opt.key)}.</strong> ${escapeHtml(opt.label)}
                  </span>
                  ${
                    isConfirmed
                      ? `<span class="font-label text-label-sm text-light-tertiary dark:text-dark-tertiary">${escapeHtml(t(lang, 'confirmedTag'))}</span>`
                      : isPending
                      ? `<span class="font-label text-label-sm text-light-primary dark:text-dark-primary">${escapeHtml(t(lang, 'pendingTag'))}</span>`
                      : ''
                  }
                </button>
              `;
            })
            .join('')}
        </div>`
      : `<form id="exam-text-answer-form" class="flex flex-wrap gap-gutter-sm">
          <input id="exam-text-input" type="text" value="${escapeHtml(session.pendingAnswer?.answer || q.selectedAnswer || '')}" aria-label="Answer for question ${q.index}" placeholder="${escapeHtml(t(lang, 'examInputPlaceholder'))}" class="flex-1 min-w-[200px] min-h-11 px-gutter-md rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline dark:border-dark-outline font-body text-body-md">
          <button type="submit" class="min-h-11 px-gutter-md rounded-full bg-light-secondary dark:bg-dark-secondary text-light-on-secondary dark:text-dark-on-secondary font-label text-label-md">${escapeHtml(t(lang, 'setAnswerBtn'))}</button>
        </form>`;

  const pendingBannerHtml = session.pendingAnswer
    ? `
      <div role="alert" class="rounded-md bg-light-primary/10 dark:bg-dark-primary/15 border-2 border-light-primary dark:border-dark-primary p-gutter-md flex flex-wrap items-center justify-between gap-gutter-sm">
        <p class="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
          ${escapeHtml(t(lang, 'pendingAnswerBanner', { label: session.pendingAnswer.label }))}
        </p>
        <div class="flex gap-gutter-xs">
          <button type="button" data-action="exam-confirm" class="min-h-10 px-gutter-md rounded-full bg-light-tertiary dark:bg-dark-tertiary text-light-on-tertiary dark:text-dark-on-tertiary font-label text-label-sm">
            ${escapeHtml(t(lang, 'confirmAndNext'))}
          </button>
          <button type="button" data-action="exam-cancel-answer" class="min-h-10 px-gutter-md rounded-full border border-light-outline dark:border-dark-outline font-label text-label-sm">
            ${escapeHtml(t(lang, 'changeAnswer'))}
          </button>
        </div>
      </div>
    `
    : '';

  const submitConfirmBannerHtml = session.pendingSubmit
    ? `
      <div role="alert" class="rounded-md bg-light-secondary-container dark:bg-dark-secondary-container border-2 border-light-secondary dark:border-dark-secondary p-gutter-md flex flex-wrap items-center justify-between gap-gutter-sm">
        <p class="font-label text-label-md text-light-on-secondary-container dark:text-dark-on-secondary-container">
          ${escapeHtml(t(lang, 'pendingSubmitBanner', { answered: answeredCount, total }))}
        </p>
        <div class="flex gap-gutter-xs">
          <button type="button" data-action="exam-confirm-submit" class="min-h-10 px-gutter-md rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm">
            ${escapeHtml(t(lang, 'confirmSubmit'))}
          </button>
          <button type="button" data-action="exam-cancel-submit" class="min-h-10 px-gutter-md rounded-full bg-light-surface-container-lowest text-light-on-surface border border-light-outline font-label text-label-sm">
            ${escapeHtml(t(lang, 'cancel'))}
          </button>
        </div>
      </div>
    `
    : '';

  return `
    <section aria-label="Voice-guided exam workspace" class="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border-2 border-light-primary dark:border-dark-primary p-gutter-lg flex flex-col gap-gutter-md">
      <header class="flex flex-wrap items-center justify-between gap-gutter-sm pb-gutter-sm border-b border-light-outline-variant dark:border-dark-outline-variant">
        <div class="flex items-center gap-gutter-sm">
          <span class="material-symbols-outlined text-light-primary dark:text-dark-primary text-title-lg" aria-hidden="true">assignment</span>
          <div>
            <h2 class="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">${escapeHtml(t(lang, 'examWorkspaceTitle'))}</h2>
            <p class="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              ${escapeHtml(t(lang, 'examProgressMeta', { current: q.index, total, answered: answeredCount }))}
            </p>
          </div>
        </div>
        <div class="flex flex-wrap gap-gutter-xs">
          <button type="button" data-action="exam-repeat" class="min-h-10 px-gutter-md rounded-full bg-light-secondary dark:bg-dark-secondary text-light-on-secondary dark:text-dark-on-secondary font-label text-label-sm">
            ${escapeHtml(t(lang, 'readQuestion'))}
          </button>
          <button type="button" data-action="exam-review" class="min-h-10 px-gutter-md rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline dark:border-dark-outline font-label text-label-sm">
            ${escapeHtml(t(lang, 'reviewAnswers'))}
          </button>
        </div>
      </header>

      <div class="flex flex-col gap-gutter-sm">
        <h3 class="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
          ${q.index}. ${escapeHtml(q.prompt)}
        </h3>
        ${optionsHtml}
      </div>

      ${pendingBannerHtml}
      ${submitConfirmBannerHtml}

      <footer class="flex flex-wrap items-center justify-between gap-gutter-sm pt-gutter-xs border-t border-light-outline-variant dark:border-dark-outline-variant">
        <div class="flex gap-gutter-xs">
          <button type="button" data-action="exam-prev" ${idx === 0 ? 'disabled' : ''} class="min-h-10 px-gutter-md rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline dark:border-dark-outline font-label text-label-sm disabled:opacity-40">
            ${escapeHtml(t(lang, 'prevQuestion'))}
          </button>
          <button type="button" data-action="exam-next" ${idx >= total - 1 ? 'disabled' : ''} class="min-h-10 px-gutter-md rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline dark:border-dark-outline font-label text-label-sm disabled:opacity-40">
            ${escapeHtml(t(lang, 'nextQuestion'))}
          </button>
        </div>
        <button type="button" data-action="exam-request-submit" class="min-h-11 px-gutter-lg rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md">
          ${escapeHtml(t(lang, 'submitExam'))}
        </button>
      </footer>
    </section>
  `;
}

export function renderAiDrawer(state) {
  const panel = document.getElementById('ai-assistant-panel');
  if (!panel) return;

  const lang = normalizeAppLanguage(state.settings.language);
  const tab = getActiveTab(state);
  const isMobile = typeof window !== 'undefined' && window.innerWidth < 1024;

  if (!state.aiDrawerOpen) {
    panel.className = 'hidden';
    return;
  }

  if (isMobile) {
    panel.className =
      'fixed inset-x-0 bottom-[68px] top-16 z-40 overflow-y-auto rounded-t-xl bg-light-surface-container-low dark:bg-dark-surface-container-low border-t-2 border-light-secondary dark:border-dark-secondary p-gutter-md flex flex-col gap-gutter-md shadow-xl';
  } else {
    panel.className =
      'lg:col-span-4 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md lg:sticky lg:top-[132px] lg:max-h-[calc(100vh-150px)] lg:overflow-y-auto';
  }

  const bulletsHtml = (tab.summaryBullets || [])
    .map((b) => `<li>${escapeHtml(b)}</li>`)
    .join('');

  const qaHtml = (tab.qaMessages || [])
    .map((msg) => {
      if (msg.role === 'user') {
        return `
          <div class="self-end max-w-[90%] rounded-lg bg-light-surface-container-highest dark:bg-dark-surface-container-highest px-gutter-md py-gutter-sm">
            <p class="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">${escapeHtml(msg.text)}</p>
          </div>
        `;
      }
      return `
        <div class="rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col gap-gutter-xs">
          <div class="flex items-center justify-between gap-gutter-xs">
            <span class="font-label text-label-sm text-light-secondary dark:text-dark-secondary">Navi AI</span>
            <span class="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">${escapeHtml(msg.citation || '')}</span>
          </div>
          <p class="font-body text-body-md text-light-on-surface dark:text-dark-on-surface text-pretty whitespace-pre-line">${escapeHtml(msg.text)}</p>
          <div class="pt-1">
            <button type="button" data-action="speak-text" data-speak="${escapeHtml(msg.text)}" class="inline-flex items-center gap-1 px-gutter-sm py-1 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-secondary dark:text-dark-secondary font-label text-label-sm hover:bg-light-surface-container">
              <span class="material-symbols-outlined text-body-md" aria-hidden="true">volume_up</span>
              <span>${escapeHtml(t(lang, 'readReply'))}</span>
            </button>
          </div>
        </div>
      `;
    })
    .join('');

  const privacyLabel =
    state.settings.aiProvider === 'local'
      ? t(lang, 'aiPrivacyLocal')
      : t(lang, 'aiPrivacyExternal', { provider: state.settings.aiProvider });

  panel.innerHTML = `
    <header class="flex items-center justify-between gap-gutter-sm pb-gutter-sm border-b border-light-outline-variant dark:border-dark-outline-variant">
      <div class="flex items-center gap-gutter-sm">
        <span class="inline-flex items-center justify-center w-9 h-9 rounded-full bg-light-secondary dark:bg-dark-secondary text-light-on-secondary dark:text-dark-on-secondary">
          <span class="material-symbols-outlined text-title-lg" aria-hidden="true">auto_awesome</span>
        </span>
        <div>
          <h2 class="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">${escapeHtml(t(lang, 'aiAssistantTitle'))}</h2>
          <p class="font-label text-label-sm text-light-tertiary dark:text-dark-tertiary">${escapeHtml(privacyLabel)}</p>
        </div>
      </div>
      <div class="flex items-center gap-gutter-xs">
        <kbd class="hidden lg:inline-block px-gutter-sm py-gutter-xs rounded-sm bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant font-mono text-mono-sm">A</kbd>
        <button type="button" data-action="toggle-ai-drawer" aria-label="Close AI Assistant" class="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant">
          <span class="material-symbols-outlined text-title-md" aria-hidden="true">close</span>
        </button>
      </div>
    </header>

    <article class="rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col gap-gutter-sm">
      <header class="flex items-center justify-between gap-gutter-sm">
        <h3 class="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">${escapeHtml(t(lang, 'pageSummaryTitle'))}</h3>
        <button type="button" data-action="speak-summary" aria-label="${escapeHtml(t(lang, 'pageSummaryTitle'))}" class="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-secondary dark:text-dark-secondary font-label text-label-sm hover:bg-light-surface-container">
          <span class="material-symbols-outlined text-body-md" aria-hidden="true">volume_up</span>
          <span>${escapeHtml(t(lang, 'listen'))}</span>
        </button>
      </header>
      <ul class="flex flex-col gap-gutter-xs font-body text-body-md text-light-on-surface dark:text-dark-on-surface list-disc pl-gutter-md">
        ${bulletsHtml}
      </ul>
    </article>

    <div class="flex flex-wrap items-center gap-gutter-xs" role="group" aria-label="Quick AI actions">
      <button type="button" data-action="ai-quick" data-mode="explain" class="inline-flex items-center gap-gutter-xs min-h-9 px-gutter-md py-gutter-xs rounded-full bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container border border-light-secondary dark:border-dark-secondary font-label text-label-md hover:opacity-90">
        <span class="material-symbols-outlined text-title-md" aria-hidden="true">auto_awesome</span>
        <span>${escapeHtml(t(lang, 'explainSimply'))}</span>
      </button>
      <button type="button" data-action="ai-quick" data-mode="headings" class="inline-flex items-center gap-gutter-xs min-h-9 px-gutter-md py-gutter-xs rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface font-label text-label-md hover:bg-light-surface-container">
        <span>${escapeHtml(t(lang, 'listHeadings'))}</span>
      </button>
      <button type="button" data-action="ai-quick" data-mode="terms" class="inline-flex items-center gap-gutter-xs min-h-9 px-gutter-md py-gutter-xs rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface font-label text-label-md hover:bg-light-surface-container">
        <span>${escapeHtml(t(lang, 'keyTerms'))}</span>
      </button>
      <button type="button" data-action="ai-quick" data-mode="images" class="inline-flex items-center gap-gutter-xs min-h-9 px-gutter-md py-gutter-xs rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface font-label text-label-md hover:bg-light-surface-container">
        <span>${escapeHtml(t(lang, 'describeImages'))}</span>
      </button>
    </div>

    <div id="qa-thread" class="flex flex-col gap-gutter-sm" aria-label="Questions and answers about this page">
      ${qaHtml}
    </div>

    <form id="ai-ask-form" role="search" class="mt-auto pt-gutter-sm">
      <div class="flex items-center min-h-11 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline dark:border-dark-outline px-gutter-md gap-gutter-sm focus-within:border-light-secondary dark:focus-within:border-dark-secondary focus-within:ring-2 focus-within:ring-light-secondary dark:focus-within:ring-dark-secondary">
        <input id="ai-question-input" type="search" aria-label="${escapeHtml(t(lang, 'askAria'))}" placeholder="${escapeHtml(t(lang, 'askPlaceholder'))}" class="flex-1 min-w-0 bg-transparent border-0 p-0 font-body text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant focus:outline-none">
        <button type="submit" aria-label="${escapeHtml(t(lang, 'sendAria'))}" class="inline-flex items-center justify-center w-9 h-9 rounded-full bg-light-secondary dark:bg-dark-secondary text-light-on-secondary dark:text-dark-on-secondary hover:opacity-90">
          <span class="material-symbols-outlined text-title-md" aria-hidden="true">send</span>
        </button>
      </div>
    </form>
  `;
}

export function renderMobileDock(state) {
  const dock = document.getElementById('mobile-bottom-dock');
  if (!dock) return;

  const lang = normalizeAppLanguage(state.settings.language);
  const isSpeaking = state.speechStatus === 'speaking';
  const item = (action, icon, label, active = false, extra = '') => `
    <button
      type="button"
      data-action="${action}"
      ${extra}
      class="flex flex-col items-center justify-center min-h-12 px-2 py-1 rounded-md font-label text-label-sm ${
        active
          ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
          : 'text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container'
      }"
    >
      <span class="material-symbols-outlined text-title-lg" aria-hidden="true">${icon}</span>
      <span class="truncate max-w-full">${escapeHtml(label)}</span>
    </button>
  `;

  dock.innerHTML = `
    <div class="grid grid-cols-5 gap-1 items-center">
      ${item('toggle-mic', state.isListening ? 'hearing' : 'mic', state.isListening ? t(lang, 'dockListening') : t(lang, 'dockSpeak'), state.isListening)}
      ${item('toggle-speech', isSpeaking ? 'pause' : 'play_arrow', isSpeaking ? t(lang, 'dockPause') : t(lang, 'dockRead'), isSpeaking)}
      ${item('next-heading', 'format_h2', t(lang, 'dockHeading'))}
      ${item('toggle-ai-drawer', 'auto_awesome', t(lang, 'dockAi'), state.aiDrawerOpen)}
      ${item('open-modal', 'tab', t(lang, 'dockTabs', { count: state.tabs.length }), state.activeModal === 'tabs', 'data-modal="tabs"')}
    </div>
  `;
}

export function renderModal(state, voices = []) {
  const layer = document.getElementById('navi-modal-layer');
  if (!layer) return;

  if (!state.activeModal) {
    layer.classList.add('hidden');
    layer.classList.remove('flex');
    layer.innerHTML = '';
    return;
  }

  const lang = normalizeAppLanguage(state.settings.language);
  layer.classList.remove('hidden');
  layer.classList.add('flex');

  let bodyHtml = '';
  let title = '';

  if (state.activeModal === 'voice') {
    title = t(lang, 'modalVoiceTitle');
    const samples = t(lang, 'voiceSamples');
    bodyHtml = `
      <p class="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
        ${escapeHtml(t(lang, 'modalVoiceHint'))}
      </p>
      <form id="voice-command-form" class="flex gap-gutter-sm">
        <input id="voice-command-input" type="text" autocomplete="off" autofocus placeholder="${escapeHtml(t(lang, 'modalVoicePlaceholder'))}" class="flex-1 min-h-11 px-gutter-md rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline dark:border-dark-outline font-body text-body-md">
        <button type="submit" class="min-h-11 px-gutter-lg rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md">${escapeHtml(t(lang, 'modalVoiceRun'))}</button>
      </form>
      <div id="voice-suggestions" class="hidden flex-col gap-gutter-xs" role="listbox" aria-label="${escapeHtml(t(lang, 'voiceSuggestionsLabel'))}"></div>
      <div class="flex flex-wrap gap-gutter-xs">
        ${(Array.isArray(samples) ? samples : [])
          .map(
            (cmd) => `
          <button type="button" data-action="run-voice-sample" data-command="${escapeHtml(cmd)}" class="px-gutter-md py-gutter-xs rounded-full bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm">
            "${escapeHtml(cmd)}"
          </button>`
          )
          .join('')}
      </div>
    `;
  } else if (state.activeModal === 'settings') {
    title = t(lang, 'modalSettingsTitle');
    const s = state.settings;
    const accents = getAvailableAccents(voices);
    const resolved = resolveBestVoice(voices, {
      voiceURI: s.voiceURI,
      accent: s.voiceAccent,
      gender: s.voiceGender,
    });
    const matchDesc = describeResolvedVoice(resolved, s.voiceGender, s.voiceAccent);

    bodyHtml = `
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md max-h-[70vh] overflow-y-auto pr-1">
        <label class="flex flex-col gap-1 sm:col-span-2">
          <span class="font-label text-label-md">${escapeHtml(t(lang, 'appLanguageLabel'))}</span>
          <select id="set-language" class="min-h-11 px-gutter-md rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline dark:border-dark-outline">
            ${SUPPORTED_LANGUAGES.map(
              (l) => `<option value="${l.code}" ${lang === l.code ? 'selected' : ''}>${escapeHtml(l.nativeLabel)} (${escapeHtml(l.label)} — ${l.bcp47})</option>`
            ).join('')}
          </select>
        </label>

        <label class="flex flex-col gap-1">
          <span class="font-label text-label-md">${escapeHtml(t(lang, 'colorTheme'))}</span>
          <select id="set-theme" class="min-h-11 px-gutter-md rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline dark:border-dark-outline">
            <option value="light" ${s.theme === 'light' ? 'selected' : ''}>${escapeHtml(t(lang, 'themeLightOpt'))}</option>
            <option value="dark" ${s.theme === 'dark' ? 'selected' : ''}>${escapeHtml(t(lang, 'themeDarkOpt'))}</option>
          </select>
        </label>

        <label class="flex flex-col gap-1">
          <span class="font-label text-label-md">${escapeHtml(t(lang, 'textZoom'))}</span>
          <select id="set-zoom" class="min-h-11 px-gutter-md rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline dark:border-dark-outline">
            ${[100, 125, 150, 175, 200]
              .map((z) => `<option value="${z}" ${s.zoom === z ? 'selected' : ''}>${z}%</option>`)
              .join('')}
          </select>
        </label>

        <div class="sm:col-span-2 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col gap-gutter-sm">
          <div class="flex flex-wrap items-center justify-between gap-gutter-sm">
            <h3 class="font-title text-title-md">${escapeHtml(t(lang, 'voiceProfileHeading'))}</h3>
            <button
              type="button"
              data-action="test-voice-settings"
              class="inline-flex items-center gap-1 min-h-9 px-gutter-md rounded-full bg-light-secondary dark:bg-dark-secondary text-light-on-secondary dark:text-dark-on-secondary font-label text-label-sm hover:opacity-95"
            >
              <span class="material-symbols-outlined text-body-md" aria-hidden="true">volume_up</span>
              <span>${escapeHtml(t(lang, 'testVoiceBtn'))}</span>
            </button>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
            <label class="flex flex-col gap-1">
              <span class="font-label text-label-sm">${escapeHtml(t(lang, 'accentLanguageLabel'))}</span>
              <select id="set-voice-accent" class="min-h-11 px-gutter-md rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline dark:border-dark-outline">
                ${accents
                  .map(
                    (a) =>
                      `<option value="${escapeHtml(a.value)}" ${s.voiceAccent === a.value ? 'selected' : ''}>${escapeHtml(a.label)}${
                        a.installedCount ? ` [${a.installedCount}]` : ''
                      }</option>`
                  )
                  .join('')}
              </select>
            </label>

            <label class="flex flex-col gap-1">
              <span class="font-label text-label-sm">${escapeHtml(t(lang, 'voiceGenderLabel'))}</span>
              <select id="set-voice-gender" class="min-h-11 px-gutter-md rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline dark:border-dark-outline">
                <option value="any" ${s.voiceGender === 'any' ? 'selected' : ''}>${escapeHtml(t(lang, 'genderAny'))}</option>
                <option value="female" ${s.voiceGender === 'female' ? 'selected' : ''}>${escapeHtml(t(lang, 'genderFemale'))}</option>
                <option value="male" ${s.voiceGender === 'male' ? 'selected' : ''}>${escapeHtml(t(lang, 'genderMale'))}</option>
              </select>
            </label>

            <label class="flex flex-col gap-1 sm:col-span-2">
              <span class="font-label text-label-sm">${escapeHtml(t(lang, 'speechSpeedLabel'))}</span>
              <select id="set-speech-rate" class="min-h-11 px-gutter-md rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline dark:border-dark-outline">
                ${SPEECH_SPEEDS.map(
                  (rate) =>
                    `<option value="${rate}" ${Number(s.speechRate) === rate ? 'selected' : ''}>${rate}x${
                      rate === 0.5 ? t(lang, 'speedSlowest') : rate === 1.0 ? t(lang, 'speedNormal') : rate === 2.0 ? t(lang, 'speedFastest') : ''
                    }</option>`
                ).join('')}
              </select>
            </label>
          </div>

          <label class="flex flex-col gap-1">
            <span class="font-label text-label-sm">${escapeHtml(t(lang, 'specificVoiceLabel'))}</span>
            <select id="set-voice" class="min-h-11 px-gutter-md rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline dark:border-dark-outline">
              ${buildVoiceOptionsMarkup(voices, {
                accent: s.voiceAccent,
                gender: s.voiceGender,
                selectedURI: s.voiceURI,
                lang,
              })}
            </select>
          </label>

          <p id="voice-match-preview" class="font-label text-label-sm text-light-secondary dark:text-dark-secondary">
            ${escapeHtml(matchDesc)}
          </p>
        </div>

        <label class="flex items-center gap-gutter-sm min-h-11 cursor-pointer">
          <input id="set-dyslexia" type="checkbox" ${s.dyslexiaSpacing ? 'checked' : ''} class="w-5 h-5 accent-light-primary">
          <span class="font-body text-body-md">${escapeHtml(t(lang, 'dyslexiaLabel'))}</span>
        </label>

        <label class="flex items-center gap-gutter-sm min-h-11 cursor-pointer">
          <input id="set-contrast-live" type="checkbox" ${s.highContrastLive ? 'checked' : ''} class="w-5 h-5 accent-light-primary">
          <span class="font-body text-body-md">${escapeHtml(t(lang, 'highContrastLiveLabel'))}</span>
        </label>

        <label class="flex items-center gap-gutter-sm min-h-11 cursor-pointer">
          <input id="set-autoread" type="checkbox" ${s.autoReadOnLoad ? 'checked' : ''} class="w-5 h-5 accent-light-primary">
          <span class="font-body text-body-md">${escapeHtml(t(lang, 'autoReadLabel'))}</span>
        </label>

        <label class="flex items-center gap-gutter-sm min-h-11 cursor-pointer">
          <input id="set-privacy" type="checkbox" ${s.privacyShield ? 'checked' : ''} class="w-5 h-5 accent-light-primary">
          <span class="font-body text-body-md">${escapeHtml(t(lang, 'privacyShieldLabel'))}</span>
        </label>
      </div>

      <div class="pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-sm">
        <h3 class="font-title text-title-md">${escapeHtml(t(lang, 'aiProviderHeading'))}</h3>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
          <label class="flex flex-col gap-1">
            <span class="font-label text-label-sm">${escapeHtml(t(lang, 'providerLabel'))}</span>
            <select id="set-ai-provider" class="min-h-11 px-gutter-md rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline dark:border-dark-outline">
              <option value="local" ${s.aiProvider === 'local' ? 'selected' : ''}>${escapeHtml(t(lang, 'providerLocal'))}</option>
              <option value="ollama" ${s.aiProvider === 'ollama' ? 'selected' : ''}>${escapeHtml(t(lang, 'providerOllama'))}</option>
              <option value="gemini" ${s.aiProvider === 'gemini' ? 'selected' : ''}>${escapeHtml(t(lang, 'providerGemini'))}</option>
              <option value="openai" ${s.aiProvider === 'openai' ? 'selected' : ''}>${escapeHtml(t(lang, 'providerOpenai'))}</option>
            </select>
          </label>
          <label class="flex flex-col gap-1">
            <span class="font-label text-label-sm">${escapeHtml(t(lang, 'modelLabel'))}</span>
            <input id="set-ai-model" type="text" value="${escapeHtml(s.aiModel)}" placeholder="e.g. gemini-3.5-flash-lite or llama3.2" class="min-h-11 px-gutter-md rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline dark:border-dark-outline">
          </label>
          <label class="flex flex-col gap-1">
            <span class="font-label text-label-sm">${escapeHtml(t(lang, 'apiKeyLabel'))}</span>
            <input id="set-ai-key" type="password" value="${escapeHtml(s.aiApiKey)}" placeholder="${escapeHtml(t(lang, 'apiKeyPlaceholder'))}" class="min-h-11 px-gutter-md rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline dark:border-dark-outline">
          </label>
          <label class="flex flex-col gap-1">
            <span class="font-label text-label-sm">${escapeHtml(t(lang, 'endpointLabel'))}</span>
            <input id="set-ai-endpoint" type="text" value="${escapeHtml(s.aiEndpoint)}" placeholder="http://127.0.0.1:11434" class="min-h-11 px-gutter-md rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline dark:border-dark-outline">
          </label>
        </div>
      </div>

      <div class="flex justify-end gap-gutter-sm pt-gutter-sm">
        <button type="button" data-action="close-modal" class="min-h-11 px-gutter-lg rounded-full border border-light-outline dark:border-dark-outline font-label text-label-md">${escapeHtml(t(lang, 'cancel'))}</button>
        <button type="button" data-action="save-settings" class="min-h-11 px-gutter-lg rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md">${escapeHtml(t(lang, 'savePreferences'))}</button>
      </div>
    `;
  } else if (state.activeModal === 'bookmarks') {
    title = t(lang, 'bookmarksTitle', { count: state.bookmarks.length });
    bodyHtml = state.bookmarks.length
      ? `<div class="flex flex-col gap-gutter-xs max-h-[55vh] overflow-y-auto">
          ${state.bookmarks
            .map(
              (b) => `
            <div class="flex items-center justify-between gap-gutter-sm p-gutter-sm rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant">
              <button type="button" data-action="navigate-link" data-url="${escapeHtml(b.url)}" class="flex-1 text-left min-w-0">
                <div class="font-title text-title-md truncate">${escapeHtml(b.title)}</div>
                <div class="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">${escapeHtml(b.url)}</div>
              </button>
              <button type="button" data-action="remove-bookmark" data-url="${escapeHtml(b.url)}" aria-label="Delete bookmark ${escapeHtml(b.title)}" class="w-10 h-10 rounded-full hover:bg-light-error-container text-light-error flex items-center justify-center">
                <span class="material-symbols-outlined text-title-md" aria-hidden="true">delete</span>
              </button>
            </div>`
            )
            .join('')}
        </div>`
      : `<p class="font-body text-body-md">${escapeHtml(t(lang, 'noBookmarks'))}</p>`;
  } else if (state.activeModal === 'history') {
    title = t(lang, 'historyTitle', { count: state.historyEntries.length });
    bodyHtml = state.historyEntries.length
      ? `<div class="flex flex-col gap-gutter-xs max-h-[55vh] overflow-y-auto">
          ${state.historyEntries
            .slice(0, 30)
            .map(
              (h) => `
            <button type="button" data-action="navigate-link" data-url="${escapeHtml(h.url)}" class="text-left p-gutter-sm rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant hover:border-light-primary">
              <div class="font-title text-title-md truncate">${escapeHtml(h.title)}</div>
              <div class="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">${escapeHtml(h.url)}</div>
            </button>`
            )
            .join('')}
        </div>`
      : `<p class="font-body text-body-md">${escapeHtml(t(lang, 'noHistory'))}</p>`;
  } else if (state.activeModal === 'tabs') {
    title = t(lang, 'tabsTitle', { count: state.tabs.length });
    bodyHtml = `
      <div class="flex flex-col gap-gutter-xs max-h-[55vh] overflow-y-auto">
        ${state.tabs
          .map(
            (tItem) => `
          <div class="flex items-center justify-between gap-gutter-sm p-gutter-sm rounded-md ${
            tItem.id === state.activeTabId
              ? 'bg-light-surface-container dark:bg-dark-surface-container border-2 border-light-primary dark:border-dark-primary'
              : 'bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant'
          }">
            <button type="button" data-action="switch-tab" data-tab-id="${escapeHtml(tItem.id)}" class="flex-1 text-left min-w-0">
              <div class="font-title text-title-md truncate">${escapeHtml(tItem.title)}</div>
              <div class="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">${escapeHtml(tItem.url)}</div>
            </button>
            ${
              state.tabs.length > 1
                ? `<button type="button" data-action="close-tab" data-tab-id="${escapeHtml(tItem.id)}" aria-label="Close ${escapeHtml(tItem.title)}" class="w-10 h-10 rounded-full flex items-center justify-center">
                    <span class="material-symbols-outlined text-title-md" aria-hidden="true">close</span>
                  </button>`
                : ''
            }
          </div>`
          )
          .join('')}
      </div>
      <div class="flex gap-gutter-sm pt-gutter-sm">
        <button type="button" data-action="new-tab" class="flex-1 min-h-11 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md">
          ${escapeHtml(t(lang, 'openNewTabBtn'))}
        </button>
      </div>
    `;
  } else if (state.activeModal === 'guide') {
    title = t(lang, 'guideTitle');
    const guideSections = getNavigationGuideSections(lang);
    bodyHtml = `
      <div class="flex flex-wrap items-center justify-between gap-gutter-sm">
        <p class="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
          ${escapeHtml(t(lang, 'guideIntro'))}
        </p>
        <div class="flex gap-gutter-xs">
          <button type="button" data-action="speak-guide" class="inline-flex items-center gap-1 min-h-10 px-gutter-md rounded-full bg-light-secondary dark:bg-dark-secondary text-light-on-secondary dark:text-dark-on-secondary font-label text-label-sm">
            <span class="material-symbols-outlined text-body-md" aria-hidden="true">volume_up</span>
            <span>${escapeHtml(t(lang, 'hearGuide'))}</span>
          </button>
          <button type="button" data-action="navigate-link" data-url="navi://guide" class="inline-flex items-center gap-1 min-h-10 px-gutter-md rounded-full border border-light-outline dark:border-dark-outline font-label text-label-sm">
            ${escapeHtml(t(lang, 'openFullPage'))}
          </button>
        </div>
      </div>
      <div class="flex flex-col gap-gutter-md max-h-[60vh] overflow-y-auto pr-1">
        ${guideSections
          .map(
            (sec) => `
          <section class="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col gap-gutter-xs">
            <h3 class="font-title text-title-md text-light-primary dark:text-dark-primary">${escapeHtml(sec.title)}</h3>
            <ul class="flex flex-col gap-gutter-xs">
              ${sec.items
                .map(
                  (item) => `
                <li class="flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-gutter-sm font-body text-body-sm">
                  <kbd class="shrink-0 px-gutter-sm py-0.5 rounded-sm bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface">${escapeHtml(item.key)}</kbd>
                  <span class="text-light-on-surface dark:text-dark-on-surface">${escapeHtml(item.desc)}</span>
                </li>`
                )
                .join('')}
            </ul>
          </section>`
          )
          .join('')}
      </div>
    `;
  }

  layer.innerHTML = `
    <div class="w-full max-w-2xl rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md shadow-2xl">
      <header class="flex items-center justify-between gap-gutter-sm pb-gutter-sm border-b border-light-outline-variant dark:border-dark-outline-variant">
        <h2 class="font-headline text-headline-md">${escapeHtml(title)}</h2>
        <button type="button" data-action="close-modal" aria-label="Close dialog" class="inline-flex items-center justify-center w-10 h-10 rounded-full hover:bg-light-surface-container dark:hover:bg-dark-surface-container">
          <span class="material-symbols-outlined text-title-lg" aria-hidden="true">close</span>
        </button>
      </header>
      ${bodyHtml}
    </div>
  `;
}
