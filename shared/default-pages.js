/**
 * Built-in internal pages for Navi Browser (navi://home, navi://welcome, navi://bookmarks, navi://history).
 */

export const QUICK_SITES = [
  {
    title: 'Wikipedia (Accessible Encyclopedia)',
    url: 'https://en.wikipedia.org/wiki/Special:Random',
    displayUrl: 'en.wikipedia.org',
    description: 'Explore free encyclopedia articles formatted cleanly for voice and reader navigation.',
    category: 'Knowledge',
  },
  {
    title: 'Wikipedia: Deep-sea bioluminescence (Offline Demo)',
    url: 'navi://welcome',
    displayUrl: 'navi://welcome',
    description: 'Built-in showcase article with AI image description, headings, and instant speech playback.',
    category: 'Showcase',
  },
  {
    title: 'NPR Text-Only News',
    url: 'https://text.npr.org',
    displayUrl: 'text.npr.org',
    description: 'Fast, low-clutter global and national news stories ideal for screen readers.',
    category: 'News',
  },
  {
    title: 'CNN Lite',
    url: 'https://lite.cnn.com',
    displayUrl: 'lite.cnn.com',
    description: 'Lightweight headlines and full articles without heavy layout clutter.',
    category: 'News',
  },
  {
    title: 'W3C Web Accessibility Initiative',
    url: 'https://www.w3.org/WAI/',
    displayUrl: 'w3.org/WAI',
    description: 'Standards, guidelines, and tutorials for accessible web design.',
    category: 'Accessibility',
  },
  {
    title: 'Practice Voice Exam (Offline Mode)',
    url: 'navi://exam-practice',
    displayUrl: 'navi://exam-practice',
    description: 'Take an interactive voice-guided exam with ordered questions, spoken confirmation, and submission.',
    category: 'Exam',
  },
  {
    title: 'Project Gutenberg',
    url: 'https://www.gutenberg.org',
    displayUrl: 'gutenberg.org',
    description: 'Over 70,000 free public-domain books ready for Navi read-aloud mode.',
    category: 'Books',
  },
];

export function buildPracticeExamPage() {
  const exam = {
    title: 'Marine Science & Accessibility Practice Exam',
    url: 'navi://exam-practice',
    isOffline: true,
    submitted: false,
    submissionReceipt: null,
    questions: [
      {
        index: 1,
        id: 'q-1',
        prompt: 'Which wavelengths of bioluminescent light travel farthest through deep ocean water?',
        type: 'mcq',
        inputName: 'q-1',
        options: [
          { key: 'A', label: 'Red and infrared light', value: 'A' },
          { key: 'B', label: 'Blue and green light', value: 'B' },
          { key: 'C', label: 'Ultraviolet light only', value: 'C' },
          { key: 'D', label: 'Yellow microwave bands', value: 'D' },
        ],
        correctAnswer: 'B',
        selectedAnswer: null,
        confirmed: false,
      },
      {
        index: 2,
        id: 'q-2',
        prompt: 'Approximately what percentage of deep-sea animals produce their own light below the sunlit zone?',
        type: 'mcq',
        inputName: 'q-2',
        options: [
          { key: 'A', label: 'Less than 10 percent', value: 'A' },
          { key: 'B', label: 'Around 25 percent', value: 'B' },
          { key: 'C', label: 'More than 75 percent', value: 'C' },
          { key: 'D', label: 'Exactly 50 percent', value: 'D' },
        ],
        correctAnswer: 'C',
        selectedAnswer: null,
        confirmed: false,
      },
      {
        index: 3,
        id: 'q-3',
        prompt: 'How do hatchetfish avoid being spotted from below by predators?',
        type: 'mcq',
        inputName: 'q-3',
        options: [
          { key: 'A', label: 'Counter-illumination matching faint light from above', value: 'A' },
          { key: 'B', label: 'Burying inside ocean sand', value: 'B' },
          { key: 'C', label: 'Swimming near surface coral reefs', value: 'C' },
          { key: 'D', label: 'Producing loud sonar pulses', value: 'D' },
        ],
        correctAnswer: 'A',
        selectedAnswer: null,
        confirmed: false,
      },
      {
        index: 4,
        id: 'q-4',
        prompt: 'In one sentence, explain why a glowing lure helps an anglerfish survive in total darkness.',
        type: 'text',
        inputName: 'q-4',
        options: [],
        correctAnswer: null,
        selectedAnswer: null,
        confirmed: false,
      },
    ],
  };

  return {
    url: 'navi://exam-practice',
    title: exam.title,
    siteName: 'Navi Offline Exam Mode',
    byline: `${exam.questions.length} ordered questions • Speak answers, confirm aloud, and submit`,
    isSecure: true,
    headings: [{ id: 'heading-1', level: 2, text: 'Exam instructions', blockIndex: 0 }],
    landmarks: [{ role: 'main', label: 'Exam workspace' }],
    images: [],
    icons: [],
    buttons: [],
    forms: [],
    links: [{ index: 1, text: 'Return to Navi Start Page', href: 'navi://home', region: 'Navigation' }],
    blocks: [
      {
        id: 'block-1',
        headingId: 'heading-1',
        type: 'heading',
        level: 2,
        text: 'Exam instructions',
        sectionTitle: 'Exam instructions',
      },
      {
        id: 'block-2',
        type: 'paragraph',
        text: 'Navi Exam Mode reads each question in order. Speak your answer (for example, "answer B"), confirm it when Navi repeats your choice, and say "submit exam" after finishing all questions.',
        sectionTitle: 'Exam instructions',
        links: [],
      },
    ],
    exam,
    siteOverview: {
      summaryLine: `${exam.title}. ${exam.questions.length} questions ready in order.`,
      inventoryLine: `Voice-guided exam with answer confirmation and submission tracking.`,
      spokenBriefing: `Exam opened: ${exam.title}. ${exam.questions.length} questions in order. Starting Question 1.`,
    },
    get speakableBlocks() {
      return this.blocks.filter((b) => b.type === 'paragraph');
    },
  };
}

export function buildWelcomePage() {
  return {
    url: 'navi://welcome',
    title: 'Deep-sea bioluminescence',
    siteName: 'Wikipedia • Reader View',
    byline: 'From the free encyclopedia • Simplified for screen-reader and voice navigation',
    isSecure: true,
    headings: [
      { id: 'heading-1', level: 2, text: '1. Overview', blockIndex: 0 },
      { id: 'heading-2', level: 2, text: '2. Ecological roles', blockIndex: 4 },
    ],
    landmarks: [
      { role: 'banner', label: 'Top browser and voice command bar' },
      { role: 'main', label: 'Article reader' },
      { role: 'complementary', label: 'Navi AI Assistant' },
    ],
    images: [
      {
        id: 'img-1',
        src: 'https://upload.wikimedia.org/wikipedia/commons/thumb/3/3e/Atolla_wyvillei.jpg/640px-Atolla_wyvillei.jpg',
        fallbackEmoji: '🪼',
        alt: 'Translucent deep-sea jellyfish glowing with cyan-blue light along its bell margin in dark ocean water',
        caption: 'Figure 1 • Crown jellyfish (Atolla wyvillei)',
        aiDescription:
          'A translucent deep-sea jellyfish centered against pitch-black water, with a ring of bright cyan-blue light pulsing around its dome to distract predators.',
      },
    ],
    links: [
      { index: 1, text: 'Bioluminescence on live Wikipedia', href: 'https://en.wikipedia.org/wiki/Bioluminescence', region: 'Main content' },
      { index: 2, text: 'Deep-sea fish on live Wikipedia', href: 'https://en.wikipedia.org/wiki/Deep-sea_fish', region: 'Main content' },
      { index: 3, text: 'Return to Navi Start Page', href: 'navi://home', region: 'Navigation' },
    ],
    buttons: [
      { id: 'btn-1', index: 1, label: 'Read description (Figure 1)', region: 'Main content', iconHint: 'Audio', type: 'button', href: '' },
    ],
    icons: [
      { id: 'icon-1', label: 'Audio speaker icon', region: 'Main content', kind: 'ui-icon' },
      { id: 'icon-2', label: 'Image description icon', region: 'Main content', kind: 'ui-icon' },
    ],
    forms: [],
    siteOverview: {
      summaryLine: 'Deep-sea bioluminescence on Wikipedia • Reader View. Bioluminescence is the production and emission of light by living organisms.',
      inventoryLine: 'This page has 2 section headings, 1 button, 3 page links, 1 image, and 2 icons.',
      spokenBriefing: 'Opened Deep-sea bioluminescence. Found 2 sections, 1 button, 3 page links, 1 described image, and 2 icons.',
    },
    blocks: [
      {
        id: 'block-1',
        headingId: 'heading-1',
        type: 'heading',
        level: 2,
        text: '1. Overview',
        sectionTitle: '1. Overview',
      },
      {
        id: 'block-2',
        type: 'paragraph',
        text: 'Bioluminescence is the production and emission of light by living organisms. Below the sunlit epipelagic zone, where sunlight fades completely, more than 75 percent of deep-sea animals generate their own light through a chemical reaction between luciferin and luciferase.',
        sectionTitle: '1. Overview',
        links: [{ text: 'Bioluminescence on live Wikipedia', href: 'https://en.wikipedia.org/wiki/Bioluminescence' }],
      },
      {
        id: 'block-3',
        type: 'paragraph',
        text: 'Most deep-ocean organisms emit blue or green light, because those shorter wavelengths travel farthest through seawater. This living glow helps animals locate food, signal mates, and startle predators in total darkness.',
        sectionTitle: '1. Overview',
        links: [],
      },
      {
        id: 'block-4',
        type: 'image',
        idRef: 'img-1',
        src: 'https://upload.wikimedia.org/wikipedia/commons/thumb/3/3e/Atolla_wyvillei.jpg/640px-Atolla_wyvillei.jpg',
        alt: 'Translucent deep-sea jellyfish glowing with cyan-blue light along its bell margin in dark ocean water',
        caption: 'Figure 1 • Crown jellyfish (Atolla wyvillei)',
        aiDescription:
          'A translucent deep-sea jellyfish centered against pitch-black water, with a ring of bright cyan-blue light pulsing around its dome to distract predators.',
        sectionTitle: '1. Overview',
      },
      {
        id: 'block-5',
        headingId: 'heading-2',
        type: 'heading',
        level: 2,
        text: '2. Ecological roles',
        sectionTitle: '2. Ecological roles',
      },
      {
        id: 'block-6',
        type: 'paragraph',
        text: 'Anglerfish use a glowing lure suspended above their jaws to attract prey within striking range, while hatchetfish match the faint light from above through counter-illumination so predators below cannot spot their silhouette.',
        sectionTitle: '2. Ecological roles',
        links: [{ text: 'Deep-sea fish on live Wikipedia', href: 'https://en.wikipedia.org/wiki/Deep-sea_fish' }],
      },
    ],
    get speakableBlocks() {
      return this.blocks.filter((b) => b.type === 'paragraph' || b.type === 'quote' || b.type === 'list');
    },
  };
}

export function buildHomePage() {
  return {
    url: 'navi://home',
    title: 'Navi Start Page',
    siteName: 'Navi • Browse Beyond Sight',
    byline: 'Independent AI-powered accessible browser for desktop and mobile. Speak a command, enter any URL, or search the web.',
    isSecure: true,
    isHomePage: true,
    headings: [
      { id: 'heading-1', level: 2, text: 'Quick accessible destinations', blockIndex: 0 },
      { id: 'heading-2', level: 2, text: 'Voice & keyboard navigation guide', blockIndex: 2 },
    ],
    landmarks: [
      { role: 'search', label: 'Website address or search bar' },
      { role: 'main', label: 'Navi Start Page' },
      { role: 'complementary', label: 'Navi AI Assistant' },
    ],
    images: [],
    icons: [],
    buttons: [],
    forms: [],
    links: QUICK_SITES.map((s, idx) => ({ index: idx + 1, text: s.title, href: s.url, region: 'Navigation' })),
    siteOverview: {
      summaryLine: 'Navi Start Page. Independent AI-powered accessible browser for desktop and mobile.',
      inventoryLine: `This page has 2 section headings and ${QUICK_SITES.length} quick accessible destinations.`,
      spokenBriefing: `Opened Navi Start Page with ${QUICK_SITES.length} quick accessible destinations.`,
    },
    blocks: [
      {
        id: 'block-1',
        headingId: 'heading-1',
        type: 'heading',
        level: 2,
        text: 'Quick accessible destinations',
        sectionTitle: 'Quick accessible destinations',
      },
      {
        id: 'block-2',
        type: 'paragraph',
        text: 'Welcome to Navi, your Navigation Assistant for the Visually Impaired. Enter any website address or search term in the address bar above, or press M to speak a command such as "go to wikipedia.org" or "search solar eclipses".',
        sectionTitle: 'Quick accessible destinations',
        links: [],
      },
      {
        id: 'block-3',
        headingId: 'heading-2',
        type: 'heading',
        level: 2,
        text: 'Voice & keyboard navigation guide',
        sectionTitle: 'Voice & keyboard navigation guide',
      },
      {
        id: 'block-4',
        type: 'paragraph',
        text: 'Press Space to read the current page aloud or pause speech. Press H to jump directly to the next section heading, A to toggle the AI Assistant drawer, and Ctrl+L to jump to the address and search bar from anywhere.',
        sectionTitle: 'Voice & keyboard navigation guide',
        links: [],
      },
    ],
    get speakableBlocks() {
      return this.blocks.filter((b) => b.type === 'paragraph');
    },
  };
}

export function buildSearchResultsPage(query, results = []) {
  const blocks = [
    {
      id: 'block-1',
      headingId: 'heading-1',
      type: 'heading',
      level: 2,
      text: `Search results for "${query}"`,
      sectionTitle: 'Search results',
    },
  ];

  if (results.length === 0) {
    blocks.push({
      id: 'block-2',
      type: 'paragraph',
      text: `No instant web results were returned for "${query}". Check your internet connection or enter a full website address such as en.wikipedia.org.`,
      sectionTitle: 'Search results',
      links: [],
    });
  } else {
    results.forEach((res, idx) => {
      blocks.push({
        id: `block-res-${idx + 1}`,
        type: 'paragraph',
        text: `${idx + 1}. ${res.title} — ${res.snippet || res.url}`,
        sectionTitle: 'Search results',
        links: [{ text: `Open ${res.title}`, href: res.url }],
        searchResult: res,
      });
    });
  }

  return {
    url: `navi://search?q=${encodeURIComponent(query)}`,
    title: `Search: ${query}`,
    siteName: 'Navi Web Search',
    byline: `${results.length} accessible web results for "${query}"`,
    isSecure: true,
    isSearchPage: true,
    searchQuery: query,
    searchResults: results,
    headings: [{ id: 'heading-1', level: 2, text: `Search results for "${query}"`, blockIndex: 0 }],
    landmarks: [{ role: 'main', label: 'Web search results' }],
    images: [],
    icons: [],
    buttons: [],
    forms: [],
    links: results.map((r, idx) => ({ index: idx + 1, text: r.title, href: r.url, region: 'Main content' })),
    siteOverview: {
      summaryLine: `Search results for "${query}". ${results.length} accessible web results found.`,
      inventoryLine: `${results.length} clickable result links ready to open by voice or click.`,
      spokenBriefing: `Search results for ${query}. Found ${results.length} pages. Say open followed by a result title or number to open it.`,
    },
    blocks,
    get speakableBlocks() {
      return this.blocks.filter((b) => b.type === 'paragraph');
    },
  };
}
