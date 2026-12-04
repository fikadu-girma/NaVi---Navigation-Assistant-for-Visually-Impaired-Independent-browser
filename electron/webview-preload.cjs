const { ipcRenderer } = require('electron');

function cleanText(text) {
  return (text || '').replace(/\s+/g, ' ').trim();
}

function getRegion(el) {
  if (!el || !el.closest) return 'Page';
  if (el.closest('header, [role="banner"]')) return 'Header';
  if (el.closest('nav, [role="navigation"]')) return 'Navigation';
  if (el.closest('main, article, [role="main"]')) return 'Main content';
  if (el.closest('aside, [role="complementary"]')) return 'Sidebar';
  if (el.closest('footer, [role="contentinfo"]')) return 'Footer';
  return 'Page';
}

function resolveLabel(el) {
  if (!el) return '';
  const aria = cleanText(el.getAttribute('aria-label') || '');
  if (aria) return aria;
  const text = cleanText(el.textContent || '');
  if (text && text.length <= 100) return text;
  const title = cleanText(el.getAttribute('title') || '');
  if (title) return title;
  const val = cleanText(el.getAttribute('value') || '');
  if (val) return val;
  const img = el.querySelector('img');
  if (img) return cleanText(img.alt || img.title || '');
  const svgTitle = el.querySelector('svg title');
  if (svgTitle) return cleanText(svgTitle.textContent);
  return '';
}

function extractLiveDom() {
  const url = window.location.href;
  const title = cleanText(document.title) || url;
  const siteName = window.location.hostname.replace(/^www\./, '') || 'Webpage';
  const root = document.querySelector('main, article, [role="main"]') || document.body;

  const headings = [];
  const blocks = [];
  const images = [];
  const icons = [];
  const links = [];
  const buttons = [];
  const forms = [];
  const landmarks = [];
  const seenText = new Set();
  const seenImgs = new Set();
  const seenLinks = new Set();
  const seenButtons = new Set();
  const seenIcons = new Set();
  let currentSection = title;

  document
    .querySelectorAll('main, nav, header, footer, aside, [role="main"], [role="navigation"], [role="search"]')
    .forEach((lm) => {
      if (landmarks.length >= 16) return;
      landmarks.push({
        role: lm.getAttribute('role') || lm.tagName.toLowerCase(),
        label: cleanText(lm.getAttribute('aria-label') || '') || lm.tagName.toLowerCase(),
      });
    });

  document
    .querySelectorAll('button, [role="button"], input[type="button"], input[type="submit"], summary, [role="tab"]')
    .forEach((btn) => {
      if (buttons.length >= 60) return;
      const style = window.getComputedStyle(btn);
      if (style.display === 'none' || style.visibility === 'hidden') return;
      const label = resolveLabel(btn);
      if (!label) return;
      const region = getRegion(btn);
      const key = `${region}:${label.toLowerCase()}`;
      if (seenButtons.has(key)) return;
      seenButtons.add(key);
      const btnId = `btn-${buttons.length + 1}`;
      btn.dataset.naviBtnId = btnId;
      const parentLink = btn.closest('a[href]');
      buttons.push({
        id: btnId,
        index: buttons.length + 1,
        label: label.slice(0, 100),
        region,
        iconHint: '',
        href: parentLink ? parentLink.href : '',
        type: btn.tagName.toLowerCase(),
      });
    });

  document.querySelectorAll('form').forEach((form) => {
    if (forms.length >= 12) return;
    const inputs = [];
    form.querySelectorAll('input:not([type="hidden"]), textarea, select').forEach((inp) => {
      const type = (inp.type || inp.tagName.toLowerCase()).toLowerCase();
      if (['submit', 'button', 'reset'].includes(type)) return;
      const label = cleanText(inp.getAttribute('aria-label') || inp.placeholder || inp.name || type);
      inputs.push({ name: inp.name || 'q', type, label: label.slice(0, 80) });
    });
    if (inputs.length > 0) {
      forms.push({
        id: `form-${forms.length + 1}`,
        action: form.action || url,
        method: (form.method || 'GET').toUpperCase(),
        isSearch: form.getAttribute('role') === 'search' || inputs.some((i) => i.type === 'search' || /search|^q$/i.test(i.name)),
        region: getRegion(form),
        inputs,
      });
    }
  });

  document.querySelectorAll('a[href]').forEach((a) => {
    if (links.length >= 90) return;
    const href = a.href;
    if (!href || href.startsWith('javascript:') || href === `${url}#` || seenLinks.has(href)) return;
    const text = resolveLabel(a);
    if (!text) return;
    seenLinks.add(href);
    links.push({ index: links.length + 1, text: text.slice(0, 120), href, region: getRegion(a) });
  });

  if (root) {
    root.querySelectorAll('h1, h2, h3, h4, p, li, blockquote, figure, table').forEach((el) => {
      if (blocks.length >= 160) return;
      if (el.closest('nav, footer, script, style, noscript')) return;
      const style = window.getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden') return;

      const tag = el.tagName.toLowerCase();
      if (tag === 'figure') {
        const img = el.querySelector('img');
        if (!img || !img.src || seenImgs.has(img.src)) return;
        seenImgs.add(img.src);
        const cap = cleanText(el.querySelector('figcaption')?.textContent || '');
        const alt = cleanText(img.alt) || cap || 'Webpage figure';
        const imgObj = {
          id: `img-${images.length + 1}`,
          src: img.src,
          alt,
          caption: cap || `Figure ${images.length + 1}`,
          aiDescription: alt,
        };
        images.push(imgObj);
        blocks.push({ id: `block-${blocks.length + 1}`, type: 'image', sectionTitle: currentSection, ...imgObj });
        return;
      }

      if (tag === 'table') {
        const rows = [];
        el.querySelectorAll('tr').forEach((tr) => {
          if (rows.length >= 10) return;
          const cells = [...tr.querySelectorAll('th, td')].map((c) => cleanText(c.textContent)).filter(Boolean);
          if (cells.length > 0) rows.push(cells.join(' | '));
        });
        if (rows.length > 0) {
          const tableText = `Table in ${currentSection}: ${rows.join('. ')}`.slice(0, 900);
          blocks.push({ id: `block-${blocks.length + 1}`, type: 'paragraph', text: tableText, sectionTitle: currentSection, links: [] });
        }
        return;
      }

      if (/^h[1-4]$/.test(tag)) {
        const text = cleanText(el.textContent);
        if (!text || seenText.has(`h:${text}`)) return;
        seenText.add(`h:${text}`);
        currentSection = text;
        const headingId = `heading-${headings.length + 1}`;
        el.dataset.naviBlockId = `block-${blocks.length + 1}`;
        headings.push({ id: headingId, level: Number(tag.slice(1)), text, blockIndex: blocks.length });
        blocks.push({
          id: `block-${blocks.length + 1}`,
          headingId,
          type: 'heading',
          level: Number(tag.slice(1)),
          text,
          sectionTitle: currentSection,
        });
        return;
      }

      const text = cleanText(el.textContent);
      if (!text || text.length < 24 || seenText.has(text)) return;
      seenText.add(text);
      const blockId = `block-${blocks.length + 1}`;
      el.dataset.naviBlockId = blockId;
      blocks.push({
        id: blockId,
        type: tag === 'blockquote' ? 'quote' : tag === 'li' ? 'list' : 'paragraph',
        text,
        sectionTitle: currentSection,
        links: [],
      });
    });
  }

  document.querySelectorAll('img, svg').forEach((el) => {
    if (el.tagName.toLowerCase() === 'svg') {
      if (icons.length >= 25) return;
      const label = cleanText(el.getAttribute('aria-label') || el.querySelector('title')?.textContent || '');
      if (!label) return;
      const region = getRegion(el);
      const key = `${region}:${label.toLowerCase()}`;
      if (!seenIcons.has(key)) {
        seenIcons.add(key);
        icons.push({ id: `icon-${icons.length + 1}`, label, region, kind: 'svg-icon' });
      }
    } else if (el.src && !seenImgs.has(el.src)) {
      if (el.naturalWidth > 0 && el.naturalWidth <= 64) {
        if (icons.length >= 25) return;
        const label = cleanText(el.alt || el.title || 'Graphic icon');
        const region = getRegion(el);
        const key = `${region}:${label.toLowerCase()}`;
        if (!seenIcons.has(key)) {
          seenIcons.add(key);
          icons.push({ id: `icon-${icons.length + 1}`, label, region, kind: 'image-icon' });
        }
      } else if (images.length < 12 && el.naturalWidth >= 100) {
        seenImgs.add(el.src);
        const alt = cleanText(el.alt || el.title || 'Webpage image');
        const imgObj = { id: `img-${images.length + 1}`, src: el.src, alt, caption: `Figure ${images.length + 1}`, aiDescription: alt };
        images.push(imgObj);
        blocks.push({ id: `block-${blocks.length + 1}`, type: 'image', sectionTitle: currentSection, ...imgObj });
      }
    }
  });

  const host = window.location.hostname.replace(/^www\.|^m\.|^mobile\./i, '').toLowerCase();
  const socialPlatform =
    host === 'youtube.com' || host === 'youtu.be'
      ? 'youtube'
      : host === 'tiktok.com'
      ? 'tiktok'
      : host === 'instagram.com'
      ? 'instagram'
      : host === 'x.com' || host === 'twitter.com'
      ? 'x'
      : host.includes('reddit.com')
      ? 'reddit'
      : '';

  if (socialPlatform) {
    extractSocialContent(socialPlatform, { blocks, headings, links, images, seenText, seenLinks });
  }

  const metaDesc = cleanText(document.querySelector('meta[name="description"]')?.content || '');
  const firstPara = blocks.find((b) => b.type === 'paragraph')?.text || metaDesc || '';
  const leadSentence = firstPara.split(/(?<=[.!?])\s+/)[0] || '';
  const exam = extractLiveExam(url, title);
  const mediaState = getMediaState();

  return {
    url,
    title,
    siteName,
    byline: metaDesc,
    isSecure: url.startsWith('https://'),
    socialPlatform,
    mediaState,
    headings,
    landmarks,
    images,
    icons,
    buttons,
    forms,
    links,
    blocks,
    exam,
    siteOverview: {
      summaryLine: leadSentence ? `${title} on ${siteName}. ${leadSentence}` : `Opened ${title} on ${siteName}.`,
      inventoryLine: `This page has ${headings.length} section headings, ${buttons.length} buttons, ${links.length} page links, ${images.length} images, ${icons.length} icons, and ${forms.length} forms.`,
      spokenBriefing: `Opened ${title} on ${siteName}. ${leadSentence ? leadSentence + ' ' : ''}Found ${headings.length} sections, ${buttons.length} buttons, ${links.length} links, ${images.length} images, and ${icons.length} icons.`,
    },
    speakableBlocks: blocks.filter((b) => b.type === 'paragraph' || b.type === 'quote' || b.type === 'list'),
  };
}

function getMediaElement() {
  const vids = [...document.querySelectorAll('video')];
  const playing = vids.find((v) => !v.paused && v.readyState > 0);
  if (playing) return playing;
  const ready = vids.find((v) => v.readyState > 0 || v.src || v.currentSrc);
  if (ready) return ready;
  return vids[0] || document.querySelector('audio') || null;
}

function getMediaState() {
  const m = getMediaElement();
  if (!m) {
    return { hasMedia: false, paused: true, muted: false, volume: 1, playbackRate: 1, currentTime: 0, duration: 0 };
  }
  return {
    hasMedia: true,
    paused: Boolean(m.paused),
    muted: Boolean(m.muted),
    volume: Number((m.volume ?? 1).toFixed(2)),
    playbackRate: Number((m.playbackRate ?? 1).toFixed(2)),
    currentTime: Math.floor(m.currentTime || 0),
    duration: Number.isFinite(m.duration) ? Math.floor(m.duration) : 0,
  };
}

function extractSocialContent(platform, { blocks, headings, links, images, seenText, seenLinks }) {
  const addPostBlock = (label, text) => {
    const cleaned = cleanText(text);
    if (!cleaned || seenText.has(cleaned)) return;
    seenText.add(cleaned);
    blocks.push({
      id: `block-${blocks.length + 1}`,
      type: 'paragraph',
      text: label ? `${label}: ${cleaned}` : cleaned,
      sectionTitle: `${platform.toUpperCase()} Feed`,
      links: [],
    });
  };

  if (platform === 'youtube') {
    const ytTitle = cleanText(document.querySelector('h1.ytd-watch-metadata, #title h1')?.textContent || '');
    const channel = cleanText(document.querySelector('#owner #channel-name, ytd-channel-name #text')?.textContent || '');
    const desc = cleanText(document.querySelector('#description-inline-expander, #attributed-snippet-text')?.textContent || '');
    if (ytTitle) addPostBlock('Now playing', `${ytTitle}${channel ? ' by ' + channel : ''}`);
    if (desc) addPostBlock('Video description', desc.slice(0, 500));

    document.querySelectorAll('ytd-video-renderer a#video-title, ytd-compact-video-renderer a#video-title, a#video-title-link').forEach((a) => {
      if (links.length >= 90) return;
      const href = a.href;
      const t = cleanText(a.textContent || a.getAttribute('title') || '');
      if (href && t && !seenLinks.has(href)) {
        seenLinks.add(href);
        links.unshift({ index: 1, text: t, href, region: 'YouTube Video' });
      }
    });
    links.forEach((l, i) => (l.index = i + 1));
    return;
  }

  if (platform === 'x') {
    document.querySelectorAll('article[data-testid="tweet"]').forEach((tweet, idx) => {
      if (idx >= 20) return;
      const author = cleanText(tweet.querySelector('[data-testid="User-Name"]')?.textContent || '');
      const body = cleanText(tweet.querySelector('[data-testid="tweetText"]')?.textContent || '');
      const imgAlts = [...tweet.querySelectorAll('img[alt]')]
        .map((img) => cleanText(img.alt))
        .filter((alt) => alt && alt !== 'Image' && alt.length > 4);
      const summary = `${body}${imgAlts.length ? ' [Image description: ' + imgAlts.join('; ') + ']' : ''}`;
      if (summary.trim()) addPostBlock(`Post ${idx + 1} by ${author || 'User'}`, summary);
    });
    return;
  }

  if (platform === 'instagram') {
    document.querySelectorAll('article').forEach((art, idx) => {
      if (idx >= 15) return;
      const text = cleanText(art.textContent || '');
      const alts = [...art.querySelectorAll('img[alt]')]
        .map((img) => cleanText(img.alt))
        .filter((a) => a.length > 6);
      if (alts.length > 0) {
        addPostBlock(`Instagram Post ${idx + 1} image description`, alts.join('; '));
      } else if (text.length > 20) {
        addPostBlock(`Instagram Post ${idx + 1}`, text.slice(0, 320));
      }
    });
    return;
  }

  if (platform === 'tiktok') {
    const author = cleanText(document.querySelector('[data-e2e="browse-username"], [data-e2e="video-author-uniqueid"], h3[data-e2e="video-author-uniqueid"]')?.textContent || '');
    const desc = cleanText(document.querySelector('[data-e2e="browse-video-desc"], [data-e2e="video-desc"]')?.textContent || '');
    const music = cleanText(document.querySelector('[data-e2e="browse-music"], [data-e2e="video-music"]')?.textContent || '');
    if (author || desc) {
      addPostBlock('TikTok video', `${author ? 'Creator ' + author + '. ' : ''}${desc}${music ? ' Audio: ' + music : ''}`);
    }
    document.querySelectorAll('[data-e2e="comment-level-1"]').forEach((c, idx) => {
      if (idx >= 10) return;
      addPostBlock(`Comment ${idx + 1}`, c.textContent);
    });
  }
}

function extractLiveExam(pageUrl, title) {
  const questions = [];
  const usedInputs = new Set();
  const containers = [
    ...document.querySelectorAll(
      'fieldset, [role="radiogroup"], [role="listitem"], .question, .que, [data-question], .quiz-question, .exam-question, .form-group'
    ),
  ];

  for (const box of containers) {
    if (questions.length >= 100) break;
    const nativeRadios = [...box.querySelectorAll('input[type="radio"]')].filter((el) => !usedInputs.has(el));
    const nativeChecks = [...box.querySelectorAll('input[type="checkbox"]')].filter((el) => !usedInputs.has(el));
    const ariaRadios = [...box.querySelectorAll('[role="radio"]')].filter((el) => !usedInputs.has(el));
    const ariaChecks = [...box.querySelectorAll('[role="checkbox"]')].filter((el) => !usedInputs.has(el));
    const textInput = [...box.querySelectorAll('textarea, input[type="text"], input[type="number"], select, [role="textbox"]')].find(
      (el) => !usedInputs.has(el)
    );

    const radios = nativeRadios.length > 0 ? nativeRadios : ariaRadios;
    const checks = nativeChecks.length > 0 ? nativeChecks : ariaChecks;
    if (radios.length === 0 && checks.length === 0 && !textInput) continue;

    const promptEl =
      box.querySelector('legend, h2, h3, h4, .qtext, .prompt, .question-text, [role="heading"]') ||
      box.querySelector('p, .title, label');
    const prompt = cleanText(box.getAttribute('aria-label') || promptEl?.textContent || '');
    if (!prompt) continue;

    const qId = `q-${questions.length + 1}`;
    if (radios.length > 0 || checks.length > 0) {
      const inputs = radios.length > 0 ? radios : checks;
      const options = inputs.map((inp, idx) => {
        usedInputs.add(inp);
        inp.dataset.naviExamQ = qId;
        const key = String.fromCharCode(65 + idx);
        inp.dataset.naviExamOpt = key;
        const lbl = resolveLabel(inp.closest('label') || (inp.id ? document.querySelector(`label[for="${inp.id}"]`) : null) || inp);
        return {
          key,
          label: lbl || `Option ${key}`,
          value: inp.value || inp.getAttribute('data-value') || lbl || key,
          inputName: inp.name || qId,
          inputId: inp.id || '',
        };
      });
      questions.push({
        index: questions.length + 1,
        id: qId,
        prompt,
        type: radios.length > 0 ? 'mcq' : 'checkbox',
        inputName: inputs[0].name || qId,
        options,
        selectedAnswer: null,
        confirmed: false,
      });
    } else if (textInput) {
      usedInputs.add(textInput);
      textInput.dataset.naviExamQ = qId;
      questions.push({
        index: questions.length + 1,
        id: qId,
        prompt,
        type: 'text',
        inputName: textInput.name || qId,
        options: [],
        selectedAnswer: null,
        confirmed: false,
      });
    }
  }

  if (questions.length === 0) return null;
  const form = document.querySelector('form');
  return {
    title,
    url: pageUrl,
    isOffline: false,
    formAction: form?.action || pageUrl,
    formMethod: (form?.method || 'POST').toUpperCase(),
    questions,
    submitted: false,
    submissionReceipt: null,
  };
}

function applyA11yStyles(opts) {
  let styleEl = document.getElementById('navi-a11y-overrides');
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = 'navi-a11y-overrides';
    (document.head || document.documentElement).appendChild(styleEl);
  }

  const rules = [
    `*:focus-visible { outline: 3px solid #780026 !important; outline-offset: 2px !important; }`,
    `[data-navi-active="true"] { outline: 3px solid #780026 !important; background: rgba(120, 0, 38, 0.08) !important; border-radius: 8px !important; transition: background 150ms ease-out; }`,
  ];

  if (opts?.highContrast) {
    if (opts.theme === 'dark') {
      rules.push(`html, body { background: #1D1011 !important; color: #F6DDDE !important; }`);
      rules.push(`a { color: #81D1F0 !important; text-decoration: underline !important; }`);
    } else {
      rules.push(`html, body { background: #FFF8F7 !important; color: #251819 !important; }`);
      rules.push(`a { color: #780026 !important; text-decoration: underline !important; }`);
    }
  }

  if (opts?.dyslexiaSpacing) {
    rules.push(`body, p, li { letter-spacing: 0.04em !important; word-spacing: 0.12em !important; line-height: 1.75 !important; }`);
  }

  styleEl.textContent = rules.join('\n');
}

ipcRenderer.on('navi:extract-live-dom', () => {
  try {
    const data = extractLiveDom();
    ipcRenderer.sendToHost('navi:dom-extracted', data);
  } catch (err) {
    ipcRenderer.sendToHost('navi:dom-error', err.message);
  }
});

ipcRenderer.on('navi:click-element', (_event, { btnId, label }) => {
  let target = btnId ? document.querySelector(`[data-navi-btn-id="${btnId}"]`) : null;
  if (!target && label) {
    const q = label.toLowerCase();
    const candidates = document.querySelectorAll('button, [role="button"], a[href], input[type="submit"]');
    for (const el of candidates) {
      if (resolveLabel(el).toLowerCase().includes(q)) {
        target = el;
        break;
      }
    }
  }
  if (target) {
    target.focus();
    target.click();
    setTimeout(() => {
      try {
        ipcRenderer.sendToHost('navi:dom-extracted', extractLiveDom());
      } catch {
        // ignore
      }
    }, 600);
  }
});

ipcRenderer.on('navi:highlight-block', (_event, blockId) => {
  document.querySelectorAll('[data-navi-active="true"]').forEach((el) => {
    el.removeAttribute('data-navi-active');
  });
  if (!blockId) return;
  const target = document.querySelector(`[data-navi-block-id="${blockId}"]`);
  if (target) {
    target.setAttribute('data-navi-active', 'true');
    target.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
});

ipcRenderer.on('navi:apply-a11y-styles', (_event, opts) => {
  applyA11yStyles(opts);
});

ipcRenderer.on('navi:fill-exam-answer', (_event, { questionId, inputName, answer, optionKey, optionLabel }) => {
  const byQ = questionId ? [...document.querySelectorAll(`[data-navi-exam-q="${CSS.escape(questionId)}"]`)] : [];
  const byName = inputName ? [...document.querySelectorAll(`[name="${CSS.escape(inputName)}"]`)] : [];
  const inputs = byQ.length > 0 ? byQ : byName;
  for (const inp of inputs) {
    const role = (inp.getAttribute('role') || '').toLowerCase();
    const type = (inp.type || inp.tagName.toLowerCase()).toLowerCase();
    if (type === 'radio' || type === 'checkbox' || role === 'radio' || role === 'checkbox') {
      const lbl = resolveLabel(inp.closest('label') || (inp.id ? document.querySelector(`label[for="${inp.id}"]`) : null) || inp);
      const keyMatch = optionKey && inp.dataset.naviExamOpt === optionKey;
      const valMatch = (inp.value || '').toLowerCase() === String(answer || '').toLowerCase();
      const lblMatch = optionLabel && lbl.toLowerCase().includes(optionLabel.toLowerCase());
      if (keyMatch || valMatch || lblMatch) {
        if ('checked' in inp) inp.checked = true;
        inp.click();
        inp.dispatchEvent(new Event('change', { bubbles: true }));
      }
    } else if (role === 'textbox' && inp.isContentEditable) {
      inp.focus();
      inp.textContent = String(answer || '');
      inp.dispatchEvent(new Event('input', { bubbles: true }));
    } else {
      inp.value = String(answer || '');
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      inp.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }
});

ipcRenderer.on('navi:submit-exam-form', () => {
  const submitBtn = document.querySelector('button[type="submit"], input[type="submit"]');
  if (submitBtn) {
    submitBtn.click();
    return;
  }
  const form = document.querySelector('form');
  if (form) form.submit();
});

ipcRenderer.on('navi:media-control', (_event, cmd = {}) => {
  const m = getMediaElement();
  let announcement = '';

  switch (cmd.action) {
    case 'play':
      if (m) m.play().catch(() => {});
      announcement = m ? 'Video playing.' : 'No video player detected on this page.';
      break;
    case 'pause':
      if (m) m.pause();
      announcement = m ? 'Video paused.' : 'No video player detected on this page.';
      break;
    case 'toggle':
      if (m) {
        if (m.paused) {
          m.play().catch(() => {});
          announcement = 'Video playing.';
        } else {
          m.pause();
          announcement = 'Video paused.';
        }
      } else {
        announcement = 'No video player detected on this page.';
      }
      break;
    case 'mute':
      if (m) m.muted = true;
      announcement = 'Video muted.';
      break;
    case 'unmute':
      if (m) m.muted = false;
      announcement = 'Video unmuted.';
      break;
    case 'volume_up':
      if (m) m.volume = Math.min(1, Number((m.volume + 0.15).toFixed(2)));
      announcement = m ? `Volume ${Math.round(m.volume * 100)} percent.` : 'No media found.';
      break;
    case 'volume_down':
      if (m) m.volume = Math.max(0, Number((m.volume - 0.15).toFixed(2)));
      announcement = m ? `Volume ${Math.round(m.volume * 100)} percent.` : 'No media found.';
      break;
    case 'set_speed': {
      const nextRate = Math.max(0.25, Math.min(2.0, Number(cmd.rate || 1.0)));
      if (m) m.playbackRate = nextRate;
      announcement = m ? `Video playback speed set to ${nextRate}x.` : 'No video player detected.';
      break;
    }
    case 'delta_speed': {
      if (m) {
        const nextRate = Math.max(0.25, Math.min(2.0, Number((m.playbackRate + Number(cmd.delta || 0.25)).toFixed(2))));
        m.playbackRate = nextRate;
        announcement = `Video playback speed set to ${nextRate}x.`;
      } else {
        announcement = 'No video player detected.';
      }
      break;
    }
    case 'seek_relative': {
      if (m) {
        const target = Math.max(0, (m.currentTime || 0) + Number(cmd.seconds || 0));
        m.currentTime = Number.isFinite(m.duration) ? Math.min(m.duration, target) : target;
        announcement = `Jumped to ${Math.floor(m.currentTime)} seconds.`;
      } else {
        announcement = 'No video player detected.';
      }
      break;
    }
    case 'seek_absolute': {
      if (m) {
        const target = Math.max(0, Number(cmd.seconds || 0));
        m.currentTime = Number.isFinite(m.duration) ? Math.min(m.duration, target) : target;
        announcement = `Seeked to ${Math.floor(m.currentTime)} seconds.`;
      } else {
        announcement = 'No video player detected.';
      }
      break;
    }
    case 'captions': {
      const ytSub = document.querySelector('.ytp-subtitles-button');
      if (ytSub) {
        ytSub.click();
        announcement = 'Toggled captions.';
      } else if (m?.textTracks?.length) {
        const track = m.textTracks[0];
        track.mode = track.mode === 'showing' ? 'hidden' : 'showing';
        announcement = `Captions ${track.mode}.`;
      } else {
        announcement = 'No captions button found on this player.';
      }
      break;
    }
    case 'like': {
      const likeBtn = document.querySelector(
        'like-button-view-model button, [data-testid="like"], [data-e2e="like-icon"], button[aria-label*="like" i]'
      );
      if (likeBtn) {
        likeBtn.click();
        announcement = 'Liked current video or post.';
      } else {
        announcement = 'Like button not found on current view.';
      }
      break;
    }
    case 'next': {
      const ytNext = document.querySelector('.ytp-next-button');
      const tiktokNext = document.querySelector('[data-e2e="arrow-right"], button[aria-label*="Next" i]');
      if (ytNext) {
        ytNext.click();
        announcement = 'Moving to next video.';
      } else if (tiktokNext) {
        tiktokNext.click();
        announcement = 'Moving to next item.';
      } else {
        window.scrollBy({ top: Math.round(window.innerHeight * 0.8), behavior: 'smooth' });
        announcement = 'Scrolled to next post.';
      }
      setTimeout(() => {
        try {
          ipcRenderer.sendToHost('navi:dom-extracted', extractLiveDom());
        } catch {
          // ignore
        }
      }, 900);
      break;
    }
    case 'prev': {
      const prevBtn = document.querySelector('.ytp-prev-button, [data-e2e="arrow-left"], button[aria-label*="Previous" i]');
      if (prevBtn) {
        prevBtn.click();
        announcement = 'Moving to previous item.';
      } else {
        window.scrollBy({ top: -Math.round(window.innerHeight * 0.8), behavior: 'smooth' });
        announcement = 'Scrolled to previous post.';
      }
      break;
    }
    case 'status':
    default:
      break;
  }

  ipcRenderer.sendToHost('navi:media-status', {
    announcement,
    mediaState: getMediaState(),
  });
});
