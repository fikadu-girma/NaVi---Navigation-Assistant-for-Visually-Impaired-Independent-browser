import JSZip from 'jszip';
import { extractExamFromDocument, extractExamFromText } from './exam-engine.js';
import { extractPageFromDocument } from './extractor.js';

function cleanText(text) {
  return (text || '').replace(/\s+/g, ' ').trim();
}

function buildOverview(title, docTypeLabel, sectionCount, blockCount, firstText, extraNote = '') {
  const lead = cleanText(firstText).split(/(?<=[.!?])\s+/)[0] || '';
  return {
    summaryLine: `${title} (${docTypeLabel}). ${lead}`,
    inventoryLine: `Contains ${sectionCount} sections and ${blockCount} readable blocks.${extraNote ? ` ${extraNote}` : ''}`,
    spokenBriefing: `Opened ${docTypeLabel}: ${title}. ${sectionCount} sections, ${blockCount} readable paragraphs.${extraNote ? ' ' + extraNote : ''}`,
  };
}

/**
 * Parse a .pptx PowerPoint buffer into an accessible Navi PageModel.
 * Accepts an xmlParseFn: (xmlStr) => Document (linkedom parseHTML or browser DOMParser).
 */
export async function parsePptxBuffer(arrayBuffer, fileName, xmlParseFn) {
  const zip = await JSZip.loadAsync(arrayBuffer);
  const slidePaths = Object.keys(zip.files)
    .filter((p) => /^ppt\/slides\/slide\d+\.xml$/i.test(p))
    .sort((a, b) => {
      const na = Number(a.match(/slide(\d+)\.xml/i)?.[1] || 0);
      const nb = Number(b.match(/slide(\d+)\.xml/i)?.[1] || 0);
      return na - nb;
    });

  const blocks = [];
  const headings = [];
  const images = [];
  const icons = [];
  const slideTexts = [];

  for (let i = 0; i < slidePaths.length; i++) {
    const slideNum = i + 1;
    const xmlStr = await zip.files[slidePaths[i]].async('string');
    const doc = xmlParseFn(xmlStr);

    // Extract text paragraphs from <a:p> elements (fallback to <a:t> if parser strips namespaces)
    const pNodes = doc.querySelectorAll('p, a\\:p');
    const paragraphs = [];
    for (const p of pNodes) {
      const text = cleanText(p.textContent);
      if (text && !paragraphs.includes(text)) {
        paragraphs.push(text);
      }
    }
    if (paragraphs.length === 0) {
      const tNodes = doc.querySelectorAll('t, a\\:t');
      const fallback = cleanText([...tNodes].map((n) => n.textContent).join(' '));
      if (fallback) paragraphs.push(fallback);
    }

    // Extract embedded image / shape alt descriptions (<p:cNvPr descr="..." name="...">)
    for (const cnv of doc.querySelectorAll('cNvPr, p\\:cNvPr')) {
      const descr = cleanText(cnv.getAttribute?.('descr') || '');
      const name = cleanText(cnv.getAttribute?.('name') || '');
      if (descr && descr.length > 3) {
        images.push({
          id: `img-${images.length + 1}`,
          src: '',
          alt: descr,
          caption: `Slide ${slideNum} • ${name || 'Slide visual'}`,
          aiDescription: descr,
        });
      }
    }

    // Check matching speaker notes (ppt/notesSlides/notesSlideN.xml)
    const notePath = `ppt/notesSlides/notesSlide${slideNum}.xml`;
    let notesText = '';
    if (zip.files[notePath]) {
      const noteXml = await zip.files[notePath].async('string');
      const noteDoc = xmlParseFn(noteXml);
      const rawNote = cleanText(noteDoc.documentElement?.textContent || '');
      if (rawNote && !/^\d+$/.test(rawNote)) {
        notesText = rawNote;
      }
    }

    const slideTitle = paragraphs[0] ? `Slide ${slideNum}: ${paragraphs[0].slice(0, 90)}` : `Slide ${slideNum}`;
    const headingId = `heading-${headings.length + 1}`;
    headings.push({ id: headingId, level: 2, text: slideTitle, blockIndex: blocks.length });
    blocks.push({
      id: `block-${blocks.length + 1}`,
      headingId,
      type: 'heading',
      level: 2,
      text: slideTitle,
      sectionTitle: slideTitle,
    });

    const bodyLines = paragraphs.length > 1 ? paragraphs.slice(1) : paragraphs;
    for (const line of bodyLines) {
      blocks.push({
        id: `block-${blocks.length + 1}`,
        type: 'paragraph',
        text: line,
        sectionTitle: slideTitle,
        links: [],
      });
    }

    if (notesText) {
      blocks.push({
        id: `block-${blocks.length + 1}`,
        type: 'quote',
        text: `Speaker notes: ${notesText}`,
        sectionTitle: slideTitle,
        links: [],
      });
    }

    slideTexts.push([slideTitle, ...bodyLines, notesText].filter(Boolean).join('\n'));
  }

  const title = fileName.replace(/\.(pptx|ppt)$/i, '');
  const speakableBlocks = blocks.filter((b) => b.type === 'paragraph' || b.type === 'quote' || b.type === 'list');
  const fullText = slideTexts.join('\n');
  const detectedExam = extractExamFromText(title, fullText, `navi://document/${encodeURIComponent(fileName)}`);

  return {
    url: `navi://document/${encodeURIComponent(fileName)}`,
    title,
    siteName: `PowerPoint Study Deck • ${slidePaths.length} slides`,
    byline: `${slidePaths.length} slides extracted for study and voice navigation`,
    isSecure: true,
    documentType: 'pptx',
    slideCount: slidePaths.length,
    headings,
    landmarks: [{ role: 'main', label: 'PowerPoint slides' }],
    images,
    icons,
    buttons: [],
    forms: [],
    links: [],
    blocks,
    exam: detectedExam,
    siteOverview: buildOverview(
      title,
      'PowerPoint presentation',
      slidePaths.length,
      speakableBlocks.length,
      speakableBlocks[0]?.text || '',
      images.length > 0 ? `${images.length} slide visual descriptions included.` : ''
    ),
    speakableBlocks,
  };
}

/**
 * Fallback text extractor for legacy binary .ppt files (Office 97-2003).
 */
export function parseLegacyPptBuffer(arrayBuffer, fileName) {
  const bytes = new Uint8Array(arrayBuffer);
  // Extract UTF-16LE readable segments (PowerPoint TextCharsAtom records store UTF-16LE)
  const decoder = new TextDecoder('utf-16le', { fatal: false });
  const utf16Raw = decoder.decode(bytes);
  const chunks = utf16Raw
    .split(/[\x00-\x08\x0B-\x1F\uFFFD]+/)
    .map(cleanText)
    .filter((s) => s.length >= 10 && /[a-zA-Z\u1200-\u137F]{3,}/.test(s) && !/^[\x00-\x7F]*Root Entry/.test(s));

  const uniqueChunks = [...new Set(chunks)].slice(0, 120);
  const title = fileName.replace(/\.ppt$/i, '');
  const blocks = [
    { id: 'block-1', headingId: 'heading-1', type: 'heading', level: 2, text: 'Extracted PowerPoint content', sectionTitle: title },
    ...uniqueChunks.map((text, idx) => ({
      id: `block-${idx + 2}`,
      type: 'paragraph',
      text,
      sectionTitle: title,
      links: [],
    })),
  ];
  const speakableBlocks = blocks.filter((b) => b.type === 'paragraph');

  return {
    url: `navi://document/${encodeURIComponent(fileName)}`,
    title,
    siteName: 'PowerPoint (.ppt) Reader',
    byline: `${speakableBlocks.length} text sections extracted from legacy .ppt presentation`,
    isSecure: true,
    documentType: 'ppt',
    headings: [{ id: 'heading-1', level: 2, text: 'Extracted PowerPoint content', blockIndex: 0 }],
    landmarks: [{ role: 'main', label: 'Presentation content' }],
    images: [],
    icons: [],
    buttons: [],
    forms: [],
    links: [],
    blocks,
    exam: extractExamFromText(title, uniqueChunks.join('\n'), `navi://document/${encodeURIComponent(fileName)}`),
    siteOverview: buildOverview(title, 'PowerPoint file', 1, speakableBlocks.length, speakableBlocks[0]?.text || ''),
    speakableBlocks,
  };
}

/**
 * Parse a PDF book or exam paper using pdfjs-dist.
 */
export async function parsePdfBuffer(arrayBuffer, fileName, pdfjsLib) {
  const uint8 = arrayBuffer instanceof Uint8Array ? arrayBuffer : new Uint8Array(arrayBuffer);
  const loadingTask = pdfjsLib.getDocument({
    data: uint8,
    useWorkerFetch: false,
    isEvalSupported: false,
    verbosity: 0,
  });
  const pdf = await loadingTask.promise;

  const blocks = [];
  const headings = [];
  const allPageLines = [];
  const maxPages = Math.min(pdf.numPages, 250);

  for (let pageNum = 1; pageNum <= maxPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();

    // Group text items into lines by vertical Y coordinate
    const lines = [];
    let currentLine = [];
    let lastY = null;

    for (const item of content.items || []) {
      const str = item.str || '';
      if (!str.trim()) continue;
      const y = Math.round(item.transform?.[5] ?? 0);
      if (lastY !== null && Math.abs(y - lastY) > 6) {
        if (currentLine.length > 0) lines.push(cleanText(currentLine.join(' ')));
        currentLine = [];
      }
      currentLine.push(str);
      lastY = y;
    }
    if (currentLine.length > 0) {
      lines.push(cleanText(currentLine.join(' ')));
    }

    const pageTitle = `Page ${pageNum} of ${pdf.numPages}`;
    const headingId = `heading-${headings.length + 1}`;
    headings.push({ id: headingId, level: 2, text: pageTitle, blockIndex: blocks.length });
    blocks.push({
      id: `block-${blocks.length + 1}`,
      headingId,
      type: 'heading',
      level: 2,
      text: pageTitle,
      sectionTitle: pageTitle,
    });

    // Combine short consecutive lines into natural paragraphs for smooth TTS reading
    let paraBuf = [];
    const flushPara = () => {
      if (paraBuf.length === 0) return;
      const text = cleanText(paraBuf.join(' '));
      paraBuf = [];
      if (text.length >= 10) {
        blocks.push({
          id: `block-${blocks.length + 1}`,
          type: 'paragraph',
          text,
          sectionTitle: pageTitle,
          links: [],
        });
      }
    };

    for (const line of lines) {
      allPageLines.push(line);
      paraBuf.push(line);
      if (/[.!?።፧]$/.test(line) && paraBuf.join(' ').length >= 120) {
        flushPara();
      }
    }
    flushPara();
  }

  const title = fileName.replace(/\.pdf$/i, '');
  const speakableBlocks = blocks.filter((b) => b.type === 'paragraph');
  const detectedExam = extractExamFromText(title, allPageLines.join('\n'), `navi://document/${encodeURIComponent(fileName)}`);

  return {
    url: `navi://document/${encodeURIComponent(fileName)}`,
    title,
    siteName: `PDF Book Reader • ${pdf.numPages} pages`,
    byline: `${pdf.numPages} pages extracted • Say "Quiz me" to study or "Next heading" to jump pages`,
    isSecure: true,
    documentType: 'pdf',
    pageCount: pdf.numPages,
    headings,
    landmarks: [{ role: 'main', label: 'PDF book content' }],
    images: [],
    icons: [],
    buttons: [],
    forms: [],
    links: [],
    blocks,
    exam: detectedExam,
    siteOverview: buildOverview(
      title,
      'PDF book',
      pdf.numPages,
      speakableBlocks.length,
      speakableBlocks[0]?.text || '',
      detectedExam ? `Exam detected with ${detectedExam.questions.length} questions.` : ''
    ),
    speakableBlocks,
  };
}

/**
 * Parse local HTML, JSON, Markdown, or Text books & offline exams.
 */
export function parsePlainOrHtmlDocument(rawText, fileName, htmlParseFn = null) {
  const lower = (fileName || '').toLowerCase();
  const docUrl = `navi://document/${encodeURIComponent(fileName)}`;

  if ((lower.endsWith('.html') || lower.endsWith('.htm')) && htmlParseFn) {
    const doc = htmlParseFn(rawText);
    const page = extractPageFromDocument(doc, docUrl);
    const exam = extractExamFromDocument(doc, docUrl);
    if (exam) page.exam = exam;
    return page;
  }

  const title = fileName.replace(/\.(txt|md|json)$/i, '');
  const exam = extractExamFromText(title, rawText, docUrl);
  const paragraphs = rawText
    .split(/\r?\n\s*\r?\n/)
    .map(cleanText)
    .filter((p) => p.length >= 6);

  const blocks = [
    { id: 'block-1', headingId: 'heading-1', type: 'heading', level: 2, text: title, sectionTitle: title },
    ...paragraphs.slice(0, 200).map((text, idx) => ({
      id: `block-${idx + 2}`,
      type: 'paragraph',
      text,
      sectionTitle: title,
      links: [],
    })),
  ];
  const speakableBlocks = blocks.filter((b) => b.type === 'paragraph');

  return {
    url: docUrl,
    title,
    siteName: exam ? 'Offline Exam Paper' : 'Local Study Document',
    byline: exam
      ? `Offline exam with ${exam.questions.length} ordered questions ready for voice answering`
      : `${speakableBlocks.length} sections ready for read-aloud study`,
    isSecure: true,
    documentType: lower.endsWith('.json') ? 'json' : 'text',
    headings: [{ id: 'heading-1', level: 2, text: title, blockIndex: 0 }],
    landmarks: [{ role: 'main', label: 'Document content' }],
    images: [],
    icons: [],
    buttons: [],
    forms: [],
    links: [],
    blocks,
    exam,
    siteOverview: buildOverview(
      title,
      exam ? 'offline exam' : 'study document',
      1,
      speakableBlocks.length,
      speakableBlocks[0]?.text || '',
      exam ? `Contains ${exam.questions.length} questions. Say start exam to begin.` : ''
    ),
    speakableBlocks,
  };
}
