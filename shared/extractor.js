/**
 * Deep Semantic HTML -> Accessible Browser Model extractor.
 * Analyzes headings, paragraphs, lists, tables, buttons, forms/inputs,
 * navigation/content links, images, and UI icons for blind and visually impaired users.
 */

const TRACKING_PARAMS = [
  'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content',
  'fbclid', 'gclid', 'mc_cid', 'mc_eid', 'ref_src', 'igshid',
];

const ICON_CLASS_HINTS = [
  ['search', 'Search'],
  ['magnif', 'Search'],
  ['menu', 'Menu'],
  ['hamburger', 'Menu'],
  ['bars', 'Menu'],
  ['close', 'Close'],
  ['times', 'Close'],
  ['home', 'Home'],
  ['user', 'Account'],
  ['profile', 'Account'],
  ['login', 'Sign in'],
  ['cart', 'Shopping cart'],
  ['bag', 'Shopping bag'],
  ['bell', 'Notifications'],
  ['notif', 'Notifications'],
  ['setting', 'Settings'],
  ['gear', 'Settings'],
  ['cog', 'Settings'],
  ['share', 'Share'],
  ['heart', 'Favorite'],
  ['star', 'Bookmark'],
  ['bookmark', 'Bookmark'],
  ['play', 'Play'],
  ['pause', 'Pause'],
  ['volume', 'Audio'],
  ['mic', 'Microphone'],
  ['download', 'Download'],
  ['upload', 'Upload'],
  ['arrow-left', 'Back'],
  ['arrow-right', 'Next'],
  ['chevron-left', 'Previous'],
  ['chevron-right', 'Next'],
  ['chevron-down', 'Expand'],
  ['plus', 'Add'],
  ['minus', 'Remove'],
  ['trash', 'Delete'],
  ['edit', 'Edit'],
  ['mail', 'Email'],
  ['phone', 'Phone'],
  ['globe', 'Language'],
  ['lang', 'Language'],
  ['lock', 'Security'],
  ['info', 'Information'],
  ['help', 'Help'],
];

export function stripTrackingParams(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    for (const key of TRACKING_PARAMS) {
      parsed.searchParams.delete(key);
    }
    return parsed.toString();
  } catch {
    return rawUrl;
  }
}

export function normalizeUrlInput(input) {
  const trimmed = (input || '').trim();
  if (!trimmed) return { type: 'internal', url: 'navi://home' };
  if (/^navi:\/\//i.test(trimmed)) return { type: 'internal', url: trimmed };

  const hasProtocol = /^https?:\/\//i.test(trimmed);
  if (hasProtocol) {
    return { type: 'url', url: stripTrackingParams(trimmed) };
  }

  const noSpaces = !/\s/.test(trimmed);
  const isLocalhost = /^localhost(:\d+)?(\/.*)?$/i.test(trimmed);
  const isIpv4 = /^(?:\d{1,3}\.){3}\d{1,3}(:\d+)?(\/.*)?$/.test(trimmed);
  // Require at least one dot and a TLD ending in 2+ letters (avoids treating decimals like "3.14" as URLs)
  const isDomain = /^[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}(?::\d+)?(?:[/?#].*)?$/i.test(trimmed);

  if (noSpaces && (isLocalhost || isIpv4 || isDomain)) {
    const scheme = isLocalhost || isIpv4 ? 'http://' : 'https://';
    return { type: 'url', url: stripTrackingParams(`${scheme}${trimmed}`) };
  }

  return { type: 'search', query: trimmed };
}

function cleanText(text) {
  return (text || '').replace(/\s+/g, ' ').trim();
}

function resolveUrl(href, baseUrl) {
  if (!href) return '';
  try {
    return new URL(href, baseUrl).toString();
  } catch {
    return href;
  }
}

function getElementRegion(el) {
  if (!el || !el.closest) return 'Page';
  if (el.closest('header, [role="banner"]')) return 'Header';
  if (el.closest('nav, [role="navigation"]')) return 'Navigation';
  if (el.closest('main, article, [role="main"]')) return 'Main content';
  if (el.closest('aside, [role="complementary"]')) return 'Sidebar';
  if (el.closest('footer, [role="contentinfo"]')) return 'Footer';
  return 'Page';
}

function inferIconMeaning(el) {
  if (!el) return '';
  const aria = cleanText(el.getAttribute?.('aria-label') || '');
  if (aria) return aria;
  const title = cleanText(el.getAttribute?.('title') || '');
  if (title) return title;

  // Check SVG <title>
  if (el.tagName?.toLowerCase() === 'svg' || el.querySelector) {
    const svgTitle = cleanText(el.querySelector?.('title')?.textContent || '');
    if (svgTitle) return svgTitle;
  }

  const classStr = String(el.getAttribute?.('class') || el.className || '').toLowerCase();
  const idStr = String(el.getAttribute?.('id') || '').toLowerCase();
  const combined = `${classStr} ${idStr}`;

  // Material Symbols / Material Icons often store ligature name as textContent (e.g. "search", "arrow_forward")
  if (combined.includes('material-icons') || combined.includes('material-symbols')) {
    const ligature = cleanText(el.textContent).replace(/_/g, ' ');
    if (ligature) return ligature.charAt(0).toUpperCase() + ligature.slice(1);
  }

  for (const [token, label] of ICON_CLASS_HINTS) {
    if (combined.includes(token)) return label;
  }

  return '';
}

function resolveControlLabel(el) {
  const aria = cleanText(el.getAttribute?.('aria-label') || '');
  if (aria) return aria;

  const title = cleanText(el.getAttribute?.('title') || '');
  const text = cleanText(el.textContent || '');
  if (text && text.length <= 100) return text;
  if (title) return title;

  const value = cleanText(el.getAttribute?.('value') || '');
  if (value) return value;

  const nestedImg = el.querySelector?.('img');
  if (nestedImg) {
    const imgAlt = cleanText(nestedImg.getAttribute?.('alt') || nestedImg.getAttribute?.('title') || '');
    if (imgAlt) return imgAlt;
  }

  const nestedIcon = el.querySelector?.('svg, span, i');
  const iconMeaning = inferIconMeaning(nestedIcon) || inferIconMeaning(el);
  if (iconMeaning) return iconMeaning;

  return '';
}

function synthesizeImageDescription(imgEl, baseUrl, figureCaption, surroundingText = '') {
  const alt = cleanText(imgEl.getAttribute?.('alt') || imgEl.alt || '');
  const title = cleanText(imgEl.getAttribute?.('title') || imgEl.title || '');
  const ariaLabel = cleanText(imgEl.getAttribute?.('aria-label') || '');
  const src = resolveUrl(imgEl.getAttribute?.('src') || imgEl.src || '', baseUrl);

  if (alt && alt.length > 4) return alt;
  if (ariaLabel && ariaLabel.length > 4) return ariaLabel;
  if (figureCaption && figureCaption.length > 4) return figureCaption;
  if (title && title.length > 4) return `Image titled: ${title}`;

  try {
    const pathname = new URL(src).pathname;
    const filename = pathname.split('/').pop() || '';
    const cleaned = decodeURIComponent(filename)
      .replace(/\.[a-z0-9]{2,5}$/i, '')
      .replace(/[-_]+/g, ' ')
      .replace(/\b\d{3,4}px\b/gi, '')
      .trim();
    if (cleaned && cleaned.length > 3 && !/^(img|image|photo|dsc|pxl|\d+)$/i.test(cleaned)) {
      return `Webpage image (${cleaned})${surroundingText ? ` near "${surroundingText.slice(0, 70)}"` : ''}.`;
    }
  } catch {
    // ignore URL parse error
  }

  return surroundingText
    ? `Webpage image accompanying: ${surroundingText.slice(0, 90)}.`
    : 'Webpage image with no alt description provided by the site.';
}

/**
 * Extract structured accessible content, buttons, links, forms, images, and icons from a Document.
 */
export function extractPageFromDocument(doc, pageUrl, ReadabilityClass = null) {
  const titleFromDoc =
    cleanText(doc.querySelector('meta[property="og:title"]')?.getAttribute('content')) ||
    cleanText(doc.title) ||
    pageUrl;

  const siteName =
    cleanText(doc.querySelector('meta[property="og:site_name"]')?.getAttribute('content')) ||
    (() => {
      try {
        return new URL(pageUrl).hostname.replace(/^www\./, '');
      } catch {
        return 'Webpage';
      }
    })();

  const metaDescription =
    cleanText(doc.querySelector('meta[name="description"]')?.getAttribute('content')) ||
    cleanText(doc.querySelector('meta[property="og:description"]')?.getAttribute('content')) ||
    '';

  let article = null;
  if (ReadabilityClass) {
    try {
      const clone = doc.cloneNode(true);
      const reader = new ReadabilityClass(clone, { charThreshold: 120 });
      article = reader.parse();
    } catch {
      article = null;
    }
  }

  const contentRoot =
    doc.querySelector('main, article, [role="main"], #mw-content-text, #content, .post-content') ||
    doc.body ||
    doc.documentElement;

  const blocks = [];
  const headings = [];
  const images = [];
  const icons = [];
  const links = [];
  const buttons = [];
  const forms = [];
  const seenText = new Set();
  const seenImgSrc = new Set();
  const seenIconLabels = new Set();
  const seenLinkHref = new Set();
  const seenButtonKeys = new Set();
  let currentSection = titleFromDoc;

  const isHidden = (el) => {
    if (!el || !el.getAttribute) return false;
    if (el.getAttribute('aria-hidden') === 'true') return true;
    const style = (el.getAttribute('style') || '').toLowerCase();
    return style.includes('display:none') || style.includes('visibility:hidden');
  };

  // 1. Landmarks
  const landmarks = [];
  const landmarkNodes = doc.querySelectorAll(
    'main, nav, header, footer, aside, [role="main"], [role="navigation"], [role="search"], [role="banner"], [role="contentinfo"]'
  );
  for (const lm of landmarkNodes) {
    if (landmarks.length >= 16) break;
    const role = lm.getAttribute('role') || lm.tagName.toLowerCase();
    const label = cleanText(lm.getAttribute('aria-label') || '');
    landmarks.push({ role, label: label || role });
  }

  // 2. Every button and interactive control across the entire website
  const buttonNodes = doc.querySelectorAll(
    'button, [role="button"], input[type="button"], input[type="submit"], input[type="reset"], summary, [role="tab"], [role="menuitem"]'
  );
  for (const btn of buttonNodes) {
    if (buttons.length >= 60) break;
    if (isHidden(btn)) continue;
    const label = resolveControlLabel(btn);
    if (!label) continue;
    const region = getElementRegion(btn);
    const key = `${region}:${label.toLowerCase()}`;
    if (seenButtonKeys.has(key)) continue;
    seenButtonKeys.add(key);

    const parentLink = btn.closest ? btn.closest('a[href]') : null;
    const rawHref = btn.getAttribute?.('formaction') || btn.getAttribute?.('data-href') || parentLink?.getAttribute?.('href') || '';
    const href = rawHref && !rawHref.startsWith('javascript:') ? resolveUrl(rawHref, pageUrl) : '';
    const nestedIcon = btn.querySelector?.('svg, span, i');
    const iconHint = inferIconMeaning(nestedIcon) || '';

    buttons.push({
      id: `btn-${buttons.length + 1}`,
      index: buttons.length + 1,
      label: label.slice(0, 100),
      region,
      iconHint,
      href,
      type: btn.getAttribute?.('type') || btn.tagName.toLowerCase(),
    });
  }

  // 3. Forms and input fields (search bars, text boxes, selects)
  const formNodes = doc.querySelectorAll('form');
  for (const form of formNodes) {
    if (forms.length >= 12) break;
    const action = resolveUrl(form.getAttribute?.('action') || pageUrl, pageUrl);
    const method = (form.getAttribute?.('method') || 'get').toUpperCase();
    const inputs = [];
    for (const inp of form.querySelectorAll('input, textarea, select')) {
      const type = (inp.getAttribute?.('type') || inp.tagName.toLowerCase()).toLowerCase();
      if (['hidden', 'submit', 'button', 'reset'].includes(type)) continue;
      const inpId = inp.getAttribute?.('id');
      const linkedLabel = inpId ? cleanText(doc.querySelector(`label[for="${inpId}"]`)?.textContent || '') : '';
      const label =
        cleanText(inp.getAttribute?.('aria-label') || '') ||
        linkedLabel ||
        cleanText(inp.getAttribute?.('placeholder') || '') ||
        cleanText(inp.getAttribute?.('name') || '') ||
        type;
      inputs.push({
        name: inp.getAttribute?.('name') || 'q',
        type,
        label: label.slice(0, 80),
      });
    }
    if (inputs.length > 0) {
      const isSearch =
        form.getAttribute?.('role') === 'search' ||
        inputs.some((i) => i.type === 'search' || /search|query|^q$/i.test(i.name) || /search/i.test(i.label));
      forms.push({
        id: `form-${forms.length + 1}`,
        action,
        method,
        isSearch,
        region: getElementRegion(form),
        inputs,
      });
    }
  }

  // 4. Every link/subpage across Navigation, Header, Main content, and Footer
  const allLinkNodes = doc.querySelectorAll('a[href]');
  for (const a of allLinkNodes) {
    if (links.length >= 90) break;
    const rawHref = a.getAttribute('href') || '';
    if (!rawHref || rawHref.startsWith('javascript:') || rawHref === '#') continue;
    const href = resolveUrl(rawHref, pageUrl);
    if (!href || seenLinkHref.has(href)) continue;

    let text = resolveControlLabel(a);
    if (!text) continue;
    seenLinkHref.add(href);

    links.push({
      index: links.length + 1,
      text: text.slice(0, 120),
      href,
      region: getElementRegion(a),
    });
  }

  // 5. Walk semantic content blocks in reading order (Headings, Paragraphs, Lists, Quotes, Figures, Tables)
  const semanticSelector = 'h1, h2, h3, h4, p, li, blockquote, figure, table, pre';
  const candidates = contentRoot ? contentRoot.querySelectorAll(semanticSelector) : [];

  for (const el of candidates) {
    if (blocks.length >= 160) break;
    if (isHidden(el)) continue;

    if (el.closest && el.closest('nav, footer, .navbox, .sidebar, script, style, noscript')) {
      continue;
    }

    const tag = el.tagName.toLowerCase();

    if (tag === 'figure') {
      const img = el.querySelector('img');
      if (!img) continue;
      const src = resolveUrl(img.getAttribute('src') || img.getAttribute('data-src'), pageUrl);
      if (!src || src.startsWith('data:image/svg') || seenImgSrc.has(src)) continue;
      seenImgSrc.add(src);
      const caption = cleanText(el.querySelector('figcaption')?.textContent || '');
      const description = synthesizeImageDescription(img, pageUrl, caption, currentSection);
      const imgObj = {
        id: `img-${images.length + 1}`,
        src,
        alt: cleanText(img.getAttribute('alt') || '') || description,
        caption: caption || `Figure ${images.length + 1}`,
        aiDescription: description,
      };
      images.push(imgObj);
      blocks.push({
        id: `block-${blocks.length + 1}`,
        type: 'image',
        sectionTitle: currentSection,
        ...imgObj,
      });
      continue;
    }

    if (tag === 'table') {
      const rows = [];
      for (const tr of el.querySelectorAll('tr')) {
        if (rows.length >= 10) break;
        const cells = [...tr.querySelectorAll('th, td')].map((c) => cleanText(c.textContent)).filter(Boolean);
        if (cells.length > 0) rows.push(cells.join(' | '));
      }
      if (rows.length > 0) {
        const tableText = `Table in ${currentSection}: ${rows.join('. ')}`.slice(0, 900);
        if (!seenText.has(tableText)) {
          seenText.add(tableText);
          blocks.push({
            id: `block-${blocks.length + 1}`,
            type: 'paragraph',
            text: tableText,
            sectionTitle: currentSection,
            links: [],
          });
        }
      }
      continue;
    }

    if (/^h[1-4]$/.test(tag)) {
      const text = cleanText(el.textContent);
      if (!text || text.length < 2 || seenText.has(`h:${text}`)) continue;
      seenText.add(`h:${text}`);
      const level = Number(tag.slice(1));
      currentSection = text;
      const headingId = `heading-${headings.length + 1}`;
      const blockIndex = blocks.length;
      headings.push({ id: headingId, level, text, blockIndex });
      blocks.push({
        id: `block-${blocks.length + 1}`,
        headingId,
        type: 'heading',
        level,
        text,
        sectionTitle: currentSection,
      });
      continue;
    }

    if (tag === 'li' && el.querySelector('p')) continue;

    const text = cleanText(el.textContent);
    if (!text || text.length < 24 || seenText.has(text)) continue;
    seenText.add(text);

    const inlineLinks = [];
    for (const a of el.querySelectorAll('a[href]')) {
      const href = resolveUrl(a.getAttribute('href'), pageUrl);
      const linkText = cleanText(a.textContent);
      if (href && linkText && !href.startsWith('javascript:')) {
        inlineLinks.push({ text: linkText, href });
      }
    }

    blocks.push({
      id: `block-${blocks.length + 1}`,
      type: tag === 'blockquote' ? 'quote' : tag === 'li' ? 'list' : 'paragraph',
      text,
      sectionTitle: currentSection,
      links: inlineLinks.slice(0, 8),
    });
  }

  // Readability fallback when primary walk finds few paragraphs
  const paragraphCount = blocks.filter((b) => b.type === 'paragraph' || b.type === 'quote' || b.type === 'list').length;
  if (paragraphCount < 2 && article?.textContent) {
    const rawParas = article.textContent
      .split(/\n{2,}/)
      .map(cleanText)
      .filter((t) => t.length >= 25);
    for (const p of rawParas.slice(0, 40)) {
      if (!seenText.has(p)) {
        seenText.add(p);
        blocks.push({
          id: `block-${blocks.length + 1}`,
          type: 'paragraph',
          text: p,
          sectionTitle: currentSection,
          links: [],
        });
      }
    }
  }

  // 6. Scan standalone content images + UI icons across the page
  for (const img of doc.querySelectorAll('img')) {
    const src = resolveUrl(img.getAttribute('src') || img.getAttribute('data-src'), pageUrl);
    if (!src || seenImgSrc.has(src)) continue;

    const width = Number(img.getAttribute('width') || 0);
    const height = Number(img.getAttribute('height') || 0);
    const isSmallOrIcon =
      (width > 0 && width <= 64) ||
      (height > 0 && height <= 64) ||
      /icon|logo|badge|avatar/i.test(`${src} ${img.getAttribute('class') || ''}`);

    if (isSmallOrIcon) {
      if (icons.length >= 25) continue;
      const alt = cleanText(img.getAttribute('alt') || img.getAttribute('title') || '');
      const region = getElementRegion(img);
      const label = alt ? `${alt} (${region})` : `Graphic icon (${region})`;
      if (!seenIconLabels.has(label.toLowerCase())) {
        seenIconLabels.add(label.toLowerCase());
        icons.push({ id: `icon-${icons.length + 1}`, label: alt || 'Graphic icon', region, kind: 'image-icon' });
      }
      continue;
    }

    if (images.length >= 12) continue;
    if (src.startsWith('data:')) continue;
    seenImgSrc.add(src);
    const description = synthesizeImageDescription(img, pageUrl, '', currentSection);
    const imgObj = {
      id: `img-${images.length + 1}`,
      src,
      alt: cleanText(img.getAttribute('alt') || '') || description,
      caption: `Figure ${images.length + 1}`,
      aiDescription: description,
    };
    images.push(imgObj);
    blocks.push({
      id: `block-${blocks.length + 1}`,
      type: 'image',
      sectionTitle: currentSection,
      ...imgObj,
    });
  }

  // Scan SVG & icon-font icons
  for (const iconEl of doc.querySelectorAll('svg, [class*="material-"], [class*="fa-"], [class*="icon-"]')) {
    if (icons.length >= 25) break;
    if (iconEl.getAttribute?.('aria-hidden') === 'true' && !iconEl.closest?.('button, a')) continue;
    const meaning = inferIconMeaning(iconEl);
    if (!meaning) continue;
    const region = getElementRegion(iconEl);
    const key = `${region}:${meaning.toLowerCase()}`;
    if (!seenIconLabels.has(key)) {
      seenIconLabels.add(key);
      icons.push({
        id: `icon-${icons.length + 1}`,
        label: meaning,
        region,
        kind: iconEl.tagName.toLowerCase() === 'svg' ? 'svg-icon' : 'ui-icon',
      });
    }
  }

  if (blocks.length === 0 && metaDescription) {
    blocks.push({
      id: 'block-1',
      type: 'paragraph',
      text: metaDescription,
      sectionTitle: titleFromDoc,
      links: [],
    });
  }

  const finalTitle = article?.title ? cleanText(article.title) : titleFromDoc;
  const firstPara = blocks.find((b) => b.type === 'paragraph')?.text || metaDescription || '';
  const leadSentence = firstPara.split(/(?<=[.!?])\s+/)[0] || '';

  const siteOverview = {
    summaryLine: leadSentence
      ? `${finalTitle} on ${siteName}. ${leadSentence}`
      : `Opened ${finalTitle} on ${siteName}.`,
    inventoryLine: `This page has ${headings.length} section headings, ${buttons.length} buttons, ${links.length} page links, ${images.length} images, ${icons.length} icons, and ${forms.length} forms.`,
    spokenBriefing: `Opened ${finalTitle} on ${siteName}. ${leadSentence ? leadSentence + ' ' : ''}Found ${headings.length} sections, ${buttons.length} buttons, ${links.length} links, ${images.length} images, and ${icons.length} icons.`,
  };

  return {
    url: pageUrl,
    title: finalTitle,
    siteName,
    byline: article?.byline ? cleanText(article.byline) : metaDescription,
    isSecure: pageUrl.startsWith('https://') || pageUrl.startsWith('navi://'),
    headings,
    landmarks,
    images,
    icons,
    buttons,
    forms,
    links,
    blocks,
    siteOverview,
    speakableBlocks: blocks.filter((b) => b.type === 'paragraph' || b.type === 'quote' || b.type === 'list'),
  };
}
