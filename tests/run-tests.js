import assert from 'node:assert/strict';
import { parseHTML } from 'linkedom';
import { Readability } from '@mozilla/readability';
import { extractPageFromDocument, normalizeUrlInput, stripTrackingParams } from '../shared/extractor.js';
import {
  answerQuestion,
  buildElementDirectorySpeech,
  explainSimply,
  extractKeyTerms,
  matchPageElement,
  parseVoiceCommand,
  summarizePage,
} from '../shared/ai-engine.js';
import { buildHomePage, buildSearchResultsPage, buildWelcomePage } from '../shared/default-pages.js';
import { filterVoicesByPreferences, inferVoiceGender, resolveBestVoice } from '../src/engines/tts.js';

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

test('Default pages construct valid home and search models', () => {
  const home = buildHomePage();
  assert.equal(home.url, 'navi://home');
  assert.ok(home.speakableBlocks.length >= 2);

  const search = buildSearchResultsPage('bioluminescence', [
    { title: 'Bioluminescence', url: 'https://en.wikipedia.org/wiki/Bioluminescence', snippet: 'Light emitted by living organisms.' },
  ]);
  assert.equal(search.searchResults.length, 1);
  assert.ok(search.speakableBlocks.length === 1);
});

console.log(`\nAll ${passed} Navi Browser core tests passed.`);
