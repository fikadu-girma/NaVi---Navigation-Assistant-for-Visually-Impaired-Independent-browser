/**
 * Semantic HTML -> Accessible Reader Model extractor.
 * Works both in Node (via linkedom + @mozilla/readability) and in browser DOM.
 */

const TRACKING_PARAMS = [
  'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content',
  'fbclid', 'gclid', 'mc_cid', 'mc_eid', 'ref_src', 'igshid',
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
  if (trimmed.startsWith('navi://')) return { type: 'internal', url: trimmed };

  const hasProtocol = /^https?:\/\//i.test(trimmed);
  if (hasProtocol) {
    return { type: 'url', url: stripTrackingParams(trimmed) };
  }

  // Detect domain-like inputs (e.g. "wikipedia.org", "localhost:3000", "en.wikipedia.org/wiki/Sound")
  const looksLikeDomain =
    !/\s/.test(trimmed) &&
    (/^localhost(:\d+)?(\/.*)?$/i.test(trimmed) ||
      /^[a-z0-9-]+(\.[a-z0-9-]+)+(:\d+)?(\/.*)?$/i.test(trimmed));

  if (looksLikeDomain) {
    return { type: 'url', url: stripTrackingParams(`https://${trimmed}`) };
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

function synthesizeImageDescription(imgEl, baseUrl, figureCaption) {
  const alt = cleanText(imgEl.getAttribute?.('alt') || imgEl.alt || '');
  const title = cleanText(imgEl.getAttribute?.('title') || imgEl.title || '');
  const ariaLabel = cleanText(imgEl.getAttribute?.('aria-label') || '');
  const src = resolveUrl(imgEl.getAttribute?.('src') || imgEl.src || '', baseUrl);

  if (alt && alt.length > 8) {
    return alt;
  }
  if (ariaLabel && ariaLabel.length > 8) {
    return ariaLabel;
  }
  if (figureCaption && figureCaption.length > 8) {
    return figureCaption;
  }
  if (title && title.length > 5) {
    return `Image titled: ${title}`;
  }

  // Derive readable label from image filename if no alt text was provided by the author
  try {
    const pathname = new URL(src).pathname;
    const filename = pathname.split('/').pop() || '';
    const cleaned = decodeURIComponent(filename)
      .replace(/\.[a-z0-9]{2,5}$/i, '')
      .replace(/[-_]+/g, ' ')
      .replace(/\b\d{3,4}px\b/gi, '')
      .trim();
    if (cleaned && cleaned.length > 3 && !/^(img|image|photo|dsc|pxl|\d+)$/i.test(cleaned)) {
      return `Webpage image without author alt text. Filename suggests: ${cleaned}.`;
    }
  } catch {
    // ignore URL parse error
  }

  return 'Webpage image with no alt description provided by the site.';
}

/**
 * Extract structured accessible content from a Document object.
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

  // Run Readability on a cloned document if available so we preserve original DOM links/images too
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

  // Pick root container for semantic walking
  const contentRoot =
    doc.querySelector('main, article, [role="main"], #mw-content-text, #content, .post-content') ||
    doc.body ||
    doc.documentElement;

  const blocks = [];
  const headings = [];
  const images = [];
  const links = [];
  const seenText = new Set();
  const seenImgSrc = new Set();
  let currentSection = titleFromDoc;

  const isHidden = (el) => {
    if (!el || !el.getAttribute) return false;
    if (el.getAttribute('aria-hidden') === 'true') return true;
    const style = (el.getAttribute('style') || '').toLowerCase();
    return style.includes('display:none') || style.includes('visibility:hidden');
  };

  // Extract landmarks
  const landmarks = [];
  const landmarkNodes = doc.querySelectorAll(
    'main, nav, header, footer, aside, [role="main"], [role="navigation"], [role="search"], [role="banner"], [role="contentinfo"]'
  );
  for (const lm of landmarkNodes) {
    if (landmarks.length >= 12) break;
    const role = lm.getAttribute('role') || lm.tagName.toLowerCase();
    const label = cleanText(lm.getAttribute('aria-label') || '');
    landmarks.push({ role, label: label || role });
  }

  // Collect useful links from the content area
  const linkNodes = contentRoot ? contentRoot.querySelectorAll('a[href]') : [];
  for (const a of linkNodes) {
    if (links.length >= 60) break;
    const href = resolveUrl(a.getAttribute('href'), pageUrl);
    const text = cleanText(a.textContent);
    if (!href || !text || text.length < 2) continue;
    if (href.startsWith('javascript:') || href.startsWith('#')) continue;
    if (!links.some((l) => l.href === href)) {
      links.push({ text: text.slice(0, 120), href });
    }
  }

  // Walk semantic blocks in reading order
  const semanticSelector = 'h1, h2, h3, h4, p, li, blockquote, figure, pre';
  const candidates = contentRoot ? contentRoot.querySelectorAll(semanticSelector) : [];

  for (const el of candidates) {
    if (blocks.length >= 120) break;
    if (isHidden(el)) continue;

    // Skip navigation/footer chrome if inside nav/footer unless no main exists
    if (el.closest && (el.closest('nav, footer, .navbox, .sidebar, script, style, noscript'))) {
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
      const description = synthesizeImageDescription(img, pageUrl, caption);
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

    // Avoid duplicating nested <p> inside <li> or <blockquote>
    if (tag === 'li' && el.querySelector('p')) continue;

    const text = cleanText(el.textContent);
    if (!text || text.length < 28 || seenText.has(text)) continue;
    seenText.add(text);

    // Collect inline links inside this paragraph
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

  // Fallback: if Readability parsed content and our semantic walk got fewer than 2 paragraphs
  const paragraphCount = blocks.filter((b) => b.type === 'paragraph' || b.type === 'quote' || b.type === 'list').length;
  if (paragraphCount < 2 && article?.textContent) {
    const rawParas = article.textContent
      .split(/\n{2,}/)
      .map(cleanText)
      .filter((t) => t.length >= 30);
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

  // Also scan standalone content images if none were inside <figure>
  if (images.length < 4 && contentRoot) {
    for (const img of contentRoot.querySelectorAll('img')) {
      if (images.length >= 4) break;
      if (img.closest && img.closest('nav, footer, .sidebar')) continue;
      const src = resolveUrl(img.getAttribute('src') || img.getAttribute('data-src'), pageUrl);
      if (!src || src.startsWith('data:') || seenImgSrc.has(src)) continue;
      const width = Number(img.getAttribute('width') || 0);
      const height = Number(img.getAttribute('height') || 0);
      if ((width > 0 && width < 80) || (height > 0 && height < 80)) continue;
      if (/icon|logo|sprite|avatar|badge|pixel/i.test(src)) continue;
      seenImgSrc.add(src);
      const description = synthesizeImageDescription(img, pageUrl, '');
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
  }

  // Final safety fallback if the page is sparse (e.g. search portal)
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

  return {
    url: pageUrl,
    title: finalTitle,
    siteName,
    byline: article?.byline ? cleanText(article.byline) : metaDescription,
    isSecure: pageUrl.startsWith('https://') || pageUrl.startsWith('navi://'),
    headings,
    landmarks,
    images,
    links: links.slice(0, 35),
    blocks,
    speakableBlocks: blocks.filter((b) => b.type === 'paragraph' || b.type === 'quote' || b.type === 'list'),
  };
}
