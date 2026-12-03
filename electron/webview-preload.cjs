const { ipcRenderer } = require('electron');

function cleanText(text) {
  return (text || '').replace(/\s+/g, ' ').trim();
}

function extractLiveDom() {
  const url = window.location.href;
  const title = cleanText(document.title) || url;
  const siteName = window.location.hostname.replace(/^www\./, '') || 'Webpage';
  const root = document.querySelector('main, article, [role="main"]') || document.body;

  const headings = [];
  const blocks = [];
  const images = [];
  const links = [];
  const landmarks = [];
  const seenText = new Set();
  const seenImgs = new Set();
  let currentSection = title;

  document
    .querySelectorAll('main, nav, header, footer, aside, [role="main"], [role="navigation"], [role="search"]')
    .forEach((lm) => {
      if (landmarks.length >= 12) return;
      landmarks.push({
        role: lm.getAttribute('role') || lm.tagName.toLowerCase(),
        label: cleanText(lm.getAttribute('aria-label') || '') || lm.tagName.toLowerCase(),
      });
    });

  if (root) {
    root.querySelectorAll('a[href]').forEach((a) => {
      if (links.length >= 40) return;
      const href = a.href;
      const text = cleanText(a.textContent);
      if (href && text && text.length > 1 && !href.startsWith('javascript:') && !links.some((l) => l.href === href)) {
        links.push({ text: text.slice(0, 120), href });
      }
    });

    root.querySelectorAll('h1, h2, h3, h4, p, li, blockquote, figure').forEach((el) => {
      if (blocks.length >= 120) return;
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
      if (!text || text.length < 28 || seenText.has(text)) return;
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

  return {
    url,
    title,
    siteName,
    byline: cleanText(document.querySelector('meta[name="description"]')?.content || ''),
    isSecure: url.startsWith('https://'),
    headings,
    landmarks,
    images,
    links,
    blocks,
    speakableBlocks: blocks.filter((b) => b.type === 'paragraph' || b.type === 'quote' || b.type === 'list'),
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
