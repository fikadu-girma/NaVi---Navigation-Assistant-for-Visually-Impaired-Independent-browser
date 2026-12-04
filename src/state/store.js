import { buildHomePage, buildWelcomePage } from '../../shared/default-pages.js';
import { summarizePage } from '../../shared/ai-engine.js';

let tabSeq = 1;

export function createTab(initialUrl = 'navi://home', customPage = null) {
  const id = `tab-${tabSeq++}`;
  const page =
    customPage ||
    (initialUrl === 'navi://welcome' ? buildWelcomePage() : buildHomePage());

  const isWelcome = page.url === 'navi://welcome';
  return {
    id,
    url: page.url,
    title: page.title,
    history: [page.url],
    historyIndex: 0,
    loading: false,
    error: null,
    page,
    activeParagraphIndex: isWelcome ? 1 : 0,
    summaryBullets: summarizePage(page),
    examSession: {
      active: Boolean(page.exam),
      currentIndex: 0,
      pendingAnswer: null, // { answer, label }
      pendingSubmit: false,
    },
    qaMessages: isWelcome
      ? [
          { role: 'user', text: 'How do deep-sea fish use light to hunt?' },
          {
            role: 'ai',
            text: 'Anglerfish dangle a glowing lure in front of their mouth to draw curious prey close enough to catch in the dark.',
            citation: 'From 2. Ecological roles',
          },
        ]
      : [],
  };
}

export const DEFAULT_SETTINGS = {
  theme: 'light',
  zoom: 100,
  dyslexiaSpacing: false,
  highContrastLive: true,
  speechRate: 1.1,
  voiceURI: '',
  voiceAccent: 'auto',
  voiceGender: 'any',
  autoReadOnLoad: true,
  speakAiReplies: true,
  privacyShield: true,
  aiProvider: 'local',
  aiApiKey: '',
  aiEndpoint: '',
  aiModel: '',
};

export function createInitialStore() {
  const welcomeTab = createTab('navi://welcome');
  const homeTab = createTab('navi://home');

  return {
    tabs: [welcomeTab, homeTab],
    activeTabId: welcomeTab.id,
    viewMode: 'reader', // 'reader' | 'live' | 'split'
    aiDrawerOpen: typeof window !== 'undefined' ? window.innerWidth >= 1024 : true,
    activeModal: null, // null | 'settings' | 'voice' | 'bookmarks' | 'history' | 'tabs'
    speechStatus: 'idle', // 'idle' | 'speaking' | 'paused'
    isListening: false,
    statusText: 'Ready • Paragraph 2 of 3 selected • Press Space to read aloud',
    mediaState: { hasMedia: false, paused: true, muted: false, volume: 1, playbackRate: 1, currentTime: 0, duration: 0 },
    sleepTimer: { active: false, remainingSeconds: 0 },
    settings: { ...DEFAULT_SETTINGS },
    bookmarks: [
      { title: 'Deep-sea bioluminescence', url: 'navi://welcome', addedAt: new Date().toISOString() },
      { title: 'Wikipedia Main Page', url: 'https://en.wikipedia.org/wiki/Main_Page', addedAt: new Date().toISOString() },
      { title: 'NPR Text-Only News', url: 'https://text.npr.org', addedAt: new Date().toISOString() },
    ],
    historyEntries: [],
  };
}

export function getActiveTab(state) {
  return state.tabs.find((t) => t.id === state.activeTabId) || state.tabs[0];
}
