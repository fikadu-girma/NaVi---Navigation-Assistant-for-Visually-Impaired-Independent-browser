/**
 * Built-in internal pages for Navi Browser (navi://home, navi://welcome, navi://guide, navi://exam-practice).
 * Fully localized in English (en), Amharic (am / አማርኛ), and Afaan Oromo (om / Afaan Oromoo).
 */

import { normalizeAppLanguage } from './i18n.js';

export const QUICK_SITES = [
  {
    title: 'Wikipedia (Accessible Encyclopedia)',
    url: 'https://en.wikipedia.org/wiki/Special:Random',
    displayUrl: 'en.wikipedia.org',
    description: 'Explore free encyclopedia articles formatted cleanly for voice and reader navigation.',
    category: 'Knowledge',
  },
  {
    title: 'ውክፔዲያ አማርኛ (Amharic Wikipedia)',
    url: 'https://am.wikipedia.org/wiki/%E1%8B%8B%E1%8A%93%E1%8B%8D_%E1%8C%88%E1%8C%BD',
    displayUrl: 'am.wikipedia.org',
    description: 'Read free Amharic encyclopedia articles in Reader View and speech playback.',
    category: 'አማርኛ',
  },
  {
    title: 'Wikipedia Afaan Oromoo',
    url: 'https://om.wikipedia.org/wiki/Fuula_Duraa',
    displayUrl: 'om.wikipedia.org',
    description: 'Barruulee Wiikiippiidiyaa Afaan Oromoo dubbisaa fi sagaleen sakatta\'i.',
    category: 'Afaan Oromoo',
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

export function getQuickSites(lang = 'en') {
  const code = normalizeAppLanguage(lang);
  if (code === 'am') {
    return [
      {
        title: 'ውክፔዲያ አማርኛ (Amharic Wikipedia)',
        url: 'https://am.wikipedia.org/wiki/%E1%8B%8B%E1%8A%93%E1%8B%8D_%E1%8C%88%E1%8C%BD',
        displayUrl: 'am.wikipedia.org',
        description: 'በአማርኛ የተጻፉ ነፃ የኢንሳይክሎፒዲያ ጽሑፎችን በንባብ እይታ እና በድምፅ ያንብቡ።',
        category: 'አማርኛ',
      },
      {
        title: 'Wikipedia Afaan Oromoo',
        url: 'https://om.wikipedia.org/wiki/Fuula_Duraa',
        displayUrl: 'om.wikipedia.org',
        description: 'በአፋን ኦሮሞ የተጻፉ የውክፔዲያ ጽሑፎችን በንባብ እይታ እና በድምፅ ያስሱ።',
        category: 'Afaan Oromoo',
      },
      {
        title: 'ጥልቅ የባሕር ብርሃን አመንጪ ፍጥረታት (ከመስመር ውጭ)',
        url: 'navi://welcome',
        displayUrl: 'navi://welcome',
        description: 'የAI የምስል መግለጫ፣ ርዕሶች እና ፈጣን የድምፅ ንባብ ያለው የማሳያ ጽሑፍ።',
        category: 'ማሳያ',
      },
      {
        title: 'የልምምድ የድምፅ ፈተና (ከመስመር ውጭ)',
        url: 'navi://exam-practice',
        displayUrl: 'navi://exam-practice',
        description: 'በቅደም ተከተል የተዘጋጁ ጥያቄዎችን በድምፅ በመመለስ እና በማረጋገጥ ፈተና ይለማመዱ።',
        category: 'ፈተና',
      },
      {
        title: 'Wikipedia (English)',
        url: 'https://en.wikipedia.org/wiki/Special:Random',
        displayUrl: 'en.wikipedia.org',
        description: 'ለድምፅ እና ለንባብ እይታ የተዘጋጁ የእንግሊዝኛ ጽሑፎችን ያስሱ።',
        category: 'እውቀት',
      },
      {
        title: 'NPR ጽሑፍ-ብቻ ዜና',
        url: 'https://text.npr.org',
        displayUrl: 'text.npr.org',
        description: 'ለስክሪን አንባቢዎች ተስማሚ የሆኑ ፈጣን እና ቀላል ዓለም አቀፍ ዜናዎች።',
        category: 'ዜና',
      },
      {
        title: 'YouTube (የድምፅ ፍለጋ እና ፍጥነት)',
        url: 'https://www.youtube.com',
        displayUrl: 'youtube.com',
        description: 'ቪዲዮዎችን በድምፅ ይፈልጉ፣ ፍጥነት ይቆጣጠሩ እና የእንቅልፍ ሰዓት ቆጣሪ ያዘጋጁ።',
        category: 'ሚዲያ',
      },
      {
        title: 'Project Gutenberg (ነፃ መጻሕፍት)',
        url: 'https://www.gutenberg.org',
        displayUrl: 'gutenberg.org',
        description: 'ከ70,000 በላይ ነፃ መጻሕፍት በNavi ድምፅ ለማንበብ ዝግጁ ናቸው።',
        category: 'መጻሕፍት',
      },
    ];
  }
  if (code === 'om') {
    return [
      {
        title: 'Wikipedia Afaan Oromoo',
        url: 'https://om.wikipedia.org/wiki/Fuula_Duraa',
        displayUrl: 'om.wikipedia.org',
        description: 'Barruulee Wiikiippiidiyaa Afaan Oromoo bilisaa dubbisaa fi sagaleen hordofi.',
        category: 'Afaan Oromoo',
      },
      {
        title: 'ውክፔዲያ አማርኛ (Amharic Wikipedia)',
        url: 'https://am.wikipedia.org/wiki/%E1%8B%8B%E1%8A%93%E1%8B%8D_%E1%8C%88%E1%8C%BD',
        displayUrl: 'am.wikipedia.org',
        description: 'Barruulee Afaan Amaaraa dubbisaa fi sagaleen sakatta\'i.',
        category: 'አማርኛ',
      },
      {
        title: 'Ifa Uumamaa Galaana Gadi Fagoo (Offline Demo)',
        url: 'navi://welcome',
        displayUrl: 'navi://welcome',
        description: 'Barruu agarsiisaa ibsa suuraa AI, mata dureewwan fi dubbisa sagalee qabu.',
        category: 'Agarsiisa',
      },
      {
        title: 'Qormaata Shaakalaa Sagaleedhaan (Offline)',
        url: 'navi://exam-practice',
        displayUrl: 'navi://exam-practice',
        description: 'Gaaffilee tartiibaan sagaleedhaan deebisuu, mirkaneessuu fi erguu shaakali.',
        category: 'Qormaata',
      },
      {
        title: 'Wikipedia (English)',
        url: 'https://en.wikipedia.org/wiki/Special:Random',
        displayUrl: 'en.wikipedia.org',
        description: 'Barruulee beekumsaa bilisaa dubbisaa fi sagaleef mijatan sakatta\'i.',
        category: 'Beekumsa',
      },
      {
        title: 'Oduu NPR Barreeffama Qofa',
        url: 'https://text.npr.org',
        displayUrl: 'text.npr.org',
        description: 'Oduuwwan addunyaa saffisaa dubbisaa iskiriiniif mijatan.',
        category: 'Oduu',
      },
      {
        title: 'YouTube (Barbaacha Sagalee fi Saffisa)',
        url: 'https://www.youtube.com',
        displayUrl: 'youtube.com',
        description: 'Viidiyoowwan sagaleen barbaadi, saffisa too\'adhu, sa\'aatii dhaabbii kaa\'i.',
        category: 'Miidiyaa',
      },
      {
        title: 'Project Gutenberg (Kitaabota Bilisaa)',
        url: 'https://www.gutenberg.org',
        displayUrl: 'gutenberg.org',
        description: 'Kitaabota bilisaa 70,000 ol dubbisa sagalee Navi\'tiif qophaa\'an.',
        category: 'Kitaabota',
      },
    ];
  }
  return QUICK_SITES;
}

export function buildPracticeExamPage(lang = 'en') {
  const code = normalizeAppLanguage(lang);

  if (code === 'am') {
    const exam = {
      title: 'የባሕር ሳይንስ እና ተደራሽነት የልምምድ ፈተና',
      url: 'navi://exam-practice',
      isOffline: true,
      submitted: false,
      submissionReceipt: null,
      questions: [
        {
          index: 1,
          id: 'q-1',
          prompt: 'በጥልቅ የውቅያኖስ ውሃ ውስጥ ከሁሉ በላይ ርቀው የሚጓዙት የብርሃን ሞገዶች የትኞቹ ናቸው?',
          type: 'mcq',
          inputName: 'q-1',
          options: [
            { key: 'A', label: 'ቀይ እና ኢንፍራሬድ ብርሃን', value: 'A' },
            { key: 'B', label: 'ሰማያዊ እና አረንጓዴ ብርሃን', value: 'B' },
            { key: 'C', label: 'አልትራቫዮሌት ብርሃን ብቻ', value: 'C' },
            { key: 'D', label: 'ቢጫ ማይክሮዌቭ ሞገዶች', value: 'D' },
          ],
          correctAnswer: 'B',
          selectedAnswer: null,
          confirmed: false,
        },
        {
          index: 2,
          id: 'q-2',
          prompt: 'ከፀሐይ ብርሃን ቀጠና በታች ከሚኖሩ ጥልቅ የባሕር እንስሳት መካከል የራሳቸውን ብርሃን የሚያመነጩት በግምት ስንት በመቶ ናቸው?',
          type: 'mcq',
          inputName: 'q-2',
          options: [
            { key: 'A', label: 'ከ10 በመቶ በታች', value: 'A' },
            { key: 'B', label: 'ወደ 25 በመቶ አካባቢ', value: 'B' },
            { key: 'C', label: 'ከ75 በመቶ በላይ', value: 'C' },
            { key: 'D', label: 'በትክክል 50 በመቶ', value: 'D' },
          ],
          correctAnswer: 'C',
          selectedAnswer: null,
          confirmed: false,
        },
        {
          index: 3,
          id: 'q-3',
          prompt: 'ሃቸትፊሽ የተባሉ ዓሦች ከታች በሚመጡ አዳኞች እንዳይታዩ እንዴት ይከላከላሉ?',
          type: 'mcq',
          inputName: 'q-3',
          options: [
            { key: 'A', label: 'ከላይ ከሚመጣ ደካማ ብርሃን ጋር የሚመሳሰል ብርሃን በማመንጨት', value: 'A' },
            { key: 'B', label: 'በባሕር አሸዋ ውስጥ በመደበቅ', value: 'B' },
            { key: 'C', label: 'በላይኛው የኮራል ሪፍ አካባቢ በመዋኘት', value: 'C' },
            { key: 'D', label: 'ከፍተኛ ድምፅ በማውጣት', value: 'D' },
          ],
          correctAnswer: 'A',
          selectedAnswer: null,
          confirmed: false,
        },
        {
          index: 4,
          id: 'q-4',
          prompt: 'በአንድ ዓረፍተ ነገር፣ የሚያበራ ማጥመጃ አንግለርፊሽ በፍጹም ጨለማ ውስጥ እንዲኖር እንዴት እንደሚረዳው ያብራሩ።',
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
      siteName: 'የNavi ከመስመር ውጭ የፈተና ሁነታ',
      byline: `${exam.questions.length} በቅደም ተከተል የተዘጋጁ ጥያቄዎች • መልስዎን ይናገሩ፣ ያረጋግጡ እና ያስገቡ`,
      isSecure: true,
      headings: [{ id: 'heading-1', level: 2, text: 'የፈተና መመሪያ', blockIndex: 0 }],
      landmarks: [{ role: 'main', label: 'የፈተና መስሪያ ቦታ' }],
      images: [],
      icons: [],
      buttons: [],
      forms: [],
      links: [{ index: 1, text: 'ወደ Navi መነሻ ገጽ ተመለስ', href: 'navi://home', region: 'Navigation' }],
      blocks: [
        { id: 'block-1', headingId: 'heading-1', type: 'heading', level: 2, text: 'የፈተና መመሪያ', sectionTitle: 'የፈተና መመሪያ' },
        {
          id: 'block-2',
          type: 'paragraph',
          text: 'የNavi የፈተና ሁነታ እያንዳንዱን ጥያቄ በቅደም ተከተል ያነባል። መልስዎን ይናገሩ (ለምሳሌ "መልስ B")፣ Navi ሲደግመው "መልሱን አረጋግጥ" ይበሉ፣ እና ሲጨርሱ "ፈተናውን አስገባ" ይበሉ።',
          sectionTitle: 'የፈተና መመሪያ',
          links: [],
        },
      ],
      exam,
      siteOverview: {
        summaryLine: `${exam.title}። ${exam.questions.length} ጥያቄዎች በቅደም ተከተል ዝግጁ ናቸው።`,
        inventoryLine: 'በድምፅ የሚመራ ፈተና ከመልስ ማረጋገጫ ጋር።',
        spokenBriefing: `ፈተና ተከፍቷል፦ ${exam.title}። ${exam.questions.length} ጥያቄዎች አሉ። ጥያቄ 1 ይጀምራል።`,
      },
      get speakableBlocks() {
        return this.blocks.filter((b) => b.type === 'paragraph');
      },
    };
  }

  if (code === 'om') {
    const exam = {
      title: 'Qormaata Shaakalaa Saayinsii Galaanaa fi Dhaqqabummaa',
      url: 'navi://exam-practice',
      isOffline: true,
      submitted: false,
      submissionReceipt: null,
      questions: [
        {
          index: 1,
          id: 'q-1',
          prompt: 'Bishaan galaana gadi fagoo keessatti ifa bifa kamiitu fageenya dheeraa deema?',
          type: 'mcq',
          inputName: 'q-1',
          options: [
            { key: 'A', label: 'Ifa diimaa fi infiraareedii', value: 'A' },
            { key: 'B', label: 'Ifa cuquliisaa fi magariisa', value: 'B' },
            { key: 'C', label: 'Ifa altiraavaayoleetii qofa', value: 'C' },
            { key: 'D', label: 'Dambalii keelloo maayikirooweevii', value: 'D' },
          ],
          correctAnswer: 'B',
          selectedAnswer: null,
          confirmed: false,
        },
        {
          index: 2,
          id: 'q-2',
          prompt: 'Bineensota galaana gadi fagoo ifa aduutiin gadi jiraatan keessaa dhibbeentaa meeqatu ifa ofii isaanii uuma?',
          type: 'mcq',
          inputName: 'q-2',
          options: [
            { key: 'A', label: 'Dhibbeentaa 10 gadi', value: 'A' },
            { key: 'B', label: 'Naannoo dhibbeentaa 25', value: 'B' },
            { key: 'C', label: 'Dhibbeentaa 75 ol', value: 'C' },
            { key: 'D', label: 'Sirriitti dhibbeentaa 50', value: 'D' },
          ],
          correctAnswer: 'C',
          selectedAnswer: null,
          confirmed: false,
        },
        {
          index: 3,
          id: 'q-3',
          prompt: 'Qurxummiin hatchetfish jedhamu adamsitoota jalaa dhokachuuf akkamitti fayyadama?',
          type: 'mcq',
          inputName: 'q-3',
          options: [
            { key: 'A', label: 'Ifa gubbaa dhufuun walsimsiisuun ifa uumuudhaan', value: 'A' },
            { key: 'B', label: 'Ciracha galaanaa keessa dhokachuudhaan', value: 'B' },
            { key: 'C', label: 'Bishaan gubbaa daakuudhaan', value: 'C' },
            { key: 'D', label: 'Sagalee guddaa dhageessisuudhaan', value: 'D' },
          ],
          correctAnswer: 'A',
          selectedAnswer: null,
          confirmed: false,
        },
        {
          index: 4,
          id: 'q-4',
          prompt: 'Hima tokkoon, kiyyoon ifu anglerfish dukkana guutuu keessatti akkamitti akka jiraatu gargaaru ibsi.',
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
      siteName: 'Haala Qormaataa Offline Navi',
      byline: `Gaaffilee tartiibaa ${exam.questions.length} • Deebii dubbadhu, mirkaneessi, ergi`,
      isSecure: true,
      headings: [{ id: 'heading-1', level: 2, text: 'Qajeelfama qormaataa', blockIndex: 0 }],
      landmarks: [{ role: 'main', label: 'Iddoo qormaataa' }],
      images: [],
      icons: [],
      buttons: [],
      forms: [],
      links: [{ index: 1, text: 'Gara Fuula Jalqabaa Navi deebi\'i', href: 'navi://home', region: 'Navigation' }],
      blocks: [
        { id: 'block-1', headingId: 'heading-1', type: 'heading', level: 2, text: 'Qajeelfama qormaataa', sectionTitle: 'Qajeelfama qormaataa' },
        {
          id: 'block-2',
          type: 'paragraph',
          text: 'Haalli Qormaataa Navi gaaffii hunda tartiibaan dubbisa. Deebii kee dubbadhu (fakkeenyaaf "deebii B"), yeroo Navi irra deebi\'u "deebii mirkaneessi" jedhi, xumura irratti "qormaata ergi" jedhi.',
          sectionTitle: 'Qajeelfama qormaataa',
          links: [],
        },
      ],
      exam,
      siteOverview: {
        summaryLine: `${exam.title}. Gaaffilee ${exam.questions.length} tartiibaan qophaa'aniiru.`,
        inventoryLine: 'Qormaata sagaleen geggeeffamu mirkaneessa deebii waliin.',
        spokenBriefing: `Qormaanni banameera: ${exam.title}. Gaaffilee ${exam.questions.length}. Gaaffii 1 jalqaba.`,
      },
      get speakableBlocks() {
        return this.blocks.filter((b) => b.type === 'paragraph');
      },
    };
  }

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

export function buildWelcomePage(lang = 'en') {
  const code = normalizeAppLanguage(lang);

  if (code === 'am') {
    return {
      url: 'navi://welcome',
      title: 'ጥልቅ የባሕር ባዮሉሚነሰንስ',
      siteName: 'ውክፔዲያ • የንባብ እይታ',
      byline: 'ከነፃው ኢንሳይክሎፒዲያ • ለስክሪን አንባቢ እና ለድምፅ አሰሳ የተቃለለ',
      isSecure: true,
      headings: [
        { id: 'heading-1', level: 2, text: '1. አጠቃላይ እይታ', blockIndex: 0 },
        { id: 'heading-2', level: 2, text: '2. ሥነ-ምህዳራዊ ሚናዎች', blockIndex: 4 },
      ],
      landmarks: [
        { role: 'banner', label: 'የላይኛው አሳሽ እና የድምፅ ትእዛዝ መደርደሪያ' },
        { role: 'main', label: 'የጽሑፍ አንባቢ' },
        { role: 'complementary', label: 'የNavi AI ረዳት' },
      ],
      images: [
        {
          id: 'img-1',
          src: 'https://upload.wikimedia.org/wikipedia/commons/thumb/3/3e/Atolla_wyvillei.jpg/640px-Atolla_wyvillei.jpg',
          fallbackEmoji: '🪼',
          alt: 'በጨለማ ውቅያኖስ ውስጥ ሰማያዊ ብርሃን የሚያበራ ጥልቅ የባሕር ጄሊፊሽ',
          caption: 'ምስል 1 • ዘውድ ጄሊፊሽ (Atolla wyvillei)',
          aiDescription:
            'በጥቁር የውቅያኖስ ውሃ መሃል የሚታይ ብርሃን አመንጪ ጄሊፊሽ ሲሆን፣ አዳኞችን ለማደናገር በጠርዙ ዙሪያ ደማቅ ሰማያዊ ብርሃን ያበራል።',
        },
      ],
      links: [
        { index: 1, text: 'ውክፔዲያ አማርኛ', href: 'https://am.wikipedia.org/wiki/%E1%8B%8B%E1%8A%93%E1%8B%8D_%E1%8C%88%E1%8C%BD', region: 'Main content' },
        { index: 2, text: 'Bioluminescence on Wikipedia', href: 'https://en.wikipedia.org/wiki/Bioluminescence', region: 'Main content' },
        { index: 3, text: 'ወደ Navi መነሻ ገጽ ተመለስ', href: 'navi://home', region: 'Navigation' },
      ],
      buttons: [
        { id: 'btn-1', index: 1, label: 'መግለጫውን አንብብ (ምስል 1)', region: 'Main content', iconHint: 'Audio', type: 'button', href: '' },
      ],
      icons: [
        { id: 'icon-1', label: 'የድምፅ ማጉያ አዶ', region: 'Main content', kind: 'ui-icon' },
        { id: 'icon-2', label: 'የምስል መግለጫ አዶ', region: 'Main content', kind: 'ui-icon' },
      ],
      forms: [],
      siteOverview: {
        summaryLine: 'ጥልቅ የባሕር ባዮሉሚነሰንስ። ባዮሉሚነሰንስ ሕያዋን ፍጥረታት ብርሃን የማምረት እና የማመንጨት ችሎታ ነው።',
        inventoryLine: 'ይህ ገጽ 2 ርዕሶች፣ 1 አዝራር፣ 3 አገናኞች፣ 1 ምስል እና 2 አዶዎች አሉት።',
        spokenBriefing: 'ጥልቅ የባሕር ባዮሉሚነሰንስ ተከፍቷል። 2 ክፍሎች፣ 1 አዝራር፣ 3 አገናኞች እና 1 የተገለጸ ምስል ተገኝተዋል።',
      },
      blocks: [
        { id: 'block-1', headingId: 'heading-1', type: 'heading', level: 2, text: '1. አጠቃላይ እይታ', sectionTitle: '1. አጠቃላይ እይታ' },
        {
          id: 'block-2',
          type: 'paragraph',
          text: 'ባዮሉሚነሰንስ ሕያዋን ፍጥረታት ብርሃን የሚያመርቱበት እና የሚያመነጩበት ተፈጥሯዊ ሂደት ነው። የፀሐይ ብርሃን ከማይደርስበት የውቅያኖስ ጥልቀት በታች ከ75 በመቶ በላይ የሚሆኑ የባሕር እንስሳት በሉሲፈሪን እና ሉሲፈሬዝ ኬሚካላዊ ውህደት የራሳቸውን ብርሃን ያመነጫሉ።',
          sectionTitle: '1. አጠቃላይ እይታ',
          links: [{ text: 'ውክፔዲያ አማርኛ', href: 'https://am.wikipedia.org/wiki/%E1%8B%8B%E1%8A%93%E1%8B%8D_%E1%8C%88%E1%8C%BD' }],
        },
        {
          id: 'block-3',
          type: 'paragraph',
          text: 'አብዛኞቹ ጥልቅ የባሕር ፍጥረታት ሰማያዊ ወይም አረንጓዴ ብርሃን ያመነጫሉ፤ ምክንያቱም እነዚህ አጫጭር የብርሃን ሞገዶች በባሕር ውሃ ውስጥ ረጅም ርቀት መጓዝ ይችላሉ። ይህ ብርሃን ምግብ ለማግኘት፣ የትዳር አጋር ለመጥራት እና አዳኞችን ለማስደንገጥ ይረዳል።',
          sectionTitle: '1. አጠቃላይ እይታ',
          links: [],
        },
        {
          id: 'block-4',
          type: 'image',
          idRef: 'img-1',
          src: 'https://upload.wikimedia.org/wikipedia/commons/thumb/3/3e/Atolla_wyvillei.jpg/640px-Atolla_wyvillei.jpg',
          alt: 'በጨለማ ውቅያኖስ ውስጥ ሰማያዊ ብርሃን የሚያበራ ጥልቅ የባሕር ጄሊፊሽ',
          caption: 'ምስል 1 • ዘውድ ጄሊፊሽ (Atolla wyvillei)',
          aiDescription: 'በጥቁር የውቅያኖስ ውሃ መሃል የሚታይ ብርሃን አመንጪ ጄሊፊሽ ሲሆን፣ አዳኞችን ለማደናገር በጠርዙ ዙሪያ ደማቅ ሰማያዊ ብርሃን ያበራል።',
          sectionTitle: '1. አጠቃላይ እይታ',
        },
        { id: 'block-5', headingId: 'heading-2', type: 'heading', level: 2, text: '2. ሥነ-ምህዳራዊ ሚናዎች', sectionTitle: '2. ሥነ-ምህዳራዊ ሚናዎች' },
        {
          id: 'block-6',
          type: 'paragraph',
          text: 'አንግለርፊሽ ከአፉ በላይ የሚያበራ ማጥመጃ በማንጠልጠል ምግቡን ወደ እሱ ይስባል፤ ሃቸትፊሽ ደግሞ ከላይ ከሚመጣ ደካማ ብርሃን ጋር በሚመሳሰል ሁኔታ ሆዱን በማብራት ከታች ላሉ አዳኞች እንዳይታይ ይሸሸጋል።',
          sectionTitle: '2. ሥነ-ምህዳራዊ ሚናዎች',
          links: [{ text: 'ወደ Navi መነሻ ገጽ ተመለስ', href: 'navi://home' }],
        },
      ],
      get speakableBlocks() {
        return this.blocks.filter((b) => b.type === 'paragraph' || b.type === 'quote' || b.type === 'list');
      },
    };
  }

  if (code === 'om') {
    return {
      url: 'navi://welcome',
      title: 'Baayooluuminesensii Galaana Gadi Fagoo',
      siteName: 'Wiikiippiidiyaa • Mul\'ata Dubbisaa',
      byline: 'Insayikilooppidiyaa bilisaa irraa • Dubbisaa iskiriinii fi sagaleedhaaf mijate',
      isSecure: true,
      headings: [
        { id: 'heading-1', level: 2, text: '1. Ibsa Waliigalaa', blockIndex: 0 },
        { id: 'heading-2', level: 2, text: '2. Gaheewwan Ikooloojii', blockIndex: 4 },
      ],
      landmarks: [
        { role: 'banner', label: 'Kabala gubbaa fi ajaja sagalee' },
        { role: 'main', label: 'Dubbisa barruu' },
        { role: 'complementary', label: 'Gargaaraa AI Navi' },
      ],
      images: [
        {
          id: 'img-1',
          src: 'https://upload.wikimedia.org/wikipedia/commons/thumb/3/3e/Atolla_wyvillei.jpg/640px-Atolla_wyvillei.jpg',
          fallbackEmoji: '🪼',
          alt: 'Jeeliifiishii galaana gadi fagoo bishaan dukkanaa\'aa keessatti ifa cuquliisaa maddisiisu',
          caption: 'Suuraa 1 • Jeeliifiishii Atolla wyvillei',
          aiDescription:
            'Jeeliifiishii bishaan dukkanaa\'aa galaana gadi fagoo keessatti mul\'atu kan adamsitoota sodaachisuuf naannoo isaatti ifa cuquliisaa ifu.',
        },
      ],
      links: [
        { index: 1, text: 'Wikipedia Afaan Oromoo', href: 'https://om.wikipedia.org/wiki/Fuula_Duraa', region: 'Main content' },
        { index: 2, text: 'Bioluminescence on Wikipedia', href: 'https://en.wikipedia.org/wiki/Bioluminescence', region: 'Main content' },
        { index: 3, text: 'Gara Fuula Jalqabaa Navi deebi\'i', href: 'navi://home', region: 'Navigation' },
      ],
      buttons: [
        { id: 'btn-1', index: 1, label: 'Ibsa suuraa dubbisi (Suuraa 1)', region: 'Main content', iconHint: 'Audio', type: 'button', href: '' },
      ],
      icons: [
        { id: 'icon-1', label: 'Mallattoo sagalee', region: 'Main content', kind: 'ui-icon' },
        { id: 'icon-2', label: 'Mallattoo ibsa suuraa', region: 'Main content', kind: 'ui-icon' },
      ],
      forms: [],
      siteOverview: {
        summaryLine: 'Baayooluuminesensii galaana gadi fagoo. Baayooluuminesensiin dandeettii lubbu-qabeeyyiin ifa ittiin maddisiisanidha.',
        inventoryLine: 'Fuulli kun mata duree 2, qabduu 1, hidhaa 3, suuraa 1 fi mallattoo 2 qaba.',
        spokenBriefing: 'Baayooluuminesensii galaana gadi fagoo banameera. Kutaa 2, qabduu 1, hidhaa 3 fi suuraa ibsame 1 argamaniiru.',
      },
      blocks: [
        { id: 'block-1', headingId: 'heading-1', type: 'heading', level: 2, text: '1. Ibsa Waliigalaa', sectionTitle: '1. Ibsa Waliigalaa' },
        {
          id: 'block-2',
          type: 'paragraph',
          text: 'Baayooluuminesensiin adeemsa uumamaa lubbu-qabeeyyiin ifa ittiin uumanii maddisiisanidha. Galaana gadi fagoo bakka ifni aduu hin geenye keessatti, bineensonni galaanaa dhibbeentaa 75 ol ta\'an walnyaatinsa keemikaalaa lusiferiin fi lusiferees gidduutti uumamuun ifa ofii isaanii maddisiisu.',
          sectionTitle: '1. Ibsa Waliigalaa',
          links: [{ text: 'Wikipedia Afaan Oromoo', href: 'https://om.wikipedia.org/wiki/Fuula_Duraa' }],
        },
        {
          id: 'block-3',
          type: 'paragraph',
          text: 'Lubbu-qabeeyyiin galaana gadi fagoo irra caalaan ifa cuquliisaa ykn magariisaa maddisiisu, sababni isaas dambaliin ifaa kunniin bishaan galaanaa keessa fageenya dheeraa waan deemaniif. Ifni kun nyaata barbaaduuf, hiriyaa waamuuf fi adamsitoota sodaachisuuf gargaara.',
          sectionTitle: '1. Ibsa Waliigalaa',
          links: [],
        },
        {
          id: 'block-4',
          type: 'image',
          idRef: 'img-1',
          src: 'https://upload.wikimedia.org/wikipedia/commons/thumb/3/3e/Atolla_wyvillei.jpg/640px-Atolla_wyvillei.jpg',
          alt: 'Jeeliifiishii galaana gadi fagoo bishaan dukkanaa\'aa keessatti ifa cuquliisaa maddisiisu',
          caption: 'Suuraa 1 • Jeeliifiishii Atolla wyvillei',
          aiDescription: 'Jeeliifiishii bishaan dukkanaa\'aa galaana gadi fagoo keessatti mul\'atu kan adamsitoota sodaachisuuf naannoo isaatti ifa cuquliisaa ifu.',
          sectionTitle: '1. Ibsa Waliigalaa',
        },
        { id: 'block-5', headingId: 'heading-2', type: 'heading', level: 2, text: '2. Gaheewwan Ikooloojii', sectionTitle: '2. Gaheewwan Ikooloojii' },
        {
          id: 'block-6',
          type: 'paragraph',
          text: 'Anglerfish afaan isaa dura kiyyoo ifu fannisuudhaan bineensota xixiqqoo dukkana keessatti gara isaatti harkisee qaba; hatchetfish immoo garaa isaa irratti ifa xiqqaa gubbaa dhufutti walsimu uumuun adamsitoota jalaa dhokata.',
          sectionTitle: '2. Gaheewwan Ikooloojii',
          links: [{ text: 'Gara Fuula Jalqabaa Navi deebi\'i', href: 'navi://home' }],
        },
      ],
      get speakableBlocks() {
        return this.blocks.filter((b) => b.type === 'paragraph' || b.type === 'quote' || b.type === 'list');
      },
    };
  }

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
    title: 'Multilingual Support (English, አማርኛ, Afaan Oromoo)',
    items: [
      { key: '"Switch to Amharic" / "ወደ አማርኛ ቀይር" / "Gara Amaariffaatti jijjiiri"', desc: 'Switch interface, AI replies, exams, and speech to Amharic.' },
      { key: '"Switch to Afaan Oromo" / "ወደ ኦሮምኛ ቀይር" / "Gara Afaan Oromootti jijjiiri"', desc: 'Switch interface, AI replies, exams, and speech to Afaan Oromo.' },
      { key: '"Switch to English" / "ወደ እንግሊዝኛ ቀይር" / "Gara Ingiliffaatti jijjiiri"', desc: 'Switch interface, AI replies, exams, and speech back to English.' },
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
      { key: '"Male voice" / "Female voice" / "British accent"', desc: 'Switch speaker gender or accent (American, British, Australian, Indian, Amharic, Afaan Oromo).' },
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

export function getNavigationGuideSections(lang = 'en') {
  const code = normalizeAppLanguage(lang);
  if (code === 'am') {
    return [
      {
        title: 'የቀስት ቁልፎች እና የቁልፍ ሰሌዳ አሰሳ',
        items: [
          { key: 'Arrow Down / Arrow Up', desc: 'ወደ ቀጣይ ወይም ቀዳሚ አንቀጽ ይሂዱ እና በድምፅ ያዳምጡ (በፈተና ሁነታ ምርጫዎችን ይምረጡ)።' },
          { key: 'Arrow Right / Arrow Left', desc: 'ወደ ቀጣይ ወይም ቀዳሚ ርዕስ፣ የመጽሐፍ ገጽ ወይም ስላይድ ይዝለሉ (በፈተና ሁነታ ጥያቄ ይቀይሩ)።' },
          { key: 'Space', desc: 'ገጹን ማንበብ ይጀምሩ፣ ለጊዜው ያቁሙ ወይም ይቀጥሉ።' },
          { key: 'H / Shift + H', desc: 'በክፍል ርዕሶች መካከል ወደፊት ወይም ወደኋላ ይዝለሉ።' },
          { key: 'Shift + Arrow Up / Down', desc: 'የንባብ ፍጥነትን ከ 0.5x እስከ 2.0x ይጨምሩ ወይም ይቀንሱ።' },
        ],
      },
      {
        title: 'አሳሽ፣ ትሮች እና የቋንቋ ትእዛዞች',
        items: [
          { key: 'Ctrl + L / Ctrl + O', desc: 'የአድራሻ ሳጥን ይክፈቱ (Ctrl+L) ወይም PDF/PowerPoint/ፈተና ይክፈቱ (Ctrl+O)።' },
          { key: 'M / G / A / D', desc: 'ድምፅ ያዳምጡ (M)፣ መመሪያ ይክፈቱ (G)፣ AI አሳይ/ደብቅ (A)፣ ጨለማ ገጽታ (D)።' },
          { key: '"ወደ አማርኛ ቀይር" / "ወደ ኦሮምኛ ቀይር" / "ወደ እንግሊዝኛ ቀይር"', desc: 'በይነገጹን፣ AIን እና ንባቡን በአማርኛ፣ በአፋን ኦሮሞ እና በእንግሊዝኛ መካከል ይቀይሩ።' },
        ],
      },
      {
        title: 'የአማርኛ የድምፅ ትእዛዞች',
        items: [
          { key: '"ገጹን አንብብ" / "ንባብ አቁም" / "ፍጠን" / "ቀንስ"', desc: 'ንባብ ይቆጣጠሩ እና ፍጥነት ያስተካክሉ።' },
          { key: '"ገጹን አጠቃልል" / "በቀላሉ አብራራ" / "ርዕሶችን ዘርዝር"', desc: 'በAI ማጠቃለያ እና ማብራሪያ ያግኙ።' },
          { key: '"አጠቃላይ እይታ" / "አዝራሮችን አንብብ" / "አገናኞችን አንብብ"', desc: 'የገጹን ክፍሎች እና አገናኞች በድምፅ ይስሙ።' },
          { key: '"ልምምድ ፈተና" -> "መልስ B" -> "መልሱን አረጋግጥ" -> "ፈተናውን አስገባ"', desc: 'በድምፅ የሚመራ ፈተና ይውሰዱ።' },
        ],
      },
    ];
  }
  if (code === 'om') {
    return [
      {
        title: 'Cuqoo Xiyyaa fi Sakatta\'insa Gabatee Cuqoo',
        items: [
          { key: 'Arrow Down / Arrow Up', desc: 'Gara keewwata itti aanuu ykn darbeetti darbiitii sagaleen dhaggeeffadhu (qormaata keessatti filannoo jijjiiri).' },
          { key: 'Arrow Right / Arrow Left', desc: 'Gara mata duree, fuula kitaabaa ykn islaayidii itti aanuutti utaali (qormaata keessatti gaaffii jijjiiri).' },
          { key: 'Space', desc: 'Fuula dubbisuu jalqabi, dhaabi ykn itti fufi.' },
          { key: 'H / Shift + H', desc: 'Mata dureewwan gidduutti fuuldura ykn duubatti utaali.' },
          { key: 'Shift + Arrow Up / Down', desc: 'Saffisa dubbisuu 0.5x hanga 2.0x gidduutti dabali ykn hir\'isi.' },
        ],
      },
      {
        title: 'Gabaajeewwan fi Jijjiirraa Afaanii',
        items: [
          { key: 'Ctrl + L / Ctrl + O', desc: 'Sanduuqa teessoo bani (Ctrl+L) ykn PDF/PowerPoint/Qormaata bani (Ctrl+O).' },
          { key: 'M / G / A / D', desc: 'Ajaja sagalee (M), Qajeelfama (G), AI agarsiisi/dhoksi (A), Halluu dukkanaa (D).' },
          { key: '"Gara Afaan Oromootti jijjiiri" / "Gara Amaariffaatti jijjiiri" / "Gara Ingiliffaatti jijjiiri"', desc: 'Afaan fuulaa, AI, qormaataa fi sagalee jijjiiri.' },
        ],
      },
      {
        title: 'Ajaja Sagalee Afaan Oromoo',
        items: [
          { key: '"Fuula dubbisi" / "Dubbisuu dhaabi" / "Ariifadhu" / "Suuta jedhi"', desc: 'Dubbisa sagalee fi saffisa too\'adhu.' },
          { key: '"Fuula cuunfi" / "Salphaatti ibsi" / "Mata dureewwan tarreessi"', desc: 'Cuunfaa fi ibsa AI argadhu.' },
          { key: '"Ibsa waliigalaa" / "Qabduuwwan dubbisi" / "Hidhaawwan dubbisi"', desc: 'Qabiyyee fi hidhaawwan fuulaa sagaleen dhaggeeffadhu.' },
          { key: '"Qormaata shaakalaa" -> "Deebii B" -> "Deebii mirkaneessi" -> "Qormaata ergi"', desc: 'Qormaata sagaleen geggeeffamu fudhadhu.' },
        ],
      },
    ];
  }
  return NAVIGATION_GUIDE_SECTIONS;
}

export function buildGuidePage(lang = 'en') {
  const code = normalizeAppLanguage(lang);
  const sections = getNavigationGuideSections(code);
  const blocks = [];
  const headings = [];

  sections.forEach((sec, sIdx) => {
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

  if (code === 'am') {
    return {
      url: 'navi://guide',
      title: 'የNavi የድምፅ እና የቁልፍ ሰሌዳ አሰሳ መመሪያ',
      siteName: 'የNavi ተደራሽነት መመሪያ',
      byline: 'ለዓይነ ስውራን እና የእይታ እክል ላለባቸው ተጠቃሚዎች የተሟላ የቁልፍ ሰሌዳ እና የድምፅ ትእዛዝ መመሪያ።',
      isSecure: true,
      isGuidePage: true,
      headings,
      landmarks: [{ role: 'main', label: 'የአሰሳ መመሪያ' }],
      images: [],
      icons: [],
      buttons: [],
      forms: [],
      links: [{ index: 1, text: 'ወደ Navi መነሻ ገጽ ተመለስ', href: 'navi://home', region: 'Navigation' }],
      blocks,
      siteOverview: {
        summaryLine: 'የቁልፍ ሰሌዳ፣ የንባብ ፍጥነት (0.5x እስከ 2.0x)፣ የአማርኛ/ኦሮምኛ/እንግሊዝኛ ድምፅ አሰሳ እና የፈተና መመሪያ።',
        inventoryLine: `${headings.length} የመመሪያ ክፍሎች በቀስት ቁልፎች እና በSpace ለመነበብ ዝግጁ ናቸው።`,
        spokenBriefing: 'የNavi የድምፅ እና የቁልፍ ሰሌዳ አሰሳ መመሪያ ተከፍቷል። በአንቀጾች ለመንቀሳቀስ ታች እና ላይ ቀስትን ይጠቀሙ ወይም Space ይጫኑ።',
      },
      get speakableBlocks() {
        return this.blocks.filter((b) => b.type === 'paragraph');
      },
    };
  }

  if (code === 'om') {
    return {
      url: 'navi://guide',
      title: 'Qajeelfama Sagalee fi Gabatee Cuqoo Navi',
      siteName: 'Qajeelfama Dhaqqabummaa Navi',
      byline: 'Qajeelfama guutuu cuqoo xiyyaa fi ajaja sagalee fayyadamtoota agartuun rakkina qabaniif.',
      isSecure: true,
      isGuidePage: true,
      headings,
      landmarks: [{ role: 'main', label: 'Qajeelfama sakatta\'insaa' }],
      images: [],
      icons: [],
      buttons: [],
      forms: [],
      links: [{ index: 1, text: 'Gara Fuula Jalqabaa Navi deebi\'i', href: 'navi://home', region: 'Navigation' }],
      blocks,
      siteOverview: {
        summaryLine: 'Qajeelfama cuqoo xiyyaa, saffisa dubbisuu 0.5x hanga 2.0x, sagalee Afaan Oromoo/Amaariffaa/Ingiliffaa fi qormaataa.',
        inventoryLine: `Kutaaleen qajeelfamaa ${headings.length} dubbisuuf qophaa'aniiru.`,
        spokenBriefing: 'Qajeelfamni sagalee fi gabatee cuqoo Navi banameera. Keewwataan deemuuf cuqoo xiyyaa gadii fi olii fayyadami ykn Space tuqi.',
      },
      get speakableBlocks() {
        return this.blocks.filter((b) => b.type === 'paragraph');
      },
    };
  }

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

export function buildHomePage(lang = 'en') {
  const code = normalizeAppLanguage(lang);
  const sites = getQuickSites(code);

  if (code === 'am') {
    return {
      url: 'navi://home',
      title: 'የNavi መነሻ ገጽ',
      siteName: 'Navi • ከዕይታ ባሻገር ያስሱ',
      byline: 'ለዴስክቶፕ እና ለሞባይል የተሰራ በAI የሚታገዝ ተደራሽ የድረ-ገጽ አሳሽ። ትእዛዝ ይናገሩ፣ አድራሻ ያስገቡ ወይም ይፈልጉ።',
      isSecure: true,
      isHomePage: true,
      headings: [
        { id: 'heading-1', level: 2, text: 'ፈጣን ተደራሽ መዳረሻዎች', blockIndex: 0 },
        { id: 'heading-2', level: 2, text: 'የድምፅ እና የቁልፍ ሰሌዳ መመሪያ', blockIndex: 2 },
      ],
      landmarks: [
        { role: 'search', label: 'የድረ-ገጽ አድራሻ ወይም ፍለጋ' },
        { role: 'main', label: 'የNavi መነሻ ገጽ' },
        { role: 'complementary', label: 'የNavi AI ረዳት' },
      ],
      images: [],
      icons: [],
      buttons: [],
      forms: [],
      links: sites.map((s, idx) => ({ index: idx + 1, text: s.title, href: s.url, region: 'Navigation' })),
      siteOverview: {
        summaryLine: 'የNavi መነሻ ገጽ። አማርኛ፣ አፋን ኦሮሞ እና እንግሊዝኛን የሚደግፍ ተደራሽ የድረ-ገጽ አሳሽ።',
        inventoryLine: `ይህ ገጽ 2 ርዕሶች እና ${sites.length} ፈጣን ተደራሽ መዳረሻዎች አሉት።`,
        spokenBriefing: `የNavi መነሻ ገጽ በ${sites.length} ፈጣን መዳረሻዎች ተከፍቷል።`,
      },
      blocks: [
        { id: 'block-1', headingId: 'heading-1', type: 'heading', level: 2, text: 'ፈጣን ተደራሽ መዳረሻዎች', sectionTitle: 'ፈጣን ተደራሽ መዳረሻዎች' },
        {
          id: 'block-2',
          type: 'paragraph',
          text: 'ወደ Navi እንኳን በደህና መጡ። ከላይ ባለው የአድራሻ ሳጥን ማንኛውንም ድረ-ገጽ ወይም የፍለጋ ቃል ያስገቡ፣ ወይም M ን በመጫን እንደ "ገጹን አንብብ"፣ "ወደ am.wikipedia.org ሂድ" ወይም "ወደ ኦሮምኛ ቀይር" ያሉ ትእዛዞችን ይናገሩ።',
          sectionTitle: 'ፈጣን ተደራሽ መዳረሻዎች',
          links: [],
        },
        { id: 'block-3', headingId: 'heading-2', type: 'heading', level: 2, text: 'የድምፅ እና የቁልፍ ሰሌዳ መመሪያ', sectionTitle: 'የድምፅ እና የቁልፍ ሰሌዳ መመሪያ' },
        {
          id: 'block-4',
          type: 'paragraph',
          text: 'የቀስት ቁልፎች፦ በአንቀጽ ለመንቀሳቀስ Arrow Down እና Arrow Up ይጠቀሙ። በርዕሶች፣ በመጽሐፍ ገጾች ወይም በፈተና ጥያቄዎች መካከል ለመዝለል Arrow Right እና Arrow Left ይጠቀሙ። ፍጥነትን ከ0.5x እስከ 2.0x ለማስተካከል Shift+Arrow Up/Down፣ ለማንበብ Space፣ ለድምፅ M፣ ለመመሪያ G ይጫኑ።',
          sectionTitle: 'የድምፅ እና የቁልፍ ሰሌዳ መመሪያ',
          links: [{ text: 'ሙሉ የድምፅ እና የቁልፍ ሰሌዳ መመሪያ ክፈት', href: 'navi://guide' }],
        },
      ],
      get speakableBlocks() {
        return this.blocks.filter((b) => b.type === 'paragraph');
      },
    };
  }

  if (code === 'om') {
    return {
      url: 'navi://home',
      title: 'Fuula Jalqabaa Navi',
      siteName: 'Navi • Ija Bira Darbaa Sakatta\'aa',
      byline: 'Weebsaayitii sakatta\'aa dhaqqabamaa AI\'n deeggaramu kan kompiitaraa fi bilbilaaf qophaa\'e. Ajaja dubbadhu, teessoo galchi ykn barbaadi.',
      isSecure: true,
      isHomePage: true,
      headings: [
        { id: 'heading-1', level: 2, text: 'Iddoowwan dhaqqabummaa saffisaa', blockIndex: 0 },
        { id: 'heading-2', level: 2, text: 'Qajeelfama sagalee fi gabatee cuqoo', blockIndex: 2 },
      ],
      landmarks: [
        { role: 'search', label: 'Teessoo weebii ykn sanduuqa barbaachaa' },
        { role: 'main', label: 'Fuula Jalqabaa Navi' },
        { role: 'complementary', label: 'Gargaaraa AI Navi' },
      ],
      images: [],
      icons: [],
      buttons: [],
      forms: [],
      links: sites.map((s, idx) => ({ index: idx + 1, text: s.title, href: s.url, region: 'Navigation' })),
      siteOverview: {
        summaryLine: 'Fuula Jalqabaa Navi. Weebsaayitii sakatta\'aa dhaqqabamaa Afaan Oromoo, Amaariffaa fi Ingiliffa deeggaru.',
        inventoryLine: `Fuulli kun mata duree 2 fi iddoowwan saffisaa ${sites.length} qaba.`,
        spokenBriefing: `Fuulli Jalqabaa Navi iddoowwan dhaqqabummaa ${sites.length} waliin banameera.`,
      },
      blocks: [
        { id: 'block-1', headingId: 'heading-1', type: 'heading', level: 2, text: 'Iddoowwan dhaqqabummaa saffisaa', sectionTitle: 'Iddoowwan dhaqqabummaa saffisaa' },
        {
          id: 'block-2',
          type: 'paragraph',
          text: 'Baga gara Navi dhuftan. Saanduqa teessoo gubbaa jirutti teessoo weebsaayitii ykn jecha barbaachaa galchaa, ykn M tuquudhaan ajaja akka "fuula dubbisi", "gara om.wikipedia.org deemi" ykn "gara amaariffaatti jijjiiri" jedhu dubbadhaa.',
          sectionTitle: 'Iddoowwan dhaqqabummaa saffisaa',
          links: [],
        },
        { id: 'block-3', headingId: 'heading-2', type: 'heading', level: 2, text: 'Qajeelfama sagalee fi gabatee cuqoo', sectionTitle: 'Qajeelfama sagalee fi gabatee cuqoo' },
        {
          id: 'block-4',
          type: 'paragraph',
          text: 'Cuqoo Xiyyaa: Keewwataan deemuuf Arrow Down fi Arrow Up fayyadami. Mata duree, fuula kitaabaa ykn gaaffii qormaataa gidduutti utaaluuf Arrow Right fi Arrow Left fayyadami. Saffisa 0.5x hanga 2.0x jijjiiruuf Shift+Arrow Up/Down, dubbisuuf Space, sagaleef M, qajeelfamaaf G tuqi.',
          sectionTitle: 'Qajeelfama sagalee fi gabatee cuqoo',
          links: [{ text: 'Qajeelfama Guutuu Bani', href: 'navi://guide' }],
        },
      ],
      get speakableBlocks() {
        return this.blocks.filter((b) => b.type === 'paragraph');
      },
    };
  }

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
    links: sites.map((s, idx) => ({ index: idx + 1, text: s.title, href: s.url, region: 'Navigation' })),
    siteOverview: {
      summaryLine: 'Navi Start Page. Independent AI-powered accessible browser for desktop and mobile.',
      inventoryLine: `This page has 2 section headings and ${sites.length} quick accessible destinations.`,
      spokenBriefing: `Opened Navi Start Page with ${sites.length} quick accessible destinations.`,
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
        text: 'Welcome to Navi, your Navigation Assistant for the Visually Impaired. Enter any website address or search term in the address bar above, or press M to speak a command such as "go to wikipedia.org", "switch to amharic", or "switch to afaan oromo".',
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

export function buildSearchResultsPage(query, results = [], lang = 'en', relatedSuggestions = []) {
  const code = normalizeAppLanguage(lang);
  const headingText =
    code === 'am'
      ? `ለ"${query}" የፍለጋ ውጤቶች`
      : code === 'om'
      ? `Bu'aawwan barbaachaa "${query}"f`
      : `Search results for "${query}"`;

  const blocks = [
    {
      id: 'block-1',
      headingId: 'heading-1',
      type: 'heading',
      level: 2,
      text: headingText,
      sectionTitle: headingText,
    },
  ];

  const normalizedResults = results.map((res, idx) => {
    let displayHost = '';
    try {
      displayHost = new URL(res.url).hostname.replace(/^www\./, '');
    } catch {
      displayHost = res.url || '';
    }
    return {
      index: idx + 1,
      title: res.title || displayHost || res.url,
      url: res.url,
      displayHost,
      snippet: res.snippet || '',
      source: res.source || 'Web',
    };
  });

  if (normalizedResults.length === 0) {
    blocks.push({
      id: 'block-2',
      type: 'paragraph',
      text:
        code === 'am'
          ? `ለ"${query}" ምንም የድረ-ገጽ ውጤቶች አልተገኙም። የበይነመረብ ግንኙነትዎን ያረጋግጡ ወይም ሙሉ የድረ-ገጽ አድራሻ ያስገቡ (ለምሳሌ am.wikipedia.org)።`
          : code === 'om'
          ? `"${query}"f bu'aan weebii hin argamne. Walqunnamtii intarneetii kee mirkaneessi ykn teessoo guutuu galchi (fkn om.wikipedia.org).`
          : `No instant web results were returned for "${query}". Check your internet connection or enter a full website address such as en.wikipedia.org.`,
      sectionTitle: headingText,
      links: [],
    });
  } else {
    normalizedResults.forEach((res) => {
      const spokenLine =
        code === 'am'
          ? `ውጤት ${res.index}፦ ${res.title} (${res.displayHost})። ${res.snippet || ''}`
          : code === 'om'
          ? `Bu'aa ${res.index}: ${res.title} (${res.displayHost}). ${res.snippet || ''}`
          : `Result ${res.index}: ${res.title} (${res.displayHost}). ${res.snippet || ''}`;
      blocks.push({
        id: `block-res-${res.index}`,
        type: 'paragraph',
        text: spokenLine.trim(),
        sectionTitle: headingText,
        links: [{ text: res.title, href: res.url }],
        searchResult: res,
      });
    });
  }

  return {
    url: `navi://search?q=${encodeURIComponent(query)}`,
    title: code === 'am' ? `ፍለጋ፦ ${query}` : code === 'om' ? `Barbaacha: ${query}` : `Search: ${query}`,
    siteName: code === 'am' ? 'የNavi ድረ-ገጽ ፍለጋ' : code === 'om' ? 'Barbaacha Weebii Navi' : 'Navi Web Search',
    byline:
      code === 'am'
        ? `ለ"${query}" ${normalizedResults.length} ተደራሽ ውጤቶች`
        : code === 'om'
        ? `Bu'aawwan dhaqqabamoo ${normalizedResults.length} "${query}"f`
        : `${normalizedResults.length} accessible web results for "${query}"`,
    isSecure: true,
    isSearchPage: true,
    searchQuery: query,
    searchResults: normalizedResults,
    relatedSuggestions: Array.isArray(relatedSuggestions) ? relatedSuggestions : [],
    headings: [{ id: 'heading-1', level: 2, text: headingText, blockIndex: 0 }],
    landmarks: [{ role: 'main', label: headingText }],
    images: [],
    icons: [],
    buttons: [],
    forms: [],
    links: normalizedResults.map((r) => ({ index: r.index, text: r.title, href: r.url, region: r.displayHost || 'Main content' })),
    siteOverview: {
      summaryLine: `${headingText}. ${normalizedResults.length} results.`,
      inventoryLine: `${normalizedResults.length} clickable result links ready to open inside Navi.`,
      spokenBriefing:
        code === 'am'
          ? `ለ${query} ${normalizedResults.length} ውጤቶች ተገኝተዋል። ውጤቶችን ለመስማት "ውጤቶችን አንብብ" ወይም ለመክፈት "ውጤት 1 ክፈት" ይበሉ።`
          : code === 'om'
          ? `${query}f bu'aawwan ${normalizedResults.length} argamaniiru. Dhaggeeffachuuf "bu'aawwan dubbisi" ykn banuuf "bu'aa 1 bani" jedhi.`
          : `Search results for ${query}. Found ${normalizedResults.length} websites. Say "read results" to hear titles, URLs, and descriptions, or say "open result 1" to browse inside Navi.`,
    },
    blocks,
    get speakableBlocks() {
      return this.blocks.filter((b) => b.type === 'paragraph');
    },
  };
}

export function buildYouTubeSearchPage(query, videos = [], lang = 'en') {
  const code = normalizeAppLanguage(lang);
  const headingText =
    code === 'am'
      ? `ለ"${query}" የYouTube ቪዲዮዎች`
      : code === 'om'
      ? `Viidiyoowwan YouTube "${query}"f`
      : `YouTube videos for "${query}"`;

  const blocks = [
    {
      id: 'block-1',
      headingId: 'heading-1',
      type: 'heading',
      level: 2,
      text: headingText,
      sectionTitle: headingText,
    },
  ];

  if (videos.length === 0) {
    blocks.push({
      id: 'block-2',
      type: 'paragraph',
      text:
        code === 'am'
          ? `ለ"${query}" ምንም የYouTube ቪዲዮዎች አልተገኙም። ሌላ ቃል ይሞክሩ ወይም youtube.com ን ይክፈቱ።`
          : code === 'om'
          ? `"${query}"f viidiyoon YouTube hin argamne. Jecha biraa yaali ykn youtube.com bani.`
          : `No YouTube videos were returned for "${query}". Try another search phrase or open youtube.com directly.`,
      sectionTitle: headingText,
      links: [],
    });
  } else {
    videos.forEach((v, idx) => {
      blocks.push({
        id: `block-yt-${idx + 1}`,
        type: 'paragraph',
        text: `Video ${idx + 1}: ${v.title} — ${v.channel} (${v.duration}${v.views ? ', ' + v.views : ''}). ${v.snippet || ''}`,
        sectionTitle: headingText,
        links: [{ text: `${idx + 1}. ${v.title}`, href: v.url }],
        youtubeVideo: v,
      });
    });
  }

  return {
    url: `navi://youtube-search?q=${encodeURIComponent(query)}`,
    title: `YouTube: ${query}`,
    siteName: 'Navi YouTube Search',
    byline: `${videos.length} YouTube results for "${query}"`,
    isSecure: true,
    isYouTubeSearch: true,
    socialPlatform: 'youtube',
    searchQuery: query,
    youtubeVideos: videos,
    headings: [{ id: 'heading-1', level: 2, text: headingText, blockIndex: 0 }],
    landmarks: [{ role: 'main', label: headingText }],
    images: [],
    icons: [],
    buttons: [],
    forms: [],
    links: videos.map((v, idx) => ({ index: idx + 1, text: v.title, href: v.url, region: 'YouTube Results' })),
    blocks,
    siteOverview: {
      summaryLine: `${headingText}. ${videos.length} videos.`,
      inventoryLine: `Say "open video 1" or select any video to open.`,
      spokenBriefing:
        code === 'am'
          ? `ለ${query} ${videos.length} የYouTube ቪዲዮዎች ተገኝተዋል።`
          : code === 'om'
          ? `${query}f viidiyoowwan YouTube ${videos.length} argamaniiru.`
          : `YouTube search results for ${query}. Found ${videos.length} videos. Say open video followed by the number to play.`,
    },
    get speakableBlocks() {
      return this.blocks.filter((b) => b.type === 'paragraph');
    },
  };
}
