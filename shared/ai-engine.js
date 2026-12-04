/**
 * Local-first Accessibility AI & Voice Command NLU Engine.
 * Works completely offline/without API keys, with optional external LLM hook.
 */

const STOP_WORDS = new Set([
  'the', 'is', 'at', 'which', 'on', 'a', 'an', 'and', 'or', 'but', 'in', 'with',
  'to', 'of', 'for', 'from', 'by', 'as', 'that', 'this', 'these', 'those', 'it',
  'its', 'are', 'was', 'were', 'be', 'been', 'being', 'have', 'has', 'had', 'do',
  'does', 'did', 'can', 'could', 'will', 'would', 'should', 'may', 'might', 'what',
  'how', 'why', 'when', 'where', 'who', 'about', 'into', 'through', 'during', 'more',
  'most', 'some', 'such', 'than', 'too', 'very', 'just', 'not', 'only', 'also',
]);

function tokenize(text) {
  return (text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOP_WORDS.has(w));
}

function splitSentences(text) {
  return (text || '')
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 25);
}

/**
 * Extractive page summary returning 3 concise bullet points.
 */
export function summarizePage(page) {
  if (!page) return ['No webpage is loaded yet.'];
  const paras = (page.blocks || []).filter((b) => b.type === 'paragraph' || b.type === 'quote');
  if (paras.length === 0) {
    return [page.byline || `Loaded ${page.title}. Switch to Live Web View if this site requires interactive scripts.`];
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
    if (order < 3) score *= 1.3; // lead-sentence priority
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
 * Plain-English simplification of the current page or active paragraph.
 */
export function explainSimply(page, activeParagraphText = '') {
  const bullets = summarizePage(page);
  const lead = activeParagraphText
    ? splitSentences(activeParagraphText)[0] || activeParagraphText
    : bullets[0] || '';

  const concise = bullets
    .slice(0, 2)
    .map((b) => b.replace(/\([^)]*\)/g, '').replace(/\s+/g, ' ').trim())
    .join(' ');

  if (!concise && !lead) {
    return `This page is titled "${page?.title || 'Unknown'}". Use Next heading or Read page to explore its sections.`;
  }

  return `In simple words: ${concise || lead}`;
}

/**
 * Extract key terms and contextual explanations from page text.
 */
export function extractKeyTerms(page) {
  const paras = (page?.blocks || []).filter((b) => b.type === 'paragraph' || b.type === 'list');
  const text = paras.map((p) => p.text).join(' ');
  const tokens = tokenize(text);
  const counts = new Map();
  for (const t of tokens) {
    counts.set(t, (counts.get(t) || 0) + 1);
  }

  const topWords = [...counts.entries()]
    .filter(([word, count]) => count >= 2 && word.length >= 5)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([word]) => word);

  if (topWords.length === 0) {
    return 'No repeated technical terms detected on this page.';
  }

  const lines = topWords.map((word) => {
    const matchPara = paras.find((p) => p.text.toLowerCase().includes(word));
    const firstSentence = matchPara ? splitSentences(matchPara.text).find((s) => s.toLowerCase().includes(word)) : '';
    const snippet = firstSentence ? firstSentence.slice(0, 120) : '';
    return `• ${word.charAt(0).toUpperCase() + word.slice(1)}: ${snippet || 'Key topic covered on this page.'}`;
  });

  return lines.join('\n');
}

/**
 * Question-answering grounded strictly in the loaded webpage's blocks.
 */
export function answerQuestion(page, question) {
  const q = (question || '').trim();
  if (!q) return { answer: 'Please enter or speak a question about this page.', citation: '' };

  if (/heading|outline|section|structure/i.test(q)) {
    const hs = page?.headings || [];
    if (hs.length === 0) {
      return { answer: 'This page has no section headings marked up.', citation: 'Structure scan' };
    }
    return {
      answer: `Headings on this page: ${hs.map((h, i) => `${i + 1}. ${h.text}`).join('; ')}.`,
      citation: `${hs.length} headings`,
    };
  }

  if (/summarize|summary|tl;?dr/i.test(q)) {
    return {
      answer: summarizePage(page).join(' '),
      citation: 'Page summary',
    };
  }

  if (/image|picture|photo|figure|icon/i.test(q)) {
    return {
      answer: buildElementDirectorySpeech(page, 'images'),
      citation: `${page?.images?.length || 0} images, ${page?.icons?.length || 0} icons`,
    };
  }

  if (/button|control|action/i.test(q)) {
    return {
      answer: buildElementDirectorySpeech(page, 'buttons'),
      citation: `${page?.buttons?.length || 0} buttons`,
    };
  }

  if (/link|subpage|menu|pages/i.test(q)) {
    return {
      answer: buildElementDirectorySpeech(page, 'links'),
      citation: `${page?.links?.length || 0} links`,
    };
  }

  if (/what is this (?:website|site|page) about|overview|contents|have/i.test(q)) {
    return {
      answer: buildElementDirectorySpeech(page, 'overview'),
      citation: 'Website overview',
    };
  }

  const qTokens = tokenize(q);
  const paras = (page?.blocks || []).filter((b) => b.type === 'paragraph' || b.type === 'quote' || b.type === 'list');
  if (paras.length === 0) {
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
        if (sTokens.includes(qt)) score += 2;
        else if (sTokens.some((st) => st.startsWith(qt.slice(0, 4)) && qt.length >= 4)) score += 1;
      }
      if (score > bestScore) {
        bestScore = score;
        best = { sentence, section: p.sectionTitle || 'Article' };
      }
    }
  }

  if (!best || bestScore === 0) {
    const fallback = summarizePage(page)[0] || paras[0].text;
    return {
      answer: `No exact match for "${q}" was found, but the main topic states: ${fallback}`,
      citation: 'Closest context',
    };
  }

  return {
    answer: best.sentence,
    citation: `From ${best.section}`,
  };
}

/**
 * Generates clear spoken directories of everything analyzed on the current webpage.
 */
export function buildElementDirectorySpeech(page, kind = 'overview') {
  if (!page) return 'No webpage is loaded yet.';

  if (kind === 'overview') {
    const ov = page.siteOverview;
    if (ov?.spokenBriefing) return ov.spokenBriefing;
    return `${page.title}. ${summarizePage(page).join(' ')}`;
  }

  if (kind === 'buttons') {
    const btns = page.buttons || [];
    if (btns.length === 0) return 'No buttons or interactive controls were found on this page.';
    const list = btns.slice(0, 15).map((b, i) => `Button ${i + 1}: ${b.label} in ${b.region}`).join('. ');
    return `Found ${btns.length} buttons. ${list}. Say click followed by a button name or number to activate it.`;
  }

  if (kind === 'links') {
    const links = page.links || [];
    if (links.length === 0) return 'No page links were found on this page.';
    const list = links.slice(0, 15).map((l, i) => `Link ${i + 1}: ${l.text}`).join('. ');
    return `Found ${links.length} links. ${list}. Say open followed by any link title or number to open that page.`;
  }

  if (kind === 'images') {
    const imgs = page.images || [];
    const icons = page.icons || [];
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
    if (forms.length === 0) return 'No search boxes or input forms were found on this page.';
    return forms
      .map((f, i) => {
        const fields = f.inputs.map((inp) => inp.label).join(', ');
        return `Form ${i + 1} (${f.isSearch ? 'Search' : 'Input'} in ${f.region}): ${fields}`;
      })
      .join('. ');
  }

  if (kind === 'everything') {
    const parts = [
      buildElementDirectorySpeech(page, 'overview'),
      summarizePage(page).join(' '),
      buildElementDirectorySpeech(page, 'buttons'),
      buildElementDirectorySpeech(page, 'links'),
      buildElementDirectorySpeech(page, 'images'),
    ];
    return parts.join(' ');
  }

  return buildElementDirectorySpeech(page, 'overview');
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
 * Matches a spoken target ("open ecology", "open link 2", "click sign in")
 * against links, buttons, and headings on the currently opened website.
 */
export function matchPageElement(page, rawTarget) {
  if (!page || !rawTarget) return null;
  const q = rawTarget.trim().toLowerCase();

  const linkNum = q.match(/^(?:link|page|result|video|post)\s*#?(\d+)$/);
  if (linkNum) {
    const item = page.links?.[Number(linkNum[1]) - 1];
    if (item) return { kind: 'link', item, score: 100 };
  }

  const btnNum = q.match(/^(?:button|control)\s*#?(\d+)$/);
  if (btnNum) {
    const item = page.buttons?.[Number(btnNum[1]) - 1];
    if (item) return { kind: 'button', item, score: 100 };
  }

  const headNum = q.match(/^(?:heading|section)\s*#?(\d+)$/);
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
 * Voice command NLU parser for hands-free browser control.
 */
export function parseVoiceCommand(transcript) {
  const raw = (transcript || '').trim();
  const text = raw.toLowerCase().replace(/[.!?]+$/g, '').trim();

  if (!text) return { intent: 'unknown', raw };

  if (/^(go back|back|previous page)$/.test(text)) return { intent: 'back' };
  if (/^(go forward|forward|next page)$/.test(text)) return { intent: 'forward' };
  if (/^(reload|refresh|reload page|refresh page)$/.test(text)) return { intent: 'reload' };
  if (/^(go home|home|open home|start page)$/.test(text)) return { intent: 'navigate', target: 'navi://home' };

  if (/^(new tab|open new tab|create tab)$/.test(text)) return { intent: 'new_tab' };
  if (/^(close tab|close this tab)$/.test(text)) return { intent: 'close_tab' };
  if (/^(next tab|switch tab)$/.test(text)) return { intent: 'next_tab' };
  const tabNumMatch = text.match(/^(?:switch to |open )?tab (\d+)$/);
  if (tabNumMatch) return { intent: 'switch_tab', index: Number(tabNumMatch[1]) - 1 };

  if (/^(read|read page|play|start reading|resume|resume reading)$/.test(text)) return { intent: 'speech_play' };
  if (/^(pause|pause reading)$/.test(text)) return { intent: 'speech_pause' };
  if (/^(stop|stop reading|be quiet|mute speech)$/.test(text)) return { intent: 'speech_stop' };
  if (/^(faster|speed up|increase speed)$/.test(text)) return { intent: 'speech_faster' };
  if (/^(slower|slow down|decrease speed)$/.test(text)) return { intent: 'speech_slower' };

  if (/^(next paragraph|skip paragraph|next)$/.test(text)) return { intent: 'next_paragraph' };
  if (/^(previous paragraph|prev paragraph|last paragraph)$/.test(text)) return { intent: 'prev_paragraph' };
  if (/^(next heading|jump to next heading|skip heading)$/.test(text)) return { intent: 'next_heading' };
  if (/^(previous heading|prev heading)$/.test(text)) return { intent: 'prev_heading' };

  if (/^(summarize|summarize page|read summary|summary)$/.test(text)) return { intent: 'ai_summarize' };
  if (/^(explain|explain simply|simplify|simplify page)$/.test(text)) return { intent: 'ai_explain' };
  if (/^(list headings|headings|outline|read headings)$/.test(text)) return { intent: 'ai_headings' };
  if (/^(key terms|terms|vocabulary)$/.test(text)) return { intent: 'ai_terms' };
  if (/^(?:describe images?|read images?|image description|read icons?|describe icons?|(?:read |describe )?images and icons)$/.test(text)) {
    return { intent: 'describe_images' };
  }
  if (/^(read buttons|list buttons|what buttons|buttons)$/.test(text)) return { intent: 'read_buttons' };
  if (/^(read links|list links|list pages|read pages|links)$/.test(text)) return { intent: 'read_links' };
  if (/^(read forms|list forms|forms)$/.test(text)) return { intent: 'read_forms' };
  if (/^(read overview|overview|what is this website about|what is this site about|describe website|site overview)$/.test(text)) {
    return { intent: 'read_overview' };
  }
  if (/^(read everything|read all|full briefing)$/.test(text)) return { intent: 'read_everything' };

  const siteSearchMatch = text.match(/^(?:search (?:this )?(?:site|website|page) for)\s+(.+)$/);
  if (siteSearchMatch) {
    return { intent: 'site_search', query: siteSearchMatch[1].trim() };
  }

  if (/^(dark mode|high contrast dark|night mode)$/.test(text)) return { intent: 'theme_dark' };
  if (/^(light mode|day mode)$/.test(text)) return { intent: 'theme_light' };
  if (/^(reader view|accessible view)$/.test(text)) return { intent: 'view_reader' };
  if (/^(live view|web view|full page|browser view)$/.test(text)) return { intent: 'view_live' };
  if (/^(split view)$/.test(text)) return { intent: 'view_split' };
  if (/^(zoom in|larger text|bigger text)$/.test(text)) return { intent: 'zoom_in' };
  if (/^(zoom out|smaller text)$/.test(text)) return { intent: 'zoom_out' };
  if (/^(bookmark|bookmark page|save page)$/.test(text)) return { intent: 'bookmark_add' };
  if (/^(open settings|settings|accessibility settings|voice settings)$/.test(text)) return { intent: 'open_settings' };
  if (/^(?:open (?:the )?)?(?:guide|help|keyboard guide|voice guide|keyboard shortcuts|navigation guide|voice commands)$/.test(text)) {
    return { intent: 'open_guide' };
  }

  if (/^(?:open (?:a )?(?:file|pdf|book|powerpoint|ppt|document|slides|offline exam)|browse files?)$/.test(text)) {
    return { intent: 'open_local_file' };
  }
  if (/^(?:start exam|begin exam|take exam|exam mode|open exam mode)$/.test(text)) {
    return { intent: 'exam_start' };
  }
  if (/^(?:practice exam|open practice exam)$/.test(text)) {
    return { intent: 'navigate', target: 'navi://exam-practice' };
  }
  if (/^(?:quiz me|study quiz|generate quiz|practice quiz|test me)$/.test(text)) {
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
  if (/^(?:play video|resume video|start video)$/.test(text)) return { intent: 'media_action', action: 'play' };
  if (/^(?:pause video|stop video)$/.test(text)) return { intent: 'media_action', action: 'pause' };
  if (/^(?:mute video|mute audio)$/.test(text)) return { intent: 'media_action', action: 'mute' };
  if (/^(?:unmute video|unmute audio)$/.test(text)) return { intent: 'media_action', action: 'unmute' };
  if (/^(?:volume up|louder|increase volume)$/.test(text)) return { intent: 'media_action', action: 'volume_up' };
  if (/^(?:volume down|quieter|decrease volume)$/.test(text)) return { intent: 'media_action', action: 'volume_down' };
  if (/^(?:turn on captions|captions|subtitles|toggle captions)$/.test(text)) return { intent: 'media_action', action: 'captions' };
  if (/^(?:next video|next post|next reel|next tiktok)$/.test(text)) return { intent: 'media_action', action: 'next' };
  if (/^(?:previous post|prev post|previous video)$/.test(text)) return { intent: 'media_action', action: 'prev' };
  if (/^(?:like video|like post|like this)$/.test(text)) return { intent: 'media_action', action: 'like' };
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
  if (/^(?:cancel timer|stop timer|clear timer|cancel sleep timer)$/.test(text)) {
    return { intent: 'sleep_timer_cancel' };
  }
  if (/^(?:check timer|timer status|how much timer left)$/.test(text)) {
    return { intent: 'sleep_timer_status' };
  }

  if (/^(?:use |switch to )?male voice$/.test(text)) return { intent: 'voice_gender', gender: 'male' };
  if (/^(?:use |switch to )?female voice$/.test(text)) return { intent: 'voice_gender', gender: 'female' };
  if (/^(?:use |switch to )?(?:any|default) voice$/.test(text)) return { intent: 'voice_gender', gender: 'any' };

  if (/^(?:use |switch to )?(?:british|uk) accent$/.test(text)) return { intent: 'voice_accent', accent: 'en-GB' };
  if (/^(?:use |switch to )?(?:american|us) accent$/.test(text)) return { intent: 'voice_accent', accent: 'en-US' };
  if (/^(?:use |switch to )?australian accent$/.test(text)) return { intent: 'voice_accent', accent: 'en-AU' };
  if (/^(?:use |switch to )?indian accent$/.test(text)) return { intent: 'voice_accent', accent: 'en-IN' };
  if (/^(?:use |switch to )?canadian accent$/.test(text)) return { intent: 'voice_accent', accent: 'en-CA' };
  if (/^(?:use |switch to )?irish accent$/.test(text)) return { intent: 'voice_accent', accent: 'en-IE' };

  const askMatch = text.match(/^(?:ask|question|explain why|what is|how does|who is)\s+(.+)$/);
  if (askMatch) {
    return { intent: 'ai_ask', question: raw };
  }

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

  const searchMatch = text.match(/^(?:search|search for|look up|find)\s+(.+)$/);
  if (searchMatch) {
    return { intent: 'navigate', target: searchMatch[1].trim() };
  }

  // Fallback: treat multi-word spoken phrase as an AI question about the page
  if (text.split(/\s+/).length >= 3) {
    return { intent: 'ai_ask', question: raw };
  }

  return { intent: 'unknown', raw };
}
