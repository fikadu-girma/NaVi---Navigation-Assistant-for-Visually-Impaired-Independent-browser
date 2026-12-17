import assert from 'node:assert/strict';
import http from 'node:http';
import { parseHTML } from 'linkedom';
import { Readability } from '@mozilla/readability';
import JSZip from 'jszip';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import { extractPageFromDocument, normalizeUrlInput, stripTrackingParams } from '../shared/extractor.js';
import { detectSocialPlatform, extractYouTubeVideoId, fetchAndExtractPage, getSearchSuggestions, parseYouTubeSearchHtml, submitOnlineExam } from '../shared/web-service.js';
import {
  answerQuestion,
  buildElementDirectorySpeech,
  buildSearchResultsSpeech,
  explainSimply,
  extractKeyTerms,
  matchPageElement,
  parseVoiceCommand,
  summarizePage,
} from '../shared/ai-engine.js';
import {
  buildGuidePage,
  buildHomePage,
  buildPracticeExamPage,
  buildSearchResultsPage,
  buildWelcomePage,
  buildYouTubeSearchPage,
  getNavigationGuideSections,
  getQuickSites,
  NAVIGATION_GUIDE_SECTIONS,
} from '../shared/default-pages.js';
import { getLanguageMeta, normalizeAppLanguage, SUPPORTED_LANGUAGES, t, TRANSLATIONS } from '../shared/i18n.js';
import { DEFAULT_GEMINI_MODEL, handleExternalAI } from '../shared/external-ai.js';
import { detectDocumentKind, parseDocumentBuffer, parsePdfBuffer, parsePlainOrHtmlDocument, parsePptxBuffer } from '../shared/document-reader.js';
import {
  extractExamFromDocument,
  extractExamFromText,
  formatExamReviewSpeech,
  formatQuestionForSpeech,
  generateStudyQuizFromPage,
  gradeAndSummarizeSubmission,
  parseExamVoiceReply,
} from '../shared/exam-engine.js';
import {
  filterVoicesByPreferences,
  inferVoiceGender,
  MAX_SPEECH_SPEED,
  MIN_SPEECH_SPEED,
  prepareSpeechPayload,
  resolveBestVoice,
  SPEECH_SPEEDS,
  transliterateEthiopicToPhonetic,
} from '../src/engines/tts.js';
import { mapLanguageToRecognitionLocale } from '../src/engines/voice.js';

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`PASS: ${name}`);
  } catch (err) {
    console.error(`FAIL: ${name}`);
    throw err;
  }
}

test('stripTrackingParams removes utm and fbclid parameters', () => {
  const cleaned = stripTrackingParams('https://example.com/article?id=42&utm_source=twitter&fbclid=xyz');
  assert.equal(cleaned, 'https://example.com/article?id=42');
});

test('normalizeUrlInput distinguishes internal, URL, domain, and search query', () => {
  assert.deepEqual(normalizeUrlInput('navi://home'), { type: 'internal', url: 'navi://home' });
  assert.deepEqual(normalizeUrlInput('en.wikipedia.org/wiki/Moon'), {
    type: 'url',
    url: 'https://en.wikipedia.org/wiki/Moon',
  });
  assert.deepEqual(normalizeUrlInput('how do stars shine'), {
    type: 'search',
    query: 'how do stars shine',
  });
});

test('extractPageFromDocument parses headings, paragraphs, links, and figure descriptions', () => {
  const html = `
    <!DOCTYPE html>
    <html>
      <head><title>Ocean Acoustics</title></head>
      <body>
        <main>
          <h1>Ocean Acoustics</h1>
          <h2>1. Sound underwater</h2>
          <p>Sound travels nearly five times faster in seawater than in dry air because water molecules are packed more closely together.</p>
          <figure>
            <img src="/images/sonar.jpg" alt="Sonar wave diagram showing blue sound pulses traveling across deep ocean terrain" />
            <figcaption>Figure 1: Deep ocean sonar mapping</figcaption>
          </figure>
          <p>Whales and dolphins rely on underwater sound waves for long-distance communication and echolocation across dark ocean basins. Read more at <a href="/wiki/Echolocation">Echolocation</a>.</p>
        </main>
      </body>
    </html>
  `;
  const { document } = parseHTML(html);
  const page = extractPageFromDocument(document, 'https://example.org/ocean', Readability);

  assert.equal(page.title, 'Ocean Acoustics');
  assert.equal(page.isSecure, true);
  assert.ok(page.headings.length >= 2);
  assert.ok(page.speakableBlocks.length >= 2);
  assert.equal(page.images.length, 1);
  assert.ok(page.images[0].aiDescription.includes('Sonar wave diagram'));
  assert.equal(page.links[0].href, 'https://example.org/wiki/Echolocation');
});

test('AI engine summarizes, simplifies, extracts terms, and answers questions with citations', () => {
  const welcome = buildWelcomePage();
  const summary = summarizePage(welcome);
  assert.equal(summary.length, 3);

  const simple = explainSimply(welcome);
  assert.ok(simple.startsWith('In simple words:'));

  const terms = extractKeyTerms(welcome);
  assert.ok(terms.includes('•'));

  const qa = answerQuestion(welcome, 'How do anglerfish hunt in the dark?');
  assert.ok(qa.answer.toLowerCase().includes('anglerfish'));
  assert.ok(qa.citation.includes('Ecological roles'));
});

test('Voice command NLU parses navigation, speech, AI, and view intents', () => {
  assert.deepEqual(parseVoiceCommand('go to wikipedia.org'), { intent: 'navigate', target: 'wikipedia.org' });
  assert.deepEqual(parseVoiceCommand('search solar eclipses'), { intent: 'navigate', target: 'solar eclipses' });
  assert.deepEqual(parseVoiceCommand('pause reading'), { intent: 'speech_pause' });
  assert.deepEqual(parseVoiceCommand('next heading'), { intent: 'next_heading' });
  assert.deepEqual(parseVoiceCommand('summarize page'), { intent: 'ai_summarize' });
  assert.deepEqual(parseVoiceCommand('dark mode'), { intent: 'theme_dark' });
  assert.deepEqual(parseVoiceCommand('switch to tab 2'), { intent: 'switch_tab', index: 1 });
  assert.deepEqual(parseVoiceCommand('male voice'), { intent: 'voice_gender', gender: 'male' });
  assert.deepEqual(parseVoiceCommand('female voice'), { intent: 'voice_gender', gender: 'female' });
  assert.deepEqual(parseVoiceCommand('british accent'), { intent: 'voice_accent', accent: 'en-GB' });
});

test('TTS engine selects voices by accent and male/female gender with pitch fallback', () => {
  const mockVoices = [
    { name: 'Microsoft Zira - English (United States)', lang: 'en-US', voiceURI: 'zira', default: true },
    { name: 'Microsoft David - English (United States)', lang: 'en-US', voiceURI: 'david', default: false },
    { name: 'Google UK English Female', lang: 'en-GB', voiceURI: 'uk-f', default: false },
    { name: 'Google UK English Male', lang: 'en-GB', voiceURI: 'uk-m', default: false },
    { name: 'Microsoft Ravi - English (India)', lang: 'en-IN', voiceURI: 'ravi', default: false },
  ];

  assert.equal(inferVoiceGender(mockVoices[0]), 'female');
  assert.equal(inferVoiceGender(mockVoices[1]), 'male');
  assert.equal(inferVoiceGender(mockVoices[2]), 'female');
  assert.equal(inferVoiceGender(mockVoices[3]), 'male');

  const ukFemale = resolveBestVoice(mockVoices, { accent: 'en-GB', gender: 'female' });
  assert.equal(ukFemale.voice.voiceURI, 'uk-f');
  assert.equal(ukFemale.exactAccentMatch, true);
  assert.equal(ukFemale.exactGenderMatch, true);

  const usMale = resolveBestVoice(mockVoices, { accent: 'en-US', gender: 'male' });
  assert.equal(usMale.voice.voiceURI, 'david');

  // If no female Indian English voice exists, chooses en-IN voice and applies female pitch adjustment
  const inFemale = resolveBestVoice(mockVoices, { accent: 'en-IN', gender: 'female' });
  assert.equal(inFemale.voice.voiceURI, 'ravi');
  assert.equal(inFemale.exactGenderMatch, false);
  assert.ok(inFemale.pitch > 1.1);

  assert.equal(filterVoicesByPreferences(mockVoices, { accent: 'en-GB', gender: 'male' }).length, 1);
});

test('Deep website analyzer extracts buttons, icons, forms, tables, links, and overview', () => {
  const html = `
    <!DOCTYPE html>
    <html>
      <head><title>Ocean Explorer Portal</title></head>
      <body>
        <header>
          <nav aria-label="Primary menu">
            <a href="/about">About Ocean Explorer</a>
            <a href="/species">Marine Species</a>
            <button type="button" aria-label="Sign in"><svg aria-label="User icon"></svg> Sign in</button>
          </nav>
          <form role="search" action="/search" method="get">
            <input type="search" name="q" aria-label="Search ocean topics" placeholder="Search..." />
            <button type="submit"><span class="material-symbols-outlined">search</span></button>
          </form>
        </header>
        <main>
          <h1>Ocean Explorer</h1>
          <h2>1. Deep Habitats</h2>
          <p>The abyssal zone lies below four thousand meters and holds remarkable glowing creatures adapted to crushing pressure.</p>
          <table>
            <tr><th>Zone</th><th>Depth</th></tr>
            <tr><td>Twilight</td><td>200m to 1000m</td></tr>
          </table>
          <img src="/assets/logo-icon.png" width="32" height="32" alt="Wave logo" />
        </main>
      </body>
    </html>
  `;
  const { document } = parseHTML(html);
  const page = extractPageFromDocument(document, 'https://ocean.example.org/', Readability);

  assert.ok(page.buttons.some((b) => /sign in/i.test(b.label)));
  assert.ok(page.buttons.some((b) => /search/i.test(b.label)));
  assert.ok(page.links.some((l) => l.text === 'Marine Species' && l.href === 'https://ocean.example.org/species'));
  assert.equal(page.forms.length, 1);
  assert.equal(page.forms[0].isSearch, true);
  assert.ok(page.icons.some((ic) => /user icon|wave logo|search/i.test(ic.label)));
  assert.ok(page.speakableBlocks.some((b) => b.text.includes('Twilight | 200m to 1000m')));
  assert.ok(page.siteOverview.spokenBriefing.includes('Ocean Explorer'));

  const linkMatch = matchPageElement(page, 'marine species');
  assert.equal(linkMatch.kind, 'link');
  assert.equal(linkMatch.item.href, 'https://ocean.example.org/species');

  const btnMatch = matchPageElement(page, 'sign in');
  assert.equal(btnMatch.kind, 'button');

  const numLinkMatch = matchPageElement(page, 'link 1');
  assert.equal(numLinkMatch.kind, 'link');

  const everythingSpeech = buildElementDirectorySpeech(page, 'everything');
  assert.ok(everythingSpeech.includes('Found'));

  assert.deepEqual(parseVoiceCommand('open marine species'), { intent: 'open_on_page', target: 'marine species' });
  assert.deepEqual(parseVoiceCommand('click sign in'), { intent: 'open_on_page', target: 'sign in' });
  assert.deepEqual(parseVoiceCommand('read buttons'), { intent: 'read_buttons' });
  assert.deepEqual(parseVoiceCommand('read links'), { intent: 'read_links' });
  assert.deepEqual(parseVoiceCommand('read images and icons'), { intent: 'describe_images' });
  assert.deepEqual(parseVoiceCommand('read overview'), { intent: 'read_overview' });
  assert.deepEqual(parseVoiceCommand('read everything'), { intent: 'read_everything' });
  assert.deepEqual(parseVoiceCommand('search this site for jellyfish'), { intent: 'site_search', query: 'jellyfish' });
});

test('Exam engine extracts HTML & offline exams, handles voice confirmation & submission', () => {
  const html = `
    <!DOCTYPE html>
    <html>
      <head><title>Biology Midterm</title></head>
      <body>
        <form action="/submit-exam" method="post">
          <fieldset>
            <legend>1. Which organelle generates cellular ATP?</legend>
            <label><input type="radio" name="q1" value="nucleus" /> Nucleus</label>
            <label><input type="radio" name="q1" value="mitochondria" /> Mitochondria</label>
          </fieldset>
          <fieldset>
            <legend>2. Define osmosis in one sentence.</legend>
            <textarea name="q2"></textarea>
          </fieldset>
        </form>
      </body>
    </html>
  `;
  const { document } = parseHTML(html);
  const exam = extractExamFromDocument(document, 'https://school.example.edu/exam');
  assert.equal(exam.questions.length, 2);
  assert.equal(exam.questions[0].type, 'mcq');
  assert.equal(exam.questions[1].type, 'text');

  const q1Speech = formatQuestionForSpeech(exam.questions[0], 2);
  assert.ok(q1Speech.includes('Question 1 of 2'));
  assert.ok(q1Speech.includes('Option B: Mitochondria'));

  assert.deepEqual(parseExamVoiceReply('answer B', exam.questions[0], false, false), {
    intent: 'exam_propose_answer',
    answer: 'B',
    label: 'Option B: Mitochondria',
  });
  assert.deepEqual(parseExamVoiceReply('confirm answer', exam.questions[0], true, false), {
    intent: 'exam_confirm_answer',
  });
  assert.deepEqual(parseExamVoiceReply('confirm submit', exam.questions[0], false, true), {
    intent: 'exam_confirm_submit',
  });

  const textExam = extractExamFromText(
    'Offline Physics Quiz',
    '1. What is the SI unit of force?\nA) Watt\nB) Newton\nAnswer: B\n2. Explain inertia briefly.'
  );
  assert.equal(textExam.questions.length, 2);
  textExam.questions[0].selectedAnswer = 'B';
  textExam.questions[0].confirmed = true;
  const review = formatExamReviewSpeech(textExam);
  assert.ok(review.includes('Option B, Newton'));
  const receipt = gradeAndSummarizeSubmission(textExam);
  assert.equal(receipt.correct, 1);
  assert.equal(receipt.answered, 1);

  const practice = buildPracticeExamPage();
  assert.equal(practice.exam.questions.length, 4);
});

async function runAsyncTests() {
  // PowerPoint .pptx extraction + Study Quiz generation
  const zip = new JSZip();
  zip.file(
    'ppt/slides/slide1.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
    <p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
      <p:cSld><p:spTree>
        <p:nvGrpSpPr><p:cNvPr id="1" name="" descr=""/></p:nvGrpSpPr>
        <p:sp><p:nvSpPr><p:cNvPr id="2" name="Diagram" descr="Chart showing deep sea light attenuation"/></p:nvSpPr>
          <p:txBody><a:p><a:r><a:t>Ocean Optics Lecture</a:t></a:r></a:p><a:p><a:r><a:t>Blue wavelengths penetrate deepest into clear seawater during underwater bioluminescence experiments.</a:t></a:r></a:p></p:txBody>
        </p:sp>
      </p:spTree></p:cSld>
    </p:sld>`
  );
  zip.file(
    'ppt/notesSlides/notesSlide1.xml',
    `<?xml version="1.0" encoding="UTF-8"?><p:notes><p:cSld><p:spTree><p:sp><p:txBody><a:p><a:r><a:t>Remember blue light reaches 200 meters.</a:t></a:r></a:p></p:txBody></p:sp></p:spTree></p:cSld></p:notes>`
  );
  const pptxBuf = await zip.generateAsync({ type: 'arraybuffer' });
  const pptPage = await parsePptxBuffer(pptxBuf, 'Lecture1.pptx', (xml) => parseHTML(xml).document);
  assert.equal(pptPage.slideCount, 1);
  assert.ok(pptPage.headings[0].text.includes('Ocean Optics Lecture'));
  assert.ok(pptPage.speakableBlocks.some((b) => b.text.includes('Blue wavelengths')));
  assert.ok(pptPage.speakableBlocks.some((b) => b.text.includes('Speaker notes:')));
  assert.equal(pptPage.images[0].aiDescription, 'Chart showing deep sea light attenuation');
  console.log('PASS: PowerPoint (.pptx) extractor reads slides, speaker notes, and image descriptions');
  passed += 1;

  const studyQuiz = generateStudyQuizFromPage(pptPage);
  assert.ok(studyQuiz && studyQuiz.questions.length >= 1);
  console.log('PASS: Study quiz generator creates interactive exam questions from slide content');
  passed += 1;

  // Minimal valid PDF buffer extraction test
  const minimalPdf = `%PDF-1.4
1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj
2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj
3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj
4 0 obj << /Length 68 >> stream
BT /F1 18 Tf 72 720 Td (Accessible PDF Book Chapter One Study Guide) Tj ET
endstream endobj
5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj
xref
0 6
0000000000 65535 f 
0000000009 00000 n 
0000000058 00000 n 
0000000115 00000 n 
0000000241 00000 n 
0000000359 00000 n 
trailer << /Size 6 /Root 1 0 R >>
startxref
429
%%EOF`;
  const pdfBuf = new TextEncoder().encode(minimalPdf);
  const pdfPage = await parsePdfBuffer(pdfBuf, 'StudyGuide.pdf', pdfjsLib);
  assert.equal(pdfPage.pageCount, 1);
  assert.ok(pdfPage.speakableBlocks.some((b) => b.text.includes('Accessible PDF Book Chapter One Study Guide')));
  console.log('PASS: PDF book reader extracts pages and readable paragraphs via pdfjs-dist');
  passed += 1;

  // Regression: Electron/Node read files as Buffer, which pdf.js v6 rejects unless copied to a plain Uint8Array
  const nodeBufferPdf = Buffer.from(minimalPdf, 'latin1');
  const bufferPdfPage = await parseDocumentBuffer(nodeBufferPdf, 'StudyGuide.pdf', { pdfjsLib });
  assert.equal(bufferPdfPage.documentType, 'pdf');
  assert.ok(bufferPdfPage.speakableBlocks.some((b) => b.text.includes('Accessible PDF Book Chapter One Study Guide')));
  assert.equal(nodeBufferPdf.byteLength, minimalPdf.length, 'original buffer must not be detached');
  assert.equal(detectDocumentKind(nodeBufferPdf, 'renamed.txt'), 'pdf');
  assert.equal(detectDocumentKind(Buffer.from([0x50, 0x4b, 0x03, 0x04]), 'deck.ppt'), 'pptx');
  assert.equal(detectDocumentKind(Buffer.from([0xd0, 0xcf, 0x11, 0xe0]), 'old'), 'ppt');
  assert.equal(detectDocumentKind(Buffer.from('hello'), 'notes.md'), 'text');
  console.log('PASS: Local file opener accepts Node Buffers and detects PDF/PPTX/PPT by content');
  passed += 1;

  const plainDoc = parsePlainOrHtmlDocument('1. Capital of Ethiopia?\nA) Addis Ababa\nB) Nairobi\nAnswer: A', 'quiz.txt');
  assert.equal(plainDoc.exam.questions.length, 1);
  console.log('PASS: Offline plain-text exam file parses cleanly');
  passed += 1;

  // ARIA Google-Forms-style online exam webpage + standalone radio fallback
  const ariaExamHtml = `
    <!DOCTYPE html>
    <html>
      <head><title>Accessible ARIA Online Exam</title></head>
      <body>
        <form action="/submit" method="post">
          <div role="listitem">
            <div role="heading">1. Which key jumps to the next heading in Navi?</div>
            <div role="radiogroup">
              <div role="radio" aria-label="H key">H key</div>
              <div role="radio" aria-label="Escape key">Escape key</div>
            </div>
          </div>
          <div role="listitem">
            <div role="heading">2. Write your accessibility feedback.</div>
            <div role="textbox" contenteditable="true" aria-label="Feedback"></div>
          </div>
        </form>
      </body>
    </html>
  `;
  const ariaDoc = parseHTML(ariaExamHtml).document;
  const ariaExam = extractExamFromDocument(ariaDoc, 'https://forms.example.edu/accessible-quiz');
  assert.equal(ariaExam.questions.length, 2);
  assert.equal(ariaExam.questions[0].type, 'mcq');
  assert.equal(ariaExam.questions[0].options[0].label, 'H key');
  assert.equal(ariaExam.questions[1].type, 'text');
  assert.equal(ariaExam.formAction, 'https://forms.example.edu/submit');
  console.log('PASS: Online ARIA accessible exam webpage (Google Forms / portal style) parses cleanly');
  passed += 1;

  // Live HTTP online exam fetch -> voice answer -> HTTP POST submit round-trip
  const examServer = http.createServer((req, res) => {
    if (req.url === '/exam' && req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(`<!DOCTYPE html><html><head><title>Online Portal Exam</title></head><body>
        <form action="/grade" method="post">
          <fieldset><legend>1. 2 + 2 = ?</legend>
            <label><input type="radio" name="q1" value="3"> Three</label>
            <label><input type="radio" name="q1" value="4"> Four</label>
          </fieldset>
        </form></body></html>`);
      return;
    }
    if (req.url === '/grade' && req.method === 'POST') {
      let body = '';
      req.on('data', (c) => (body += c));
      req.on('end', () => {
        const params = new URLSearchParams(body);
        const ans = params.get('q1');
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(`<!DOCTYPE html><html><head><title>Exam Graded</title></head><body><main>
          <p>Server received answer ${ans}. Score: ${ans === '4' ? '1/1' : '0/1'}.</p>
        </main></body></html>`);
      });
    }
  });
  await new Promise((resolve) => examServer.listen(0, '127.0.0.1', resolve));
  const port = examServer.address().port;
  try {
    const fetchedPage = await fetchAndExtractPage(`http://127.0.0.1:${port}/exam`);
    assert.ok(fetchedPage.exam && fetchedPage.exam.questions.length === 1);
    const submitRes = await submitOnlineExam({
      formAction: fetchedPage.exam.formAction,
      formMethod: fetchedPage.exam.formMethod,
      pageUrl: fetchedPage.url,
      answers: [{ inputName: 'q1', value: '4' }],
    });
    assert.equal(submitRes.ok, true);
    assert.ok(submitRes.confirmationSummary.includes('Score: 1/1'));
  console.log('PASS: Live HTTP online exam fetch & POST submission round-trip works end-to-end');
  passed += 1;
  } finally {
    examServer.close();
  }

  // External Gemini AI helper test (mocked HTTP) across en, am, om
  let seenUrl = '';
  let seenBody = '';
  const mockGeminiFetch = async (url, init) => {
    seenUrl = url;
    seenBody = init.body;
    return {
      ok: true,
      status: 200,
      json: async () => ({ candidates: [{ content: { parts: [{ text: 'Mock Gemini reply' }] } }] }),
    };
  };
  const gemReply = await handleExternalAI({
    provider: 'gemini',
    apiKey: 'test-key-123',
    pageTitle: 'Test Page',
    pageContext: 'Bioluminescence info',
    question: 'Summarize',
    language: 'am',
    fetchImpl: mockGeminiFetch,
  });
  assert.equal(gemReply, 'Mock Gemini reply');
  assert.ok(seenUrl.includes(DEFAULT_GEMINI_MODEL));
  assert.ok(seenBody.includes('Amharic'));
  console.log('PASS: External Gemini AI helper builds valid multilingual requests');
  passed += 1;

  // Search suggestions provider test across en, am, om (mocked fetch)
  const mockSuggestFetch = async (url) => {
    if (url.includes('suggestqueries.google.com')) {
      return {
        ok: true,
        json: async () => ['query', ['suggestion one', 'suggestion two']],
      };
    }
    return { ok: true, json: async () => ['query', ['suggestion two', 'suggestion three']] };
  };
  const sugs = await getSearchSuggestions('ኢትዮጵያ', mockSuggestFetch, 'am');
  assert.deepEqual(sugs, ['suggestion one', 'suggestion two', 'suggestion three']);
  console.log('PASS: Multilingual search suggestions merge and deduplicate autocomplete feeds');
  passed += 1;

  console.log(`\nAll ${passed} Navi Browser core tests passed.`);
}

test('Default pages construct valid home and search models', () => {
  const home = buildHomePage();
  assert.equal(home.url, 'navi://home');
  assert.ok(home.speakableBlocks.length >= 2);

  const search = buildSearchResultsPage('bioluminescence', [
    { title: 'Bioluminescence', url: 'https://en.wikipedia.org/wiki/Bioluminescence', snippet: 'Light emitted by living organisms.' },
  ]);
  assert.equal(search.searchResults.length, 1);
  assert.ok(search.speakableBlocks.length === 1);

  assert.equal(MIN_SPEECH_SPEED, 0.5);
  assert.equal(MAX_SPEECH_SPEED, 2.0);
  assert.equal(SPEECH_SPEEDS[0], 0.5);
  assert.equal(SPEECH_SPEEDS[SPEECH_SPEEDS.length - 1], 2.0);

  const guide = buildGuidePage();
  assert.equal(guide.url, 'navi://guide');
  assert.ok(NAVIGATION_GUIDE_SECTIONS.length >= 4);
  assert.ok(guide.speakableBlocks.some((b) => b.text.includes('Arrow Down')));
  assert.deepEqual(parseVoiceCommand('open guide'), { intent: 'open_guide' });
});

test('YouTube, Social Media, Video Speed, Seek, and Sleep Timer voice commands parse cleanly', () => {
  assert.equal(extractYouTubeVideoId('https://www.youtube.com/watch?v=dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
  assert.equal(extractYouTubeVideoId('https://youtu.be/abc123XYZ'), 'abc123XYZ');
  assert.equal(detectSocialPlatform('https://www.tiktok.com/@creator/video/1'), 'tiktok');
  assert.equal(detectSocialPlatform('https://www.instagram.com/reel/xyz/'), 'instagram');
  assert.equal(detectSocialPlatform('https://x.com/user/status/1'), 'x');

  const fakeYtHtml = `<script>var ytInitialData = {"contents":{"videoRenderer":{"videoId":"vid999","title":{"runs":[{"text":"Deep Sea Glow"}]},"ownerText":{"runs":[{"text":"Ocean Lab"}]},"lengthText":{"simpleText":"4:15"}}}};</script>`;
  const parsed = parseYouTubeSearchHtml(fakeYtHtml);
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].videoId, 'vid999');
  assert.equal(parsed[0].title, 'Deep Sea Glow');

  const ytPage = buildYouTubeSearchPage('deep sea', parsed);
  assert.equal(matchPageElement(ytPage, 'video 1').item.href, 'https://www.youtube.com/watch?v=vid999');

  assert.deepEqual(parseVoiceCommand('search youtube for ocean documentaries'), {
    intent: 'search_social',
    platform: 'youtube',
    query: 'ocean documentaries',
  });
  assert.deepEqual(parseVoiceCommand('search tiktok for accessibility tips'), {
    intent: 'search_social',
    platform: 'tiktok',
    query: 'accessibility tips',
  });
  assert.deepEqual(parseVoiceCommand('search instagram for wildlife'), {
    intent: 'search_social',
    platform: 'instagram',
    query: 'wildlife',
  });
  assert.deepEqual(parseVoiceCommand('search x for screen readers'), {
    intent: 'search_social',
    platform: 'x',
    query: 'screen readers',
  });
  assert.deepEqual(parseVoiceCommand('open tiktok'), { intent: 'navigate', target: 'https://www.tiktok.com' });
  assert.deepEqual(parseVoiceCommand('open instagram'), { intent: 'navigate', target: 'https://www.instagram.com' });
  assert.deepEqual(parseVoiceCommand('open x'), { intent: 'navigate', target: 'https://x.com' });
  assert.deepEqual(parseVoiceCommand('video speed 1.5'), { intent: 'media_speed', rate: 1.5 });
  assert.deepEqual(parseVoiceCommand('skip forward 30 seconds'), { intent: 'media_seek', mode: 'relative', seconds: 30 });
  assert.deepEqual(parseVoiceCommand('rewind 15 seconds'), { intent: 'media_seek', mode: 'relative', seconds: -15 });
  assert.deepEqual(parseVoiceCommand('jump to 2 minutes 30 seconds'), { intent: 'media_seek', mode: 'absolute', seconds: 150 });
  assert.deepEqual(parseVoiceCommand('set timer for 10 minutes'), { intent: 'sleep_timer_set', seconds: 600 });
  assert.deepEqual(parseVoiceCommand('cancel timer'), { intent: 'sleep_timer_cancel' });
});

test('i18n dictionary covers every English key in both Amharic and Afaan Oromo', () => {
  assert.deepEqual(
    SUPPORTED_LANGUAGES.map((l) => l.code),
    ['en', 'am', 'om']
  );
  assert.equal(normalizeAppLanguage('am-ET'), 'am');
  assert.equal(normalizeAppLanguage('om-ET'), 'om');
  assert.equal(normalizeAppLanguage('Afaan Oromo'), 'om');
  assert.equal(getLanguageMeta('am').bcp47, 'am-ET');
  assert.equal(getLanguageMeta('om').bcp47, 'om-ET');

  const enKeys = Object.keys(TRANSLATIONS.en);
  for (const lang of ['am', 'om']) {
    for (const key of enKeys) {
      const val = TRANSLATIONS[lang][key];
      assert.ok(val !== undefined && val !== null, `Missing translation key "${key}" in "${lang}"`);
      if (typeof val === 'string') {
        assert.ok(val.trim().length > 0, `Empty translation key "${key}" in "${lang}"`);
      } else if (Array.isArray(val)) {
        assert.ok(val.length > 0, `Empty translation array "${key}" in "${lang}"`);
      }
    }
  }

  assert.ok(t('am', 'statusSpeaking', { current: 2, total: 5 }).includes('2'));
  assert.ok(t('om', 'statusSpeaking', { current: 2, total: 5 }).includes('5'));
});

test('Amharic and Afaan Oromo built-in pages, AI engine, and voice NLU work end-to-end', () => {
  for (const lang of ['en', 'am', 'om']) {
    const home = buildHomePage(lang);
    const welcome = buildWelcomePage(lang);
    const guide = buildGuidePage(lang);
    const practice = buildPracticeExamPage(lang);
    const search = buildSearchResultsPage('test', [], lang);
    const yt = buildYouTubeSearchPage('test', [], lang);

    assert.ok(home.speakableBlocks.length >= 2);
    assert.ok(welcome.speakableBlocks.length >= 3);
    assert.ok(guide.speakableBlocks.length >= 3);
    assert.equal(practice.exam.questions.length, 4);
    assert.ok(getQuickSites(lang).length >= 6);
    assert.ok(getNavigationGuideSections(lang).length >= 3);
    assert.ok(search.title.length > 0 && yt.title.length > 0);

    const summary = summarizePage(welcome, lang);
    assert.ok(summary.length >= 1 && summary.length <= 3);
    const simple = explainSimply(welcome, '', lang);
    assert.ok(simple.length > 10);
    const terms = extractKeyTerms(welcome, lang);
    assert.ok(terms.length > 5);
  }

  // Amharic QA & element matching
  const amWelcome = buildWelcomePage('am');
  const amQa = answerQuestion(amWelcome, 'አንግለርፊሽ እንዴት ያድናል?', 'am');
  assert.ok(amQa.answer.includes('አንግለርፊሽ'));
  assert.ok(amQa.citation.includes('ከ'));
  const amHeadingsQa = answerQuestion(amWelcome, 'ርዕሶችን ዘርዝር', 'am');
  assert.ok(amHeadingsQa.answer.includes('አጠቃላይ እይታ'));
  assert.equal(matchPageElement(amWelcome, 'አገናኝ 1').kind, 'link');
  assert.ok(buildElementDirectorySpeech(amWelcome, 'links', 'am').includes('አገናኝ'));

  // Afaan Oromo QA & element matching
  const omWelcome = buildWelcomePage('om');
  const omQa = answerQuestion(omWelcome, 'Anglerfish maal godha?', 'om');
  assert.ok(omQa.answer.includes('Anglerfish'));
  assert.ok(omQa.citation.includes('irraa'));
  const omHeadingsQa = answerQuestion(omWelcome, 'Mata dureewwan tarreessi', 'om');
  assert.ok(omHeadingsQa.answer.includes('Ibsa Waliigalaa'));
  assert.equal(matchPageElement(omWelcome, 'hidhaa 1').kind, 'link');
  assert.ok(buildElementDirectorySpeech(omWelcome, 'links', 'om').includes('Hidhaa'));

  // Multilingual voice command parsing
  assert.deepEqual(parseVoiceCommand('switch to amharic'), { intent: 'switch_language', language: 'am' });
  assert.deepEqual(parseVoiceCommand('ወደ አማርኛ ቀይር'), { intent: 'switch_language', language: 'am' });
  assert.deepEqual(parseVoiceCommand('gara amaariffaatti jijjiiri'), { intent: 'switch_language', language: 'am' });

  assert.deepEqual(parseVoiceCommand('switch to afaan oromo'), { intent: 'switch_language', language: 'om' });
  assert.deepEqual(parseVoiceCommand('ወደ ኦሮምኛ ቀይር'), { intent: 'switch_language', language: 'om' });
  assert.deepEqual(parseVoiceCommand('gara afaan oromootti jijjiiri'), { intent: 'switch_language', language: 'om' });

  assert.deepEqual(parseVoiceCommand('switch to english'), { intent: 'switch_language', language: 'en' });
  assert.deepEqual(parseVoiceCommand('ወደ እንግሊዝኛ ቀይር'), { intent: 'switch_language', language: 'en' });
  assert.deepEqual(parseVoiceCommand('gara ingiliffaatti jijjiiri'), { intent: 'switch_language', language: 'en' });

  assert.deepEqual(parseVoiceCommand('ገጹን አንብብ'), { intent: 'speech_play' });
  assert.deepEqual(parseVoiceCommand('ቀጣይ ርዕስ'), { intent: 'next_heading' });
  assert.deepEqual(parseVoiceCommand('ገጹን አጠቃልል'), { intent: 'ai_summarize' });
  assert.deepEqual(parseVoiceCommand('ወደ am.wikipedia.org ሂድ'), { intent: 'navigate', target: 'am.wikipedia.org' });
  assert.deepEqual(parseVoiceCommand('ልምምድ ፈተና'), { intent: 'navigate', target: 'navi://exam-practice' });

  assert.deepEqual(parseVoiceCommand('fuula dubbisi'), { intent: 'speech_play' });
  assert.deepEqual(parseVoiceCommand('mata duree itti aanu'), { intent: 'next_heading' });
  assert.deepEqual(parseVoiceCommand('fuula cuunfi'), { intent: 'ai_summarize' });
  assert.deepEqual(parseVoiceCommand('gara om.wikipedia.org deemi'), { intent: 'navigate', target: 'om.wikipedia.org' });
  assert.deepEqual(parseVoiceCommand('qormaata shaakalaa'), { intent: 'navigate', target: 'navi://exam-practice' });
});

test('Exam engine & TTS/Voice engines support Amharic and Afaan Oromo cleanly', () => {
  // Amharic text exam parsing (with Ethiopic ሀ/ለ option keys) + voice replies
  const amTextExam = extractExamFromText(
    'የአማርኛ ፈተና',
    'ጥያቄ 1: የኢትዮጵያ ዋና ከተማ ማን ናት?\nሀ) አዲስ አበባ\nለ) ናይሮቢ\nመልስ: ሀ'
  );
  assert.equal(amTextExam.questions.length, 1);
  assert.equal(amTextExam.questions[0].options[0].key, 'A');
  assert.equal(amTextExam.questions[0].correctAnswer, 'A');
  assert.ok(formatQuestionForSpeech(amTextExam.questions[0], 1, 'am').includes('ጥያቄ 1 ከ 1'));
  assert.deepEqual(parseExamVoiceReply('መልስ ሀ', amTextExam.questions[0], false, false), {
    intent: 'exam_propose_answer',
    answer: 'A',
    label: 'Option A: አዲስ አበባ',
  });
  assert.deepEqual(parseExamVoiceReply('መልሱን አረጋግጥ', amTextExam.questions[0], true, false), {
    intent: 'exam_confirm_answer',
  });
  amTextExam.questions[0].selectedAnswer = 'A';
  amTextExam.questions[0].confirmed = true;
  assert.ok(formatExamReviewSpeech(amTextExam, 'am').includes('አዲስ አበባ'));
  assert.equal(gradeAndSummarizeSubmission(amTextExam, 'am').correct, 1);

  // Afaan Oromo text exam parsing + voice replies
  const omTextExam = extractExamFromText(
    'Qormaata Afaan Oromoo',
    'Gaaffii 1: Magaalaan guddoon Itoophiyaa kami?\nA) Finfinnee\nB) Naayiroobii\nDeebii: A'
  );
  assert.equal(omTextExam.questions.length, 1);
  assert.ok(formatQuestionForSpeech(omTextExam.questions[0], 1, 'om').includes('Gaaffii 1 / 1'));
  assert.deepEqual(parseExamVoiceReply('deebii A', omTextExam.questions[0], false, false), {
    intent: 'exam_propose_answer',
    answer: 'A',
    label: 'Option A: Finfinnee',
  });
  assert.deepEqual(parseExamVoiceReply('deebii mirkaneessi', omTextExam.questions[0], true, false), {
    intent: 'exam_confirm_answer',
  });
  omTextExam.questions[0].selectedAnswer = 'A';
  omTextExam.questions[0].confirmed = true;
  assert.ok(formatExamReviewSpeech(omTextExam, 'om').includes('Finfinnee'));
  assert.equal(gradeAndSummarizeSubmission(omTextExam, 'om').correct, 1);

  // Study quiz generator on Amharic & Afaan Oromo pages
  const amQuiz = generateStudyQuizFromPage(buildWelcomePage('am'), 'am');
  assert.ok(amQuiz && amQuiz.questions.length >= 1);
  const omQuiz = generateStudyQuizFromPage(buildWelcomePage('om'), 'om');
  assert.ok(omQuiz && omQuiz.questions.length >= 1);

  // TTS native Amharic & Oromo selection + Ethiopic phonetic fallback
  const ethiopicVoices = [
    { name: 'Microsoft Zira - English (United States)', lang: 'en-US', voiceURI: 'zira', default: true },
    { name: 'Microsoft Mekdes Online (Natural) - Amharic (Ethiopia)', lang: 'am-ET', voiceURI: 'mekdes', default: false },
    { name: 'Microsoft Ameha Online (Natural) - Amharic (Ethiopia)', lang: 'am-ET', voiceURI: 'ameha', default: false },
    { name: 'Chaltu - Afaan Oromo (Ethiopia)', lang: 'om-ET', voiceURI: 'chaltu', default: false },
  ];
  assert.equal(inferVoiceGender(ethiopicVoices[1]), 'female');
  assert.equal(inferVoiceGender(ethiopicVoices[2]), 'male');
  assert.equal(inferVoiceGender(ethiopicVoices[3]), 'female');

  const amNativePayload = prepareSpeechPayload('ሰላም ኢትዮጵያ።', ethiopicVoices, { accent: 'auto', gender: 'female' }, 'am');
  assert.equal(amNativePayload.resolved.voice.voiceURI, 'mekdes');
  assert.equal(amNativePayload.usedPhoneticFallback, false);
  assert.equal(amNativePayload.spokenText, 'ሰላም ኢትዮጵያ።');

  const omNativePayload = prepareSpeechPayload('Akkam jirtu?', ethiopicVoices, { accent: 'auto', gender: 'female' }, 'om');
  assert.equal(omNativePayload.resolved.voice.voiceURI, 'chaltu');
  assert.equal(omNativePayload.usedPhoneticFallback, false);

  // When NO Amharic voice is installed, Ethiopic is transliterated for audible fallback
  const englishOnlyVoices = [ethiopicVoices[0]];
  const amFallbackPayload = prepareSpeechPayload('ሰላም ኢትዮጵያ።', englishOnlyVoices, { accent: 'am-ET' }, 'am');
  assert.equal(amFallbackPayload.usedPhoneticFallback, true);
  assert.ok(/^[a-z0-9\s.,;:-]+$/i.test(amFallbackPayload.spokenText));
  assert.ok(transliterateEthiopicToPhonetic('ሰላም').toLowerCase().includes('selam'));

  // Recognition locales
  assert.equal(mapLanguageToRecognitionLocale('en'), 'en-US');
  assert.equal(mapLanguageToRecognitionLocale('am'), 'am-ET');
  assert.equal(mapLanguageToRecognitionLocale('om'), 'om-ET');
});

test('Smart URL recognition, search results speech, and multilingual search voice commands work cleanly', () => {
  // Decimals are recognized as search queries, not domains
  assert.deepEqual(normalizeUrlInput('3.14'), { type: 'search', query: '3.14' });
  assert.deepEqual(normalizeUrlInput('127.0.0.1:4173'), { type: 'url', url: 'http://127.0.0.1:4173/' });
  assert.deepEqual(normalizeUrlInput('ኢትዮጵያ ዜና'), { type: 'search', query: 'ኢትዮጵያ ዜና' });
  assert.deepEqual(normalizeUrlInput('am.wikipedia.org'), { type: 'url', url: 'https://am.wikipedia.org/' });

  const results = [
    {
      title: 'Solar eclipse - Wikipedia',
      url: 'https://en.wikipedia.org/wiki/Solar_eclipse',
      snippet: 'A solar eclipse occurs when the Moon passes between Earth and the Sun.',
      source: 'DuckDuckGo',
    },
    {
      title: 'NASA Eclipse Web Site',
      url: 'https://eclipse.gsfc.nasa.gov/solar.html',
      snippet: 'Maps and predictions for solar eclipses.',
      source: 'DuckDuckGo',
    },
  ];
  const searchPageEn = buildSearchResultsPage('solar eclipse', results, 'en', ['solar eclipse 2026']);
  assert.equal(searchPageEn.searchResults[0].displayHost, 'en.wikipedia.org');
  assert.deepEqual(searchPageEn.relatedSuggestions, ['solar eclipse 2026']);
  const enSpeech = buildSearchResultsSpeech(searchPageEn, 'en');
  assert.ok(enSpeech.includes('Result 1: Solar eclipse - Wikipedia'));
  assert.ok(enSpeech.includes('en.wikipedia.org'));
  assert.ok(buildSearchResultsSpeech(searchPageEn, 'am').includes('ውጤት 1'));
  assert.ok(buildSearchResultsSpeech(searchPageEn, 'om').includes("Bu'aa 1"));

  assert.equal(matchPageElement(searchPageEn, 'result 1').item.href, 'https://en.wikipedia.org/wiki/Solar_eclipse');
  assert.equal(matchPageElement(searchPageEn, '2').item.href, 'https://eclipse.gsfc.nasa.gov/solar.html');

  assert.deepEqual(parseVoiceCommand('read results'), { intent: 'read_results' });
  assert.deepEqual(parseVoiceCommand('ውጤቶችን አንብብ'), { intent: 'read_results' });
  assert.deepEqual(parseVoiceCommand("bu'aawwan dubbisi"), { intent: 'read_results' });
  assert.deepEqual(parseVoiceCommand('read result 2'), { intent: 'read_result_n', index: 1 });
  assert.deepEqual(parseVoiceCommand('explain results'), { intent: 'explain_results' });
  assert.deepEqual(parseVoiceCommand('explain result 1'), { intent: 'explain_result_n', index: 0 });
  assert.deepEqual(parseVoiceCommand('ውጤት 1 አብራራ'), { intent: 'explain_result_n', index: 0 });
  assert.deepEqual(parseVoiceCommand("bu'aa 1 ibsi"), { intent: 'explain_result_n', index: 0 });
  assert.deepEqual(parseVoiceCommand('suggest solar eclipse'), { intent: 'suggest_search', query: 'solar eclipse' });
});

runAsyncTests();
