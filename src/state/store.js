import { buildHomePage, buildWelcomePage } from '../../shared/default-pages.js';
import { summarizePage } from '../../shared/ai-engine.js';
import { normalizeAppLanguage, t } from '../../shared/i18n.js';

let tabSeq = 1;

export function createTab(initialUrl = 'navi://home', customPage = null, lang = 'en') {
  const code = normalizeAppLanguage(lang);
  const id = `tab-${tabSeq++}`;
  const page =
    customPage ||
    (initialUrl === 'navi://welcome' ? buildWelcomePage(code) : buildHomePage(code));

  const isWelcome = page.url === 'navi://welcome';
  const defaultQa = isWelcome
    ? code === 'am'
      ? [
          { role: 'user', text: 'ጥልቅ የባሕር ዓሦች ለማደን ብርሃንን እንዴት ይጠቀማሉ?' },
          {
            role: 'ai',
            text: 'አንግለርፊሽ የማወቅ ጉጉት ያላቸውን እንስሳት ለመሳብ እና በጨለማ ውስጥ ለመያዝ በአፋቸው ፊት የሚያበራ ማጥመጃ ያንጠለጥላሉ።',
            citation: 'ከ 2. ሥነ-ምህዳራዊ ሚናዎች',
          },
        ]
      : code === 'om'
      ? [
          { role: 'user', text: 'Qurxummiiwwan galaana gadi fagoo adamooaf ifa akkamitti fayyadamu?' },
          {
            role: 'ai',
            text: 'Anglerfish afaan isaa dura kiyyoo ifu fannisuudhaan bineensota xixiqqoo dukkana keessatti gara isaatti harkisee qaba.',
            citation: '2. Gaheewwan Ikooloojii irraa',
          },
        ]
      : [
          { role: 'user', text: 'How do deep-sea fish use light to hunt?' },
          {
            role: 'ai',
            text: 'Anglerfish dangle a glowing lure in front of their mouth to draw curious prey close enough to catch in the dark.',
            citation: 'From 2. Ecological roles',
          },
        ]
    : [];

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
    summaryBullets: summarizePage(page, code),
    examSession: {
      active: Boolean(page.exam),
      currentIndex: 0,
      pendingAnswer: null,
      pendingSubmit: false,
    },
    qaMessages: defaultQa,
  };
}

export const DEFAULT_SETTINGS = {
  language: 'en',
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

export function createInitialStore(lang = 'en') {
  const code = normalizeAppLanguage(lang);
  const welcomeTab = createTab('navi://welcome', null, code);
  const homeTab = createTab('navi://home', null, code);

  return {
    tabs: [welcomeTab, homeTab],
    activeTabId: welcomeTab.id,
    viewMode: 'reader', // 'reader' | 'live' | 'split'
    aiDrawerOpen: typeof window !== 'undefined' ? window.innerWidth >= 1024 : true,
    activeModal: null, // null | 'settings' | 'voice' | 'bookmarks' | 'history' | 'tabs' | 'guide'
    speechStatus: 'idle', // 'idle' | 'speaking' | 'paused'
    isListening: false,
    statusText: t(code, 'statusReadyDefault', {
      current: 2,
      total: welcomeTab.page?.speakableBlocks?.length || 3,
    }),
    mediaState: { hasMedia: false, paused: true, muted: false, volume: 1, playbackRate: 1, currentTime: 0, duration: 0 },
    sleepTimer: { active: false, remainingSeconds: 0 },
    settings: { ...DEFAULT_SETTINGS, language: code },
    bookmarks: [
      { title: welcomeTab.title, url: 'navi://welcome', addedAt: new Date().toISOString() },
      { title: 'Wikipedia Main Page', url: 'https://en.wikipedia.org/wiki/Main_Page', addedAt: new Date().toISOString() },
      { title: 'ውክፔዲያ (አማርኛ)', url: 'https://am.wikipedia.org/wiki/%E1%8B%8B%E1%8A%93%E1%8B%8D_%E1%8C%88%E1%8C%BD', addedAt: new Date().toISOString() },
      { title: 'Wikipedia (Afaan Oromoo)', url: 'https://om.wikipedia.org/wiki/Fuula_Duraa', addedAt: new Date().toISOString() },
    ],
    historyEntries: [],
  };
}

export function getActiveTab(state) {
  return state.tabs.find((t) => t.id === state.activeTabId) || state.tabs[0];
}
