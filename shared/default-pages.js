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
    title: 'YouTube (Voice Search & Speed/Timers)',
    url: 'https://www.youtube.com',
    displayUrl: 'youtube.com',
    description: 'Search videos by voice, control playback speed, seek timestamps, and set sleep timers.',
    category: 'Media',
  },
  {
    title: 'TikTok (Voice Video & Feed)',
    url: 'https://www.tiktok.com',
    displayUrl: 'tiktok.com',
    description: 'Browse short videos with voice playback speed, next-video control, and caption reading.',
    category: 'Social',
  },
  {
    title: 'Instagram (Feed & Image Descriptions)',
    url: 'https://www.instagram.com',
    displayUrl: 'instagram.com',
    description: 'Explore posts and reels with spoken captions, alt descriptions, and voice navigation.',
    category: 'Social',
  },
  {
    title: 'X / Twitter (Voice Post Reader)',
    url: 'https://x.com',
    displayUrl: 'x.com',
    description: 'Read timelines, threads, and embedded media descriptions hands-free.',
    category: 'Social',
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

export const NAVIGATION_GUIDE_SECTIONS = [
  {
    title: 'Arrow Keys & Keyboard Reading Navigation',
    items: [
      { key: 'Arrow Down / Arrow Up', desc: 'Move to the next or previous paragraph and read it aloud (in Exam Mode, step through answer choices).' },
      { key: 'Arrow Right / Arrow Left', desc: 'Jump to the next or previous heading, book page, or slide (in Exam Mode, move to the next or previous question).' },
      { key: 'Enter', desc: 'Read the focused item aloud, or confirm a pending exam answer.' },
      { key: 'Space', desc: 'Play, pause, or resume reading the current page aloud.' },
      { key: 'H / Shift + H', desc: 'Jump forward or backward by section heading.' },
      { key: 'Shift + Arrow Up / Arrow Down', desc: 'Increase or decrease speech speed smoothly from 0.5x up to 2.0x.' },
    ],
  },
  {
    title: 'Browser, Tabs & Accessibility Shortcuts',
    items: [
      { key: 'Ctrl + L', desc: 'Focus the address and web search bar from anywhere.' },
      { key: 'Ctrl + O', desc: 'Open a local PDF book, PowerPoint presentation (.pptx/.ppt), or offline exam file.' },
      { key: 'M', desc: 'Start or stop listening for a voice command.' },
      { key: 'G or F1', desc: 'Open this Voice & Keyboard Navigation Guide anytime.' },
      { key: 'A', desc: 'Show or hide the Navi AI Assistant panel.' },
      { key: 'D', desc: 'Toggle between Warm High-Contrast Light and Dark themes.' },
      { key: '+ / -', desc: 'Zoom text size between 100% and 200%.' },
      { key: 'Ctrl + T / Ctrl + W', desc: 'Open a new browser tab or close the current tab.' },
      { key: 'Alt + Arrow Left / Right', desc: 'Go back or forward in browsing history.' },
    ],
  },
  {
    title: 'Voice Commands for Websites & Files',
    items: [
      { key: '"Go to <website>" or "Search <topic>"', desc: 'Open any web address or search the internet.' },
      { key: '"Read overview" / "Read everything"', desc: 'Hear what the opened website is about, or hear all sections, buttons, links, and media.' },
      { key: '"Read buttons" / "Read links" / "Read images and icons"', desc: 'Hear organized lists of every button, link, image, and icon on the page.' },
      { key: '"Open <link name>" / "Click <button name>"', desc: 'Open any subpage or press any button on the opened website by voice.' },
      { key: '"Search this site for <topic>"', desc: 'Search directly inside the currently opened website.' },
      { key: '"Open file" / "Quiz me"', desc: 'Open a PDF book or PowerPoint file, or turn your study material into a practice voice quiz.' },
    ],
  },
  {
    title: 'Voice Commands for Speech Speed, Accent & Exams',
    items: [
      { key: '"Faster" / "Slower"', desc: 'Adjust speech speed between 0.5x and 2.0x.' },
      { key: '"Male voice" / "Female voice" / "British accent"', desc: 'Switch speaker gender or accent (American, British, Australian, Indian, Canadian, Irish).' },
      { key: '"Start exam" / "Practice exam"', desc: 'Begin Voice-Guided Exam Mode for online or offline exams.' },
      { key: '"Answer B" -> "Confirm answer"', desc: 'Speak an answer, hear Navi repeat it, and confirm by voice to record it.' },
      { key: '"Next question" / "Review answers" / "Submit exam" -> "Confirm submit"', desc: 'Navigate questions, review all recorded answers, and submit safely.' },
    ],
  },
  {
    title: 'YouTube, Video Speed, Timers & Social Media',
    items: [
      { key: '"Search YouTube for <topic>" / "Play video <topic>"', desc: 'Search real YouTube videos by voice and say "open video 1" to play.' },
      { key: '"Play video" / "Pause video" / "Next video" / "Like video"', desc: 'Control YouTube, TikTok, Instagram, and X playback hands-free.' },
      { key: '"Video speed 1.5" / "Faster video" / "Slower video"', desc: 'Customize video playback speed from 0.25x to 2.0x by voice.' },
      { key: '"Skip forward 30 seconds" / "Rewind 15 seconds" / "Jump to 2 minutes"', desc: 'Seek forward, backward, or to an exact video timestamp.' },
      { key: '"Set timer for 10 minutes" / "Cancel timer"', desc: 'Start or cancel a sleep timer that pauses video and speech automatically.' },
      { key: '"Open TikTok" / "Open Instagram" / "Open X" / "Next post"', desc: 'Open social platforms and read posts, captions, and image descriptions aloud.' },
    ],
  },
];

export function buildGuidePage() {
  const blocks = [];
  const headings = [];

  NAVIGATION_GUIDE_SECTIONS.forEach((sec, sIdx) => {
    const headingId = `heading-${sIdx + 1}`;
    headings.push({ id: headingId, level: 2, text: sec.title, blockIndex: blocks.length });
    blocks.push({
      id: `block-h-${sIdx + 1}`,
      headingId,
      type: 'heading',
      level: 2,
      text: sec.title,
      sectionTitle: sec.title,
    });
    sec.items.forEach((item, iIdx) => {
      blocks.push({
        id: `block-g-${sIdx + 1}-${iIdx + 1}`,
        type: 'paragraph',
        text: `${item.key}: ${item.desc}`,
        sectionTitle: sec.title,
        links: [],
      });
    });
  });

  return {
    url: 'navi://guide',
    title: 'Navi Voice & Keyboard Navigation Guide',
    siteName: 'Navi Accessibility Manual',
    byline: 'Complete arrow-key, keyboard shortcut, and voice command reference for blind and low-vision users.',
    isSecure: true,
    isGuidePage: true,
    headings,
    landmarks: [{ role: 'main', label: 'Navigation guide' }],
    images: [],
    icons: [],
    buttons: [],
    forms: [],
    links: [{ index: 1, text: 'Return to Navi Start Page', href: 'navi://home', region: 'Navigation' }],
    blocks,
    siteOverview: {
      summaryLine: 'Complete guide for keyboard arrow navigation, speech speed 0.5x to 2.0x, voice browsing, PDF/PowerPoint study, and online or offline exams.',
      inventoryLine: `${headings.length} guide sections ready for Arrow-key and Spacebar reading.`,
      spokenBriefing: `Opened Navi Voice and Keyboard Navigation Guide. Use Arrow Down and Arrow Up to move paragraph by paragraph, Arrow Right and Arrow Left to move by section, or press Space to read all instructions aloud.`,
    },
    get speakableBlocks() {
      return this.blocks.filter((b) => b.type === 'paragraph');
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
        text: 'Keyboard & Arrow Keys: Use Arrow Down and Arrow Up to move paragraph by paragraph and hear each block aloud. Use Arrow Right and Arrow Left to jump between headings, book pages, slides, or exam questions. Press Shift plus Arrow Up or Arrow Down to adjust speech speed from 0.5x to 2.0x. Press Space to play or pause, M to speak a voice command, G or F1 to open the full Voice & Keyboard Guide, Ctrl+O to open PDF books or PowerPoint files, and Ctrl+L for the address bar.',
        sectionTitle: 'Voice & keyboard navigation guide',
        links: [{ text: 'Open Full Voice & Keyboard Guide', href: 'navi://guide' }],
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


export function buildYouTubeSearchPage(query, videos = []) {
  const blocks = [
    {
      id: 'block-1',
      headingId: 'heading-1',
      type: 'heading',
      level: 2,
      text: `YouTube videos for "${query}"`,
      sectionTitle: 'YouTube search results',
    },
  ];

  if (videos.length === 0) {
    blocks.push({
      id: 'block-2',
      type: 'paragraph',
      text: `No YouTube videos were returned for "${query}". Try another search phrase or open youtube.com directly.`,
      sectionTitle: 'YouTube search results',
      links: [],
    });
  } else {
    videos.forEach((v, idx) => {
      blocks.push({
        id: `block-yt-${idx + 1}`,
        type: 'paragraph',
        text: `Video ${idx + 1}: ${v.title} — by ${v.channel} (${v.duration}${v.views ? ', ' + v.views : ''}). ${v.snippet || ''}`,
        sectionTitle: 'YouTube search results',
        links: [{ text: `Play Video ${idx + 1}: ${v.title}`, href: v.url }],
        youtubeVideo: v,
      });
    });
  }

  return {
    url: `navi://youtube-search?q=${encodeURIComponent(query)}`,
    title: `YouTube: ${query}`,
    siteName: 'Navi YouTube Search',
    byline: `${videos.length} accessible YouTube video results for "${query}" • Say "open video 1" to play`,
    isSecure: true,
    isYouTubeSearch: true,
    socialPlatform: 'youtube',
    searchQuery: query,
    youtubeVideos: videos,
    headings: [{ id: 'heading-1', level: 2, text: `YouTube videos for "${query}"`, blockIndex: 0 }],
    landmarks: [{ role: 'main', label: 'YouTube search results' }],
    images: [],
    icons: [],
    buttons: [],
    forms: [],
    links: videos.map((v, idx) => ({ index: idx + 1, text: v.title, href: v.url, region: 'YouTube Results' })),
    blocks,
    siteOverview: {
      summaryLine: `YouTube search results for "${query}". Found ${videos.length} videos.`,
      inventoryLine: `Say "open video 1" or select any video to open and control speed or timers by voice.`,
      spokenBriefing: `YouTube search results for ${query}. Found ${videos.length} videos. Say open video followed by the number to play.`,
    },
    get speakableBlocks() {
      return this.blocks.filter((b) => b.type === 'paragraph');
    },
  };
}
