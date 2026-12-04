/**
 * Local-first Multilingual Accessibility AI & Voice Command NLU Engine.
 * Supports English (en), Amharic (am / አማርኛ), and Afaan Oromo (om / Afaan Oromoo).
 * Works completely offline/without API keys, with optional external LLM hook.
 */

import { normalizeAppLanguage } from './i18n.js';

const STOP_WORDS = new Set([
  // English
  'the', 'is', 'at', 'which', 'on', 'a', 'an', 'and', 'or', 'but', 'in', 'with',
  'to', 'of', 'for', 'from', 'by', 'as', 'that', 'this', 'these', 'those', 'it',
  'its', 'are', 'was', 'were', 'be', 'been', 'being', 'have', 'has', 'had', 'do',
  'does', 'did', 'can', 'could', 'will', 'would', 'should', 'may', 'might', 'what',
  'how', 'why', 'when', 'where', 'who', 'about', 'into', 'through', 'during', 'more',
  'most', 'some', 'such', 'than', 'too', 'very', 'just', 'not', 'only', 'also',
  // Amharic (አማርኛ)
  'ነው', 'ናቸው', 'ነበር', 'ነበሩ', 'ይህ', 'ይህን', 'ያ', 'እነዚህ', 'እና', 'ወይም', 'ግን', 'ነገር',
  'ላይ', 'ውስጥ', 'ወደ', 'ስለ', 'እንደ', 'ጋር', 'ብቻ', 'ደግሞ', 'ሁሉ', 'በጣም', 'ምን', 'እንዴት',
  'መቼ', 'የት', 'ማን', 'ለምን', 'አለ', 'አሉ', 'የለም', 'ሆኖ', 'ሆነ', 'ሲሆን', 'ከሆነ', 'በላይ',
  'በታች', 'ይችላል', 'ይችላሉ', 'እዚህ', 'እዚያ', 'በ', 'ለ', 'ከ', 'የ',
  // Afaan Oromo (Afaan Oromoo)
  'kan', 'kun', 'sun', 'isa', 'ishee', 'isaan', 'ani', 'ati', 'nuti', 'isin', 'ykn', 'garuu',
  'akka', 'irra', 'keessa', 'irratti', 'keessatti', 'gara', 'irraa', 'waliin', 'qofa', 'akkasumas',
  'hunda', 'baay\'ee', 'maal', 'akkam', 'yoom', 'eessa', 'eenyu', 'maaliif', 'jira', 'jiru',
  'miti', 'dha', 'ture', 'turan', 'ta\'e', 'ta\'a', 'danda\'a', 'danda\'u', 'waa\'ee', 'tokko',
  'kana', 'sana', 'itti', 'irraan', 'booda', 'dura', 'yeroo',
]);

function hasEthiopic(text) {
  return /[\u1200-\u137F]/.test(text || '');
}

function tokenize(text) {
  return (text || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s'-]/gu, ' ')
    .split(/\s+/)
    .map((w) => w.replace(/^['-]+|['-]+$/g, ''))
    .filter((w) => {
      if (!w || STOP_WORDS.has(w)) return false;
      const minLen = hasEthiopic(w) ? 2 : 3;
      return w.length >= minLen;
    });
}

function splitSentences(text) {
  return (text || '')
    .split(/(?<=[.!?።፧])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= (hasEthiopic(s) ? 12 : 25));
}

function normalizeVoiceText(raw) {
  return (raw || '')
    .trim()
    .toLowerCase()
    .replace(/[።፧፣፤.!?]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseLocalizedNumber(token) {
  if (!token) return NaN;
  const cleaned = token.trim().toLowerCase();
  if (/^\d+$/.test(cleaned)) return Number(cleaned);
  const map = {
    one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
    አንድ: 1, ሁለት: 2, ሶስት: 3, ሦስት: 3, አራት: 4, አምስት: 5, ስድስት: 6, ሰባት: 7, ስምንት: 8, ዘጠኝ: 9, አስር: 10,
    tokko: 1, lama: 2, sadii: 3, afur: 4, shan: 5, jaha: 6, torba: 7, saddeet: 8, sagal: 9, kudhan: 10,
  };
  return map[cleaned] ?? NaN;
}

/**
 * Extractive page summary returning up to 3 concise bullet points.
 */
export function summarizePage(page, lang = 'en') {
  const code = normalizeAppLanguage(lang);
  if (!page) {
    if (code === 'am') return ['እስካሁን ምንም ድረ-ገጽ አልተጫነም።'];
    if (code === 'om') return ['Ammatti fuulli weebii homtuu hin fe\'amne.'];
    return ['No webpage is loaded yet.'];
  }
  const paras = (page.blocks || []).filter((b) => b.type === 'paragraph' || b.type === 'quote');
  if (paras.length === 0) {
    if (page.byline) return [page.byline];
    if (code === 'am') return [`${page.title} ተጭኗል። ገጹ በይነተገናኝ ስክሪፕቶችን የሚፈልግ ከሆነ ወደ ቀጥታ ድረ-ገጽ እይታ ይቀይሩ።`];
    if (code === 'om') return [`${page.title} banameera. Yoo fuulli kun iskiriiptii barbaade gara Weebii Kallattiitti jijjiiri.`];
    return [`Loaded ${page.title}. Switch to Live Web View if this site requires interactive scripts.`];
  }

  const allTokens = [];
  const sentences = [];
  paras.forEach((p, idx) => {
    for (const s of splitSentences(p.text)) {
      const tokens = tokenize(s);
      allTokens.push(...tokens);
      sentences.push({ text: s, tokens, idx, section: p.sectionTitle });
    }
  });

  if (sentences.length === 0) {
    return paras.slice(0, 3).map((p) => p.text);
  }

  const freq = new Map();
  for (const t of allTokens) {
    freq.set(t, (freq.get(t) || 0) + 1);
  }

  const scored = sentences.map((s, order) => {
    let score = s.tokens.reduce((acc, t) => acc + (freq.get(t) || 0), 0) / Math.max(4, s.tokens.length);
    if (order < 3) score *= 1.3;
    if (s.text.length > 180) score *= 0.85;
    return { ...s, score, order };
  });

  scored.sort((a, b) => b.score - a.score);

  const chosen = [];
  for (const item of scored) {
    if (chosen.length >= 3) break;
    const isDuplicate = chosen.some((c) => {
      const overlap = item.tokens.filter((t) => c.tokens.includes(t)).length;
      return overlap / Math.max(1, Math.min(item.tokens.length, c.tokens.length)) > 0.55;
    });
    if (!isDuplicate) chosen.push(item);
  }

  chosen.sort((a, b) => a.order - b.order);
  return chosen.map((c) => c.text);
}

/**
 * Plain-language simplification of the current page or active paragraph.
 */
export function explainSimply(page, activeParagraphText = '', lang = 'en') {
  const code = normalizeAppLanguage(lang);
  const bullets = summarizePage(page, code);
  const lead = activeParagraphText
    ? splitSentences(activeParagraphText)[0] || activeParagraphText
    : bullets[0] || '';

  const concise = bullets
    .slice(0, 2)
    .map((b) => b.replace(/\([^)]*\)/g, '').replace(/\s+/g, ' ').trim())
    .join(' ');

  if (!concise && !lead) {
    if (code === 'am') return `የዚህ ገጽ ርዕስ "${page?.title || 'ያልታወቀ'}" ነው። ክፍሎቹን ለማሰስ ቀጣይ ርዕስ ወይም ገጹን አንብብ ይጠቀሙ።`;
    if (code === 'om') return `Mata dureen fuula kanaa "${page?.title || 'Hin beekamne'}" dha. Kutaalee ilaaluuf Mata duree itti aanu ykn Fuula dubbisi fayyadami.`;
    return `This page is titled "${page?.title || 'Unknown'}". Use Next heading or Read page to explore its sections.`;
  }

  if (code === 'am') return `በቀላል አማርኛ፦ ${concise || lead}`;
  if (code === 'om') return `Jechoota salphaadhaan: ${concise || lead}`;
  return `In simple words: ${concise || lead}`;
}

/**
 * Extract key terms and contextual explanations from page text (English, Amharic, Afaan Oromo).
 */
export function extractKeyTerms(page, lang = 'en') {
  const code = normalizeAppLanguage(lang);
  const paras = (page?.blocks || []).filter((b) => b.type === 'paragraph' || b.type === 'list');
  const text = paras.map((p) => p.text).join(' ');
  const tokens = tokenize(text);
  const counts = new Map();
  for (const t of tokens) {
    counts.set(t, (counts.get(t) || 0) + 1);
  }

  const topWords = [...counts.entries()]
    .filter(([word, count]) => count >= 2 && word.length >= (hasEthiopic(word) ? 2 : 5))
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([word]) => word);

  if (topWords.length === 0) {
    if (code === 'am') return 'በዚህ ገጽ ላይ ተደጋጋሚ ቁልፍ ቃላት አልተገኙም።';
    if (code === 'om') return 'Fuula kana irratti jechoonni ijoo irra deddeebi\'an hin argamne.';
    return 'No repeated technical terms detected on this page.';
  }

  const defaultDesc =
    code === 'am'
      ? 'በዚህ ገጽ ላይ የተሸፈነ ዋና ርዕሰ ጉዳይ።'
      : code === 'om'
      ? 'Mata duree ijoo fuula kana irratti ibsame.'
      : 'Key topic covered on this page.';

  const lines = topWords.map((word) => {
    const matchPara = paras.find((p) => p.text.toLowerCase().includes(word));
    const firstSentence = matchPara ? splitSentences(matchPara.text).find((s) => s.toLowerCase().includes(word)) : '';
    const snippet = firstSentence ? firstSentence.slice(0, 120) : '';
    const formattedWord = hasEthiopic(word) ? word : word.charAt(0).toUpperCase() + word.slice(1);
    return `• ${formattedWord}: ${snippet || defaultDesc}`;
  });

  return lines.join('\n');
}

/**
 * Question-answering grounded strictly in the loaded webpage's blocks.
 */
export function answerQuestion(page, question, lang = 'en') {
  const code = normalizeAppLanguage(lang);
  const q = (question || '').trim();
  if (!q) {
    if (code === 'am') return { answer: 'እባክዎ ስለዚህ ገጽ ጥያቄ ያስገቡ ወይም ይናገሩ።', citation: '' };
    if (code === 'om') return { answer: 'Maaloo waa\'ee fuula kanaa gaaffii galchi ykn dubbadhu.', citation: '' };
    return { answer: 'Please enter or speak a question about this page.', citation: '' };
  }

  if (/heading|outline|section|structure|ርዕስ|ርዕሶች|ክፍሎች|mata duree|qabiyyee|kutaa/i.test(q)) {
    const hs = page?.headings || [];
    if (hs.length === 0) {
      if (code === 'am') return { answer: 'ይህ ገጽ ምንም የክፍል ርዕሶች የሉትም።', citation: 'የመዋቅር ፍተሻ' };
      if (code === 'om') return { answer: 'Fuulli kun mata dureewwan kutaa hin qabu.', citation: 'Sakatta\'a caasaa' };
      return { answer: 'This page has no section headings marked up.', citation: 'Structure scan' };
    }
    const listStr = hs.map((h, i) => `${i + 1}. ${h.text}`).join('; ');
    if (code === 'am') return { answer: `በዚህ ገጽ ላይ ያሉ ርዕሶች፦ ${listStr}።`, citation: `${hs.length} ርዕሶች` };
    if (code === 'om') return { answer: `Mata dureewwan fuula kanaa: ${listStr}.`, citation: `Mata duree ${hs.length}` };
    return { answer: `Headings on this page: ${listStr}.`, citation: `${hs.length} headings` };
  }

  if (/summarize|summary|tl;?dr|አጠቃልል|ማጠቃለያ|cuunfi|cuunfaa/i.test(q)) {
    return {
      answer: summarizePage(page, code).join(' '),
      citation: code === 'am' ? 'የገጽ ማጠቃለያ' : code === 'om' ? 'Cuunfaa fuulaa' : 'Page summary',
    };
  }

  if (/image|picture|photo|figure|icon|ምስል|ምስሎች|ፎቶ|አዶ|suuraa|suuraawwan|mallattoo/i.test(q)) {
    return {
      answer: buildElementDirectorySpeech(page, 'images', code),
      citation:
        code === 'am'
          ? `${page?.images?.length || 0} ምስሎች፣ ${page?.icons?.length || 0} አዶዎች`
          : code === 'om'
          ? `Suuraa ${page?.images?.length || 0}, mallattoo ${page?.icons?.length || 0}`
          : `${page?.images?.length || 0} images, ${page?.icons?.length || 0} icons`,
    };
  }

  if (/button|control|action|አዝራር|አዝራሮች|መቆጣጠሪያ|qabduu|qabduuwwan/i.test(q)) {
    return {
      answer: buildElementDirectorySpeech(page, 'buttons', code),
      citation:
        code === 'am'
          ? `${page?.buttons?.length || 0} አዝራሮች`
          : code === 'om'
          ? `Qabduu ${page?.buttons?.length || 0}`
          : `${page?.buttons?.length || 0} buttons`,
    };
  }

  if (/link|subpage|menu|pages|አገናኝ|አገናኞች|ገጾች|hidhaa|hidhaawwan/i.test(q)) {
    return {
      answer: buildElementDirectorySpeech(page, 'links', code),
      citation:
        code === 'am'
          ? `${page?.links?.length || 0} አገናኞች`
          : code === 'om'
          ? `Hidhaa ${page?.links?.length || 0}`
          : `${page?.links?.length || 0} links`,
    };
  }

  if (/what is this (?:website|site|page) about|overview|contents|አጠቃላይ|ይህ ገጽ ስለ ምንድን|ibsa waliigalaa|waa'ee maalii/i.test(q)) {
    return {
      answer: buildElementDirectorySpeech(page, 'overview', code),
      citation: code === 'am' ? 'የድረ-ገጹ አጠቃላይ እይታ' : code === 'om' ? 'Ibsa waliigalaa' : 'Website overview',
    };
  }

  const qTokens = tokenize(q);
  const paras = (page?.blocks || []).filter((b) => b.type === 'paragraph' || b.type === 'quote' || b.type === 'list');
  if (paras.length === 0) {
    if (code === 'am') {
      return {
        answer: `በ${page?.title || 'ዚህ ገጽ'} ላይ ዝርዝር ጽሑፍ አልተገኘም። በይነተገናኝ ገጽ ከሆነ ወደ ቀጥታ ድረ-ገጽ እይታ ይቀይሩ።`,
        citation: 'የንባብ ሁኔታ',
      };
    }
    if (code === 'om') {
      return {
        answer: `Fuula ${page?.title || 'kana'} irratti barreeffamni bal'aan hin argamne. Yoo appii socho'aa ta'e gara Weebii Kallattiitti jijjiiri.`,
        citation: 'Haala dubbisaa',
      };
    }
    return {
      answer: `I could not find detailed article text on ${page?.title || 'this page'}. Try switching to Live Web View if it is an interactive app.`,
      citation: 'Reader status',
    };
  }

  let best = null;
  let bestScore = 0;

  for (const p of paras) {
    for (const sentence of splitSentences(p.text)) {
      const sTokens = tokenize(sentence);
      let score = 0;
      for (const qt of qTokens) {
        const prefixLen = hasEthiopic(qt) ? 2 : 4;
        if (sTokens.includes(qt)) score += 2;
        else if (qt.length >= prefixLen && sTokens.some((st) => st.startsWith(qt.slice(0, prefixLen)))) score += 1;
      }
      if (score > bestScore) {
        bestScore = score;
        best = { sentence, section: p.sectionTitle || (code === 'am' ? 'ጽሑፍ' : code === 'om' ? 'Barruu' : 'Article') };
      }
    }
  }

  if (!best || bestScore === 0) {
    const fallback = summarizePage(page, code)[0] || paras[0].text;
    if (code === 'am') {
      return {
        answer: `ለ"${q}" ትክክለኛ ተዛማጅ አልተገኘም፣ ሆኖም ዋናው ርዕሰ ጉዳይ እንዲህ ይላል፦ ${fallback}`,
        citation: 'ቅርብ አውድ',
      };
    }
    if (code === 'om') {
      return {
        answer: `"${q}"f deebiin kallattiin hin argamne, garuu matadureen ijoon akkana jedha: ${fallback}`,
        citation: 'Haala dhiyoo',
      };
    }
    return {
      answer: `No exact match for "${q}" was found, but the main topic states: ${fallback}`,
      citation: 'Closest context',
    };
  }

  const fromLabel = code === 'am' ? `ከ ${best.section}` : code === 'om' ? `${best.section} irraa` : `From ${best.section}`;
  return {
    answer: best.sentence,
    citation: fromLabel,
  };
}

/**
 * Generates clear spoken directories of everything analyzed on the current webpage.
 */
export function buildElementDirectorySpeech(page, kind = 'overview', lang = 'en') {
  const code = normalizeAppLanguage(lang);
  if (!page) {
    if (code === 'am') return 'እስካሁን ምንም ድረ-ገጽ አልተጫነም።';
    if (code === 'om') return 'Ammatti fuulli weebii homtuu hin fe\'amne.';
    return 'No webpage is loaded yet.';
  }

  if (kind === 'overview') {
    const ov = page.siteOverview;
    if (ov?.spokenBriefing) return ov.spokenBriefing;
    return `${page.title}. ${summarizePage(page, code).join(' ')}`;
  }

  if (kind === 'buttons') {
    const btns = page.buttons || [];
    if (btns.length === 0) {
      if (code === 'am') return 'በዚህ ገጽ ላይ ምንም አዝራሮች አልተገኙም።';
      if (code === 'om') return 'Fuula kana irratti qabduuwwan hin argamne.';
      return 'No buttons or interactive controls were found on this page.';
    }
    if (code === 'am') {
      const list = btns.slice(0, 15).map((b, i) => `አዝራር ${i + 1}፦ ${b.label}`).join('። ');
      return `${btns.length} አዝራሮች ተገኝተዋል። ${list}። ለመጫን ጠቅ አድርግ እና የአዝራሩን ስም ወይም ቁጥር ይናገሩ።`;
    }
    if (code === 'om') {
      const list = btns.slice(0, 15).map((b, i) => `Qabduu ${i + 1}: ${b.label}`).join('. ');
      return `Qabduuwwan ${btns.length} argamaniiru. ${list}. Tuquuf maqaa ykn lakkoofsa qabduu dubbadhu.`;
    }
    const list = btns.slice(0, 15).map((b, i) => `Button ${i + 1}: ${b.label} in ${b.region}`).join('. ');
    return `Found ${btns.length} buttons. ${list}. Say click followed by a button name or number to activate it.`;
  }

  if (kind === 'links') {
    const links = page.links || [];
    if (links.length === 0) {
      if (code === 'am') return 'በዚህ ገጽ ላይ ምንም አገናኞች አልተገኙም።';
      if (code === 'om') return 'Fuula kana irratti hidhaawwan hin argamne.';
      return 'No page links were found on this page.';
    }
    if (code === 'am') {
      const list = links.slice(0, 15).map((l, i) => `አገናኝ ${i + 1}፦ ${l.text}`).join('። ');
      return `${links.length} አገናኞች ተገኝተዋል። ${list}። ለመክፈት ክፈት እና የአገናኙን ርዕስ ወይም ቁጥር ይናገሩ።`;
    }
    if (code === 'om') {
      const list = links.slice(0, 15).map((l, i) => `Hidhaa ${i + 1}: ${l.text}`).join('. ');
      return `Hidhaawwan ${links.length} argamaniiru. ${list}. Banuuf maqaa ykn lakkoofsa hidhaa dubbadhu.`;
    }
    const list = links.slice(0, 15).map((l, i) => `Link ${i + 1}: ${l.text}`).join('. ');
    return `Found ${links.length} links. ${list}. Say open followed by any link title or number to open that page.`;
  }

  if (kind === 'images') {
    const imgs = page.images || [];
    const icons = page.icons || [];
    if (code === 'am') {
      const imgText =
        imgs.length > 0
          ? imgs.slice(0, 8).map((img, i) => `ምስል ${i + 1}፦ ${img.aiDescription}`).join(' ')
          : 'ምንም የይዘት ምስሎች አልተገኙም።';
      const iconText =
        icons.length > 0
          ? ` የተገኙ አዶዎች (${icons.length})፦ ${icons.slice(0, 12).map((ic) => `${ic.label}`).join('፣ ')}።`
          : ' ምንም አዶዎች አልተገኙም።';
      return `${imgText}${iconText}`;
    }
    if (code === 'om') {
      const imgText =
        imgs.length > 0
          ? imgs.slice(0, 8).map((img, i) => `Suuraa ${i + 1}: ${img.aiDescription}`).join(' ')
          : 'Suuraan qabiyyee hin argamne.';
      const iconText =
        icons.length > 0
          ? ` Mallattoolee argaman (${icons.length}): ${icons.slice(0, 12).map((ic) => `${ic.label}`).join(', ')}.`
          : ' Mallattoon hin argamne.';
      return `${imgText}${iconText}`;
    }
    const imgText =
      imgs.length > 0
        ? imgs.slice(0, 8).map((img, i) => `Image ${i + 1}: ${img.aiDescription}`).join(' ')
        : 'No content images found.';
    const iconText =
      icons.length > 0
        ? ` Icons detected (${icons.length}): ${icons.slice(0, 12).map((ic) => `${ic.label} in ${ic.region}`).join(', ')}.`
        : ' No UI icons detected.';
    return `${imgText}${iconText}`;
  }

  if (kind === 'forms') {
    const forms = page.forms || [];
    if (forms.length === 0) {
      if (code === 'am') return 'በዚህ ገጽ ላይ የፍለጋ ሳጥኖች ወይም ቅጾች አልተገኙም።';
      if (code === 'om') return 'Fuula kana irratti saanduqni barbaachaa ykn unkaan hin argamne.';
      return 'No search boxes or input forms were found on this page.';
    }
    return forms
      .map((f, i) => {
        const fields = f.inputs.map((inp) => inp.label).join(', ');
        if (code === 'am') return `ቅጽ ${i + 1}: ${fields}`;
        if (code === 'om') return `Unka ${i + 1}: ${fields}`;
        return `Form ${i + 1} (${f.isSearch ? 'Search' : 'Input'} in ${f.region}): ${fields}`;
      })
      .join('. ');
  }

  if (kind === 'everything') {
    const parts = [
      buildElementDirectorySpeech(page, 'overview', code),
      summarizePage(page, code).join(' '),
      buildElementDirectorySpeech(page, 'buttons', code),
      buildElementDirectorySpeech(page, 'links', code),
      buildElementDirectorySpeech(page, 'images', code),
    ];
    return parts.join(' ');
  }

  return buildElementDirectorySpeech(page, 'overview', code);
}

/**
 * Formats search results (titles, website URLs/domains, and descriptions)
 * clearly for blind and visually impaired users in en, am, or om.
 */
export function buildSearchResultsSpeech(page, lang = 'en', specificIndex = null) {
  const code = normalizeAppLanguage(lang);
  const results = page?.searchResults || [];
  if (results.length === 0) {
    if (code === 'am') return 'በዚህ ገጽ ላይ ምንም የፍለጋ ውጤቶች የሉም።';
    if (code === 'om') return 'Fuula kana irratti bu\'aan barbaachaa hin jiru.';
    return 'There are no search results on this page.';
  }

  const formatOne = (r, idx) => {
    const num = r.index || idx + 1;
    const host = r.displayHost || r.url;
    const desc = r.snippet ? ` ${r.snippet}` : '';
    if (code === 'am') return `ውጤት ${num}፦ ${r.title}። ድረ-ገጽ፦ ${host}።${desc}`;
    if (code === 'om') return `Bu'aa ${num}: ${r.title}. Weebsaayitii: ${host}.${desc}`;
    return `Result ${num}: ${r.title}. Website: ${host}.${desc}`;
  };

  if (typeof specificIndex === 'number' && specificIndex >= 0 && specificIndex < results.length) {
    return formatOne(results[specificIndex], specificIndex);
  }

  const list = results.slice(0, 8).map((r, i) => formatOne(r, i)).join(' ');
  if (code === 'am') {
    return `ለ${page.searchQuery || ''} ${results.length} የፍለጋ ውጤቶች። ${list} ለመክፈት ውጤት እና ቁጥሩን ይናገሩ።`;
  }
  if (code === 'om') {
    return `${page.searchQuery || ''}f bu'aawwan ${results.length}. ${list} Banuuf bu'aa fi lakkoofsa dubbadhu.`;
  }
  return `Found ${results.length} search results for ${page.searchQuery || 'your query'}. ${list} Say open result followed by a number to browse it inside Navi.`;
}

function scoreMatch(candidateText, queryText) {
  const cand = (candidateText || '').toLowerCase().trim();
  const q = (queryText || '').toLowerCase().trim();
  if (!cand || !q) return 0;
  if (cand === q) return 100;
  if (cand.startsWith(q)) return 88;
  if (cand.includes(q)) return 74;

  const qTokens = tokenize(q);
  const cTokens = tokenize(cand);
  if (qTokens.length === 0 || cTokens.length === 0) return 0;
  const hits = qTokens.filter((qt) => cTokens.some((ct) => ct === qt || ct.startsWith(qt))).length;
  return hits > 0 ? Math.round((hits / qTokens.length) * 65) : 0;
}

/**
 * Matches a spoken target ("open ecology", "open link 2", "አገናኝ 1", "hidhaa 1")
 * against links, buttons, and headings on the currently opened website.
 */
export function matchPageElement(page, rawTarget) {
  if (!page || !rawTarget) return null;
  const q = rawTarget.trim().toLowerCase();

  const linkNum = q.match(/^(?:link|page|result|video|post|አገናኝ|ሊንክ|ገጽ|ውጤት|ቪዲዮ|hidhaa|fuula|bu'aa|viidiyoo)\s*#?(\d+)$/u);
  if (linkNum) {
    const item = page.links?.[Number(linkNum[1]) - 1];
    if (item) return { kind: 'link', item, score: 100 };
  }
  if (page.isSearchPage && /^\d+$/.test(q)) {
    const item = page.links?.[Number(q) - 1];
    if (item) return { kind: 'link', item, score: 100 };
  }

  const btnNum = q.match(/^(?:button|control|አዝራር|መቆጣጠሪያ|qabduu)\s*#?(\d+)$/u);
  if (btnNum) {
    const item = page.buttons?.[Number(btnNum[1]) - 1];
    if (item) return { kind: 'button', item, score: 100 };
  }

  const headNum = q.match(/^(?:heading|section|ርዕስ|ክፍል|mata duree|kutaa)\s*#?(\d+)$/u);
  if (headNum) {
    const item = page.headings?.[Number(headNum[1]) - 1];
    if (item) return { kind: 'heading', item, score: 100 };
  }

  let best = null;
  for (const link of page.links || []) {
    const score = scoreMatch(link.text, q);
    if (score >= 35 && (!best || score > best.score)) {
      best = { kind: 'link', item: link, score };
    }
  }
  for (const btn of page.buttons || []) {
    const score = scoreMatch(btn.label, q);
    if (score >= 35 && (!best || score > best.score)) {
      best = { kind: 'button', item: btn, score };
    }
  }
  for (const heading of page.headings || []) {
    const score = scoreMatch(heading.text, q);
    if (score >= 45 && (!best || score > best.score)) {
      best = { kind: 'heading', item: heading, score };
    }
  }

  return best;
}

/**
 * Multilingual Voice Command NLU parser for hands-free browser control.
 * Supports English, Amharic (አማርኛ), and Afaan Oromo (Afaan Oromoo).
 */
export function parseVoiceCommand(transcript) {
  const raw = (transcript || '').trim();
  const text = normalizeVoiceText(raw);

  if (!text) return { intent: 'unknown', raw };

  // Language switching (works in any active language)
  if (
    /^(?:(?:switch|change)(?: language)? to |use |set language(?: to)? )?(?:amharic|amharic language)$/.test(text) ||
    /^(?:(?:ቋንቋ(?:ውን)? )?(?:ወደ )?አማርኛ(?: ቀይር| ተናገር| አድርግ)?|አማርኛ ቋንቋ)$/.test(text) ||
    /^(?:(?:afaan )?(?:gara )?amaariffa(?:atti|tti)?(?: jijjiiri| fayyadami)?|amaariffa)$/.test(text)
  ) {
    return { intent: 'switch_language', language: 'am' };
  }
  if (
    /^(?:(?:switch|change)(?: language)? to |use |set language(?: to)? )?(?:afaan oromo|afaan oromoo|oromo|oromo language|oromiffa)$/.test(text) ||
    /^(?:(?:ቋንቋ(?:ውን)? )?(?:ወደ )?(?:አፋን )?ኦሮም(?:ኛ|ኛ ቋንቋ|ኛ ቀይር|ኛ ተናገር|ኦ|ኦ ቀይር))$/.test(text) ||
    /^(?:(?:gara )?afaan oromoo?(?:tti)?(?: jijjiiri| fayyadami)?|oromiffa)$/.test(text)
  ) {
    return { intent: 'switch_language', language: 'om' };
  }
  if (
    /^(?:(?:switch|change)(?: language)? to |use |set language(?: to)? )?(?:english|english language)$/.test(text) ||
    /^(?:(?:ቋንቋ(?:ውን)? )?(?:ወደ )?እንግሊዝኛ(?: ቀይር| ተናገር| አድርግ)?)$/.test(text) ||
    /^(?:(?:afaan )?(?:gara )?ingiliffa(?:atti|tti)?(?: jijjiiri| fayyadami)?|ingiliffa)$/.test(text)
  ) {
    return { intent: 'switch_language', language: 'en' };
  }

  // Navigation history & home
  if (/^(go back|back|previous page|ወደ ኋላ|ተመለስ|ቀዳሚ ገጽ|duubatti|duubatti deebi'i|fuula darbe)$/.test(text)) {
    return { intent: 'back' };
  }
  if (/^(go forward|forward|next page|ወደ ፊት|ቀጣይ ገጽ|fuulduratti|fuulduratti deemi|fuula itti aanu)$/.test(text)) {
    return { intent: 'forward' };
  }
  if (/^(reload|refresh|reload page|refresh page|አድስ|ገጹን አድስ|haaromsi|fuula haaromsi)$/.test(text)) {
    return { intent: 'reload' };
  }
  if (/^(go home|home|open home|start page|መነሻ|ወደ መነሻ|መነሻ ገጽ|መነሻ ክፈት|fuula jalqabaa|mana|gara manaatti)$/.test(text)) {
    return { intent: 'navigate', target: 'navi://home' };
  }

  // Tabs
  if (/^(new tab|open new tab|create tab|አዲስ ትር|አዲስ ትር ክፈት|taba haaraa|taba haaraa bani)$/.test(text)) {
    return { intent: 'new_tab' };
  }
  if (/^(close tab|close this tab|ትር ዝጋ|ይህን ትር ዝጋ|taba cufi|taba kana cufi)$/.test(text)) {
    return { intent: 'close_tab' };
  }
  if (/^(next tab|switch tab|ቀጣይ ትር|ትር ቀይር|taba itti aanu|taba jijjiiri)$/.test(text)) {
    return { intent: 'next_tab' };
  }
  const tabNumMatch = text.match(/^(?:(?:switch to |open )?tab|(?:ወደ )?ትር|taba)\s+(\S+)$/);
  if (tabNumMatch) {
    const idx = parseLocalizedNumber(tabNumMatch[1]);
    if (!Number.isNaN(idx) && idx >= 1) {
      return { intent: 'switch_tab', index: idx - 1 };
    }
  }

  // Speech playback & speed
  if (/^(read|read page|play|start reading|resume|resume reading|አንብብ|ገጹን አንብብ|ንባብ ጀምር|ንባብ ቀጥል|dubbisi|fuula dubbisi|dubbisuu jalqabi|dubbisuu itti fufi)$/.test(text)) {
    return { intent: 'speech_play' };
  }
  if (/^(pause|pause reading|ንባብ አቁም|ለጊዜው አቁም|dubbisuu dhaabi|boqochiisi)$/.test(text)) {
    return { intent: 'speech_pause' };
  }
  if (/^(stop|stop reading|be quiet|mute speech|አቁም|ንባብ ዝጋ|ዝም በል|dhaabi|callisi|sagalee dhaabi)$/.test(text)) {
    return { intent: 'speech_stop' };
  }
  if (/^(faster|speed up|increase speed|ፍጠን|ፍጥነት ጨምር|በፍጥነት አንብብ|ariifadhu|saffisa dabali)$/.test(text)) {
    return { intent: 'speech_faster' };
  }
  if (/^(slower|slow down|decrease speed|ቀንስ|ፍጥነት ቀንስ|በዝግታ አንብብ|suuta jedhi|saffisa hir'isi)$/.test(text)) {
    return { intent: 'speech_slower' };
  }

  // Paragraph & heading navigation
  if (/^(next paragraph|skip paragraph|next|ቀጣይ አንቀጽ|ቀጣይ|keewwata itti aanu|kan itti aanu)$/.test(text)) {
    return { intent: 'next_paragraph' };
  }
  if (/^(previous paragraph|prev paragraph|last paragraph|ቀዳሚ አንቀጽ|ያለፈው አንቀጽ|keewwata darbe|keewwata duubaa)$/.test(text)) {
    return { intent: 'prev_paragraph' };
  }
  if (/^(next heading|jump to next heading|skip heading|ቀጣይ ርዕስ|ወደ ቀጣይ ርዕስ|mata duree itti aanu)$/.test(text)) {
    return { intent: 'next_heading' };
  }
  if (/^(previous heading|prev heading|ቀዳሚ ርዕስ|ያለፈው ርዕስ|mata duree darbe)$/.test(text)) {
    return { intent: 'prev_heading' };
  }

  // AI Assistant intents
  if (/^(summarize|summarize page|read summary|summary|አጠቃልል|ገጹን አጠቃልል|ማጠቃለያ|ማጠቃለያ አንብብ|cuunfi|fuula cuunfi|cuunfaa dubbisi)$/.test(text)) {
    return { intent: 'ai_summarize' };
  }
  if (/^(explain|explain simply|simplify|simplify page|አብራራ|በቀላሉ አብራራ|አቅልል|ibsi|salphaatti ibsi)$/.test(text)) {
    return { intent: 'ai_explain' };
  }
  if (/^(list headings|headings|outline|read headings|ርዕሶችን ዘርዝር|ርዕሶች|ርዕሶችን አንብብ|mata dureewwan tarreessi|mata dureewwan dubbisi)$/.test(text)) {
    return { intent: 'ai_headings' };
  }
  if (/^(key terms|terms|vocabulary|ቁልፍ ቃላት|ቃላት|jechoota ijoo|jechoota)$/.test(text)) {
    return { intent: 'ai_terms' };
  }
  if (
    /^(?:describe images?|read images?|image description|read icons?|describe icons?|(?:read |describe )?images and icons)$/.test(text) ||
    /^(?:ምስሎችን ግለጽ|ምስሎችን አንብብ|የምስል መግለጫ|አዶዎችን አንብብ|ምስሎችን እና አዶዎችን አንብብ)$/.test(text) ||
    /^(?:suuraawwan ibsi|suuraawwan dubbisi|ibsa suuraa|mallattoolee dubbisi|suuraa fi mallattoolee dubbisi)$/.test(text)
  ) {
    return { intent: 'describe_images' };
  }
  if (/^(read buttons|list buttons|what buttons|buttons|አዝራሮችን አንብብ|አዝራሮችን ዘርዝር|አዝራሮች|qabduuwwan dubbisi|qabduuwwan tarreessi)$/.test(text)) {
    return { intent: 'read_buttons' };
  }
  if (/^(read links|list links|list pages|read pages|links|አገናኞችን አንብብ|አገናኞችን ዘርዝር|አገናኞች|hidhaawwan dubbisi|hidhaawwan tarreessi)$/.test(text)) {
    return { intent: 'read_links' };
  }
  if (/^(read forms|list forms|forms|ቅጾችን አንብብ|ቅጾችን ዘርዝር|ቅጾች|unkaalee dubbisi|unkaalee tarreessi)$/.test(text)) {
    return { intent: 'read_forms' };
  }
  if (
    /^(read overview|overview|what is this website about|what is this site about|describe website|site overview)$/.test(text) ||
    /^(አጠቃላይ እይታ|አጠቃላይ እይታ አንብብ|ድረ-ገጹን ግለጽ|ይህ ድረ-ገጽ ስለ ምንድን ነው)$/.test(text) ||
    /^(ibsa waliigalaa|ibsa waliigalaa dubbisi|weebsaayitii ibsi|weebsaayitiin kun waa'ee maaliiti)$/.test(text)
  ) {
    return { intent: 'read_overview' };
  }
  if (/^(read everything|read all|full briefing|ሁሉንም አንብብ|ሙሉ መግለጫ|hunda dubbisi|ibsa guutuu)$/.test(text)) {
    return { intent: 'read_everything' };
  }

  // Search results spoken reading, AI explanation, and live suggestions
  if (/^(?:read results|read search results|list results|results|ውጤቶችን አንብብ|የፍለጋ ውጤቶችን አንብብ|bu'aawwan dubbisi|bu'aa barbaachaa dubbisi)$/.test(text)) {
    return { intent: 'read_results' };
  }
  const readResultMatch = text.match(/^(?:read|describe)\s+(?:result|ውጤት|bu'aa)\s*#?(\d+)$/u) ||
    text.match(/^(?:ውጤት)\s*#?(\d+)\s+(?:አንብብ|ግለጽ)$/u) ||
    text.match(/^(?:bu'aa)\s*#?(\d+)\s+(?:dubbisi)$/u);
  if (readResultMatch) {
    return { intent: 'read_result_n', index: Number(readResultMatch[1]) - 1 };
  }
  if (/^(?:explain results|explain search results|summarize results|ውጤቶችን አብራራ|ውጤቶችን አጠቃልል|bu'aawwan ibsi|bu'aawwan cuunfi)$/.test(text)) {
    return { intent: 'explain_results' };
  }
  const explainResultMatch = text.match(/^(?:explain|summarize)\s+(?:result|ውጤት|bu'aa)\s*#?(\d+)$/u) ||
    text.match(/^(?:ውጤት)\s*#?(\d+)\s+(?:አብራራ|አጠቃልል)$/u) ||
    text.match(/^(?:bu'aa)\s*#?(\d+)\s+(?:ibsi|cuunfi)$/u);
  if (explainResultMatch) {
    return { intent: 'explain_result_n', index: Number(explainResultMatch[1]) - 1 };
  }
  const suggestMatch = text.match(/^(?:suggest|suggestions for|search suggestions for|ሀሳብ ስጠኝ|ጥቆማዎች ለ|yaada barbaachaa)\s+(.+)$/u);
  if (suggestMatch) {
    return { intent: 'suggest_search', query: suggestMatch[1].trim() };
  }

  const siteSearchMatch = text.match(/^(?:search (?:this )?(?:site|website|page) for|በዚህ ድረ-ገጽ ውስጥ ፈልግ|weebsaayitii kana keessatti barbaadi)\s+(.+)$/);
  if (siteSearchMatch) {
    return { intent: 'site_search', query: siteSearchMatch[1].trim() };
  }

  // Theme, view, zoom, bookmark, settings, guide
  if (/^(dark mode|high contrast dark|night mode|ጨለማ ሁነታ|የጨለማ ገጽታ|haala dukkanaa|halluu dukkanaa)$/.test(text)) {
    return { intent: 'theme_dark' };
  }
  if (/^(light mode|day mode|ብርሃን ሁነታ|የብርሃን ገጽታ|haala ifaa|halluu ifaa)$/.test(text)) {
    return { intent: 'theme_light' };
  }
  if (/^(reader view|accessible view|የንባብ እይታ|dubbisaa|mul'ata dubbisaa)$/.test(text)) {
    return { intent: 'view_reader' };
  }
  if (/^(live view|web view|full page|browser view|ቀጥታ እይታ|ቀጥታ ድረ-ገጽ|weebii kallattii|mul'ata kallattii)$/.test(text)) {
    return { intent: 'view_live' };
  }
  if (/^(split view|የተከፈለ እይታ|kallattii lamaan|mul'ata qoodame)$/.test(text)) {
    return { intent: 'view_split' };
  }
  if (/^(zoom in|larger text|bigger text|አጉላ|ጽሑፍ አሳድግ|guddisi|barreeffama guddisi)$/.test(text)) {
    return { intent: 'zoom_in' };
  }
  if (/^(zoom out|smaller text|አሳንስ|ጽሑፍ አሳንስ|xiqqeessi|barreeffama xiqqeessi)$/.test(text)) {
    return { intent: 'zoom_out' };
  }
  if (/^(bookmark|bookmark page|save page|ዕልባት|ገጹን አስቀምጥ|mallatteessi|fuula olkaa'i)$/.test(text)) {
    return { intent: 'bookmark_add' };
  }
  if (/^(open settings|settings|accessibility settings|voice settings|ቅንብሮች|ቅንብሮችን ክፈት|qindaa'ina|qindaa'ina bani)$/.test(text)) {
    return { intent: 'open_settings' };
  }
  if (
    /^(?:open (?:the )?)?(?:guide|help|keyboard guide|voice guide|keyboard shortcuts|navigation guide|voice commands)$/.test(text) ||
    /^(?:መመሪያ|መመሪያ ክፈት|እገዛ|የድምፅ መመሪያ)$/.test(text) ||
    /^(?:qajeelfama|qajeelfama bani|gargaarsa)$/.test(text)
  ) {
    return { intent: 'open_guide' };
  }

  // Files & Exams
  if (
    /^(?:open (?:a )?(?:file|pdf|book|powerpoint|ppt|document|slides|offline exam)|browse files?)$/.test(text) ||
    /^(?:ፋይል ክፈት|መጽሐፍ ክፈት|pdf ክፈት|ስላይድ ክፈት)$/.test(text) ||
    /^(?:faayilii bani|kitaaba bani|pdf bani|islaayidii bani)$/.test(text)
  ) {
    return { intent: 'open_local_file' };
  }
  if (
    /^(?:start exam|begin exam|take exam|exam mode|open exam mode)$/.test(text) ||
    /^(?:ፈተና ጀምር|ፈተና ክፈት|የፈተና ሁነታ)$/.test(text) ||
    /^(?:qormaata jalqabi|qormaata bani|haala qormaataa)$/.test(text)
  ) {
    return { intent: 'exam_start' };
  }
  if (/^(?:practice exam|open practice exam|ልምምድ ፈተና|የልምምድ ፈተና|qormaata shaakalaa|qormaata shaakalaa bani)$/.test(text)) {
    return { intent: 'navigate', target: 'navi://exam-practice' };
  }
  if (/^(?:quiz me|study quiz|generate quiz|practice quiz|test me|ፈትነኝ|ጥያቄ አዘጋጅ|na qori|gaaffii qopheessi)$/.test(text)) {
    return { intent: 'study_quiz' };
  }

  // YouTube & Social Media direct platform open
  if (/^(?:open |go to )?(?:youtube|you tube)$/.test(text)) {
    return { intent: 'navigate', target: 'https://www.youtube.com' };
  }
  if (/^(?:open |go to )?(?:tiktok|tik tok)$/.test(text)) {
    return { intent: 'navigate', target: 'https://www.tiktok.com' };
  }
  if (/^(?:open |go to )?instagram$/.test(text)) {
    return { intent: 'navigate', target: 'https://www.instagram.com' };
  }
  if (/^(?:open |go to )?(?:x|twitter)$/.test(text)) {
    return { intent: 'navigate', target: 'https://x.com' };
  }
  if (/^(?:open |go to )?reddit$/.test(text)) {
    return { intent: 'navigate', target: 'https://www.reddit.com' };
  }

  // YouTube & Social Media voice search
  const ytSearch = text.match(/^(?:search youtube(?: for)?|youtube search(?: for)?|youtube|play video|find video(?: about| of| for)?)\s+(.+)$/);
  if (ytSearch && !/^(?:speed|time|timer|pause|play|stop|mute|next)$/.test(ytSearch[1].trim())) {
    return { intent: 'search_social', platform: 'youtube', query: ytSearch[1].trim() };
  }
  const socialSearch = text.match(/^(?:search|find)\s+(tiktok|tik tok|instagram|x|twitter|reddit|facebook)(?:\s+for)?\s+(.+)$/);
  if (socialSearch) {
    const rawPlat = socialSearch[1].replace(/\s+/g, '');
    const platform = rawPlat === 'twitter' ? 'x' : rawPlat;
    return { intent: 'search_social', platform, query: socialSearch[2].trim() };
  }

  // Video & Social Playback, Speed, Seek Timers, Sleep Timers
  if (/^(?:play video|resume video|start video|ቪዲዮ አጫውት|viidiyoo taphachiisi)$/.test(text)) return { intent: 'media_action', action: 'play' };
  if (/^(?:pause video|stop video|ቪዲዮ አቁም|viidiyoo dhaabi)$/.test(text)) return { intent: 'media_action', action: 'pause' };
  if (/^(?:mute video|mute audio|ድምፅ ዝጋ|sagalee cufi)$/.test(text)) return { intent: 'media_action', action: 'mute' };
  if (/^(?:unmute video|unmute audio|ድምፅ ክፈት|sagalee bani)$/.test(text)) return { intent: 'media_action', action: 'unmute' };
  if (/^(?:volume up|louder|increase volume|ድምፅ ጨምር|sagalee ol kaasi)$/.test(text)) return { intent: 'media_action', action: 'volume_up' };
  if (/^(?:volume down|quieter|decrease volume|ድምፅ ቀንስ|sagalee gadi buusi)$/.test(text)) return { intent: 'media_action', action: 'volume_down' };
  if (/^(?:turn on captions|captions|subtitles|toggle captions)$/.test(text)) return { intent: 'media_action', action: 'captions' };
  if (/^(?:next video|next post|next reel|next tiktok|ቀጣይ ቪዲዮ|viidiyoo itti aanu)$/.test(text)) return { intent: 'media_action', action: 'next' };
  if (/^(?:previous post|prev post|previous video|ቀዳሚ ቪዲዮ|viidiyoo darbe)$/.test(text)) return { intent: 'media_action', action: 'prev' };
  if (/^(?:like video|like post|like this|ውደድ|jaalladhu)$/.test(text)) return { intent: 'media_action', action: 'like' };
  if (/^(?:sync feed|refresh feed|read posts|read feed)$/.test(text)) return { intent: 'media_sync_feed' };

  if (/^(?:faster video|speed up video|video faster)$/.test(text)) return { intent: 'media_speed', delta: 0.25 };
  if (/^(?:slower video|slow down video|video slower)$/.test(text)) return { intent: 'media_speed', delta: -0.25 };
  if (/^(?:normal video speed|reset video speed)$/.test(text)) return { intent: 'media_speed', rate: 1.0 };
  const vidSpeedMatch = text.match(/^(?:set )?(?:video|playback) speed(?: to)?\s+(\d+(?:\.\d+)?)x?$/);
  if (vidSpeedMatch) {
    return { intent: 'media_speed', rate: Number(vidSpeedMatch[1]) };
  }

  if (/^(?:restart video|start over|jump to start)$/.test(text)) {
    return { intent: 'media_seek', mode: 'absolute', seconds: 0 };
  }
  if (/^(?:video time|check video time|how much time left|timestamp)$/.test(text)) {
    return { intent: 'media_status' };
  }

  const seekRelMatch = text.match(
    /^(?:skip forward|fast forward|forward|jump ahead|seek forward|rewind|go back|skip back|back)\s+(\d+)\s*(seconds?|secs?|s|minutes?|mins?|m)$/
  );
  if (seekRelMatch) {
    const amount = Number(seekRelMatch[1]);
    const unit = seekRelMatch[2].startsWith('m') ? 60 : 1;
    const isBackward = /^(?:rewind|go back|skip back|back)/.test(text);
    return { intent: 'media_seek', mode: 'relative', seconds: (isBackward ? -1 : 1) * amount * unit };
  }

  const seekAbsMinSec = text.match(/^(?:jump to|seek to|go to time)\s+(\d+)\s*(?:minutes?|mins?|m)(?:\s+(?:and\s+)?(\d+)\s*(?:seconds?|secs?|s))?$/);
  if (seekAbsMinSec) {
    const mins = Number(seekAbsMinSec[1]);
    const secs = Number(seekAbsMinSec[2] || 0);
    return { intent: 'media_seek', mode: 'absolute', seconds: mins * 60 + secs };
  }
  const seekColon = text.match(/^(?:jump to|seek to|go to time)\s+(\d+):(\d{1,2})$/);
  if (seekColon) {
    return { intent: 'media_seek', mode: 'absolute', seconds: Number(seekColon[1]) * 60 + Number(seekColon[2]) };
  }

  // Sleep / stop-playback timer
  const sleepTimerMatch = text.match(
    /^(?:set (?:a )?(?:sleep )?timer(?: for)?|sleep timer(?: for)?|stop (?:video|playback|reading) in)\s+(\d+)\s*(minutes?|mins?|m|seconds?|secs?|s|hours?|hrs?|h)$/
  );
  if (sleepTimerMatch) {
    const n = Number(sleepTimerMatch[1]);
    const u = sleepTimerMatch[2];
    const mult = u.startsWith('h') ? 3600 : u.startsWith('m') ? 60 : 1;
    return { intent: 'sleep_timer_set', seconds: n * mult };
  }
  if (/^(?:cancel timer|stop timer|clear timer|cancel sleep timer|ሰዓት ቆጣሪ ሰርዝ|sa'aatii haqi)$/.test(text)) {
    return { intent: 'sleep_timer_cancel' };
  }
  if (/^(?:check timer|timer status|how much timer left)$/.test(text)) {
    return { intent: 'sleep_timer_status' };
  }

  // Voice gender & accent
  if (/^(?:use |switch to )?male voice$|^(?:የወንድ ድምፅ|ወንድ ድምፅ)$|^(?:sagalee dhiiraa)$/.test(text)) {
    return { intent: 'voice_gender', gender: 'male' };
  }
  if (/^(?:use |switch to )?female voice$|^(?:የሴት ድምፅ|ሴት ድምፅ)$|^(?:sagalee dubartii)$/.test(text)) {
    return { intent: 'voice_gender', gender: 'female' };
  }
  if (/^(?:use |switch to )?(?:any|default) voice$/.test(text)) {
    return { intent: 'voice_gender', gender: 'any' };
  }

  if (/^(?:use |switch to )?(?:british|uk) accent$/.test(text)) return { intent: 'voice_accent', accent: 'en-GB' };
  if (/^(?:use |switch to )?(?:american|us) accent$/.test(text)) return { intent: 'voice_accent', accent: 'en-US' };
  if (/^(?:use |switch to )?australian accent$/.test(text)) return { intent: 'voice_accent', accent: 'en-AU' };
  if (/^(?:use |switch to )?indian accent$/.test(text)) return { intent: 'voice_accent', accent: 'en-IN' };
  if (/^(?:use |switch to )?canadian accent$/.test(text)) return { intent: 'voice_accent', accent: 'en-CA' };
  if (/^(?:use |switch to )?irish accent$/.test(text)) return { intent: 'voice_accent', accent: 'en-IE' };
  if (/^(?:use |switch to )?amharic (?:accent|voice)$/.test(text)) return { intent: 'voice_accent', accent: 'am-ET' };
  if (/^(?:use |switch to )?(?:afaan )?oromo (?:accent|voice)$/.test(text)) return { intent: 'voice_accent', accent: 'om-ET' };

  // Questions to AI
  const askMatch = text.match(/^(?:ask|question|explain why|what is|how does|who is|ጠይቅ|ጥያቄ|ምንድን ነው|እንዴት|gaafadhu|gaaffii|maali|akkam)\s+(.+)$/);
  if (askMatch) {
    return { intent: 'ai_ask', question: raw };
  }

  // English navigation / open on page
  const navMatch = text.match(/^(?:go to|open|navigate to|visit|click|press|select)\s+(.+)$/);
  if (navMatch) {
    const target = navMatch[1].trim();
    const looksLikeDomainOrInternal =
      /^https?:\/\//i.test(target) ||
      /^navi:\/\//i.test(target) ||
      (!/\s/.test(target) && /\.[a-z]{2,}$/i.test(target));
    if (looksLikeDomainOrInternal) {
      return { intent: 'navigate', target };
    }
    return { intent: 'open_on_page', target };
  }

  // Amharic navigation: "ወደ X ሂድ" / "X ክፈት" / "X ተጫን"
  const amNavGo = text.match(/^ወደ\s+(.+?)(?:\s+(?:ሂድ|ክፈት))?$/);
  if (amNavGo) {
    const target = amNavGo[1].trim();
    const looksLikeDomain = /^https?:\/\//i.test(target) || /^navi:\/\//i.test(target) || (!/\s/.test(target) && /\.[a-z]{2,}$/i.test(target));
    return looksLikeDomain ? { intent: 'navigate', target } : { intent: 'open_on_page', target };
  }
  const amNavOpen = text.match(/^(.+?)\s+(?:ክፈት|ተጫን|ምረጥ)$/);
  if (amNavOpen) {
    const target = amNavOpen[1].trim();
    const looksLikeDomain = /^https?:\/\//i.test(target) || /^navi:\/\//i.test(target) || (!/\s/.test(target) && /\.[a-z]{2,}$/i.test(target));
    return looksLikeDomain ? { intent: 'navigate', target } : { intent: 'open_on_page', target };
  }

  // Afaan Oromo navigation: "gara X deemi" / "X bani" / "X tuqi"
  const omNavGo = text.match(/^gara\s+(.+?)(?:\s+(?:deemi|bani))?$/);
  if (omNavGo) {
    const target = omNavGo[1].trim();
    const looksLikeDomain = /^https?:\/\//i.test(target) || /^navi:\/\//i.test(target) || (!/\s/.test(target) && /\.[a-z]{2,}$/i.test(target));
    return looksLikeDomain ? { intent: 'navigate', target } : { intent: 'open_on_page', target };
  }
  const omNavOpen = text.match(/^(.+?)\s+(?:bani|tuqi|filadhu)$/);
  if (omNavOpen) {
    const target = omNavOpen[1].trim();
    const looksLikeDomain = /^https?:\/\//i.test(target) || /^navi:\/\//i.test(target) || (!/\s/.test(target) && /\.[a-z]{2,}$/i.test(target));
    return looksLikeDomain ? { intent: 'navigate', target } : { intent: 'open_on_page', target };
  }

  // Web search (English, Amharic, Afaan Oromo)
  const searchMatch = text.match(/^(?:search|search for|look up|find)\s+(.+)$/);
  if (searchMatch) {
    return { intent: 'navigate', target: searchMatch[1].trim() };
  }
  const amSearchMatch = text.match(/^(.+?)\s+ፈልግ$/);
  if (amSearchMatch) {
    return { intent: 'navigate', target: amSearchMatch[1].trim() };
  }
  const omSearchMatch = text.match(/^(.+?)\s+barbaadi$/);
  if (omSearchMatch) {
    return { intent: 'navigate', target: omSearchMatch[1].trim() };
  }

  // Fallback: treat multi-word spoken phrase as an AI question about the page
  if (text.split(/\s+/).length >= 3) {
    return { intent: 'ai_ask', question: raw };
  }

  return { intent: 'unknown', raw };
}
