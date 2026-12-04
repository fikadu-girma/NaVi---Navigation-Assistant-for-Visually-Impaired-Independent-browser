/**
 * Text-to-Speech engine for Navi Browser.
 * Supports English accents, Amharic (am-ET / አማርኛ) with automatic Ethiopic
 * phonetic fallback when no native Amharic OS voice is installed, and
 * Afaan Oromo (om-ET / Afaan Oromoo).
 */

export const SPEECH_SPEEDS = [0.5, 0.75, 0.9, 1.0, 1.1, 1.25, 1.5, 1.75, 2.0];
export const MIN_SPEECH_SPEED = 0.5;
export const MAX_SPEECH_SPEED = 2.0;

export const ACCENT_LABELS = {
  auto: 'All accents (System default)',
  'en-US': 'American English (en-US)',
  'en-GB': 'British English (en-GB)',
  'en-AU': 'Australian English (en-AU)',
  'en-IN': 'Indian English (en-IN)',
  'en-CA': 'Canadian English (en-CA)',
  'en-IE': 'Irish English (en-IE)',
  'en-ZA': 'South African English (en-ZA)',
  'en-NZ': 'New Zealand English (en-NZ)',
  'am-ET': 'Amharic — Ethiopia (am-ET / አማርኛ)',
  'om-ET': 'Afaan Oromo — Ethiopia (om-ET / Afaan Oromoo)',
};

const FEMALE_HINTS = [
  'female', 'woman', 'girl', 'zira', 'hazel', 'susan', 'catherine', 'linda',
  'heera', 'aria', 'jenny', 'sonia', 'libby', 'natasha', 'clara', 'neerja',
  'molly', 'emily', 'maisie', 'michelle', 'ana', 'samantha', 'victoria',
  'karen', 'moira', 'tessa', 'fiona', 'serena', 'allison', 'ava', 'kate',
  'veena', 'lekha', 'ellen', 'amelie', 'aurelie', 'monica', 'paulina',
  'mekdes', 'selam', 'tigist', 'rahel', 'abeba', 'chaltu', 'bontu', 'ayantu',
];

const MALE_HINTS = [
  'male', 'man', 'boy', 'david', 'mark', 'george', 'james', 'richard',
  'ravi', 'sean', 'guy', 'ryan', 'william', 'liam', 'prabhat', 'mitchell',
  'connor', 'luke', 'christopher', 'eric', 'steffan', 'roger', 'alex',
  'daniel', 'fred', 'oliver', 'rishi', 'aaron', 'arthur', 'gordon', 'lee',
  'thomas', 'jorge', 'diego', 'carlos',
  'ameha', 'abebe', 'dawit', 'yohannes', 'bonsa', 'tolasa', 'gemechu', 'tadesse',
];

// Ge'ez / Amharic Fidel base consonants mapped by Unicode block start (step of 8)
const ETHIOPIC_BASES = [
  [0x1200, 'h'],
  [0x1208, 'l'],
  [0x1210, 'h'],
  [0x1218, 'm'],
  [0x1220, 's'],
  [0x1228, 'r'],
  [0x1230, 's'],
  [0x1238, 'sh'],
  [0x1240, 'k'],
  [0x1248, 'k'],
  [0x1250, 'k'],
  [0x1258, 'k'],
  [0x1260, 'b'],
  [0x1268, 'v'],
  [0x1270, 't'],
  [0x1278, 'ch'],
  [0x1280, 'h'],
  [0x1288, 'h'],
  [0x1290, 'n'],
  [0x1298, 'ny'],
  [0x12a0, ''],
  [0x12a8, 'k'],
  [0x12b0, 'k'],
  [0x12b8, 'k'],
  [0x12c0, 'k'],
  [0x12c8, 'w'],
  [0x12d0, ''],
  [0x12d8, 'z'],
  [0x12e0, 'zh'],
  [0x12e8, 'y'],
  [0x12f0, 'd'],
  [0x12f8, 'j'],
  [0x1300, 'j'],
  [0x1308, 'g'],
  [0x1310, 'g'],
  [0x1318, 'ng'],
  [0x1320, 't'],
  [0x1328, 'ch'],
  [0x1330, 'p'],
  [0x1338, 'ts'],
  [0x1340, 'ts'],
  [0x1348, 'f'],
  [0x1350, 'p'],
];

const ETHIOPIC_VOWELS = ['e', 'u', 'i', 'a', 'e', 'i', 'o', 'wa'];
const ETHIOPIC_GLOTTAL_VOWELS = ['a', 'u', 'i', 'a', 'e', 'i', 'o', 'wa'];

const ETHIOPIC_LABIALIZED = {
  0x120e: 'lwa', 0x121e: 'mwa', 0x122e: 'rwa', 0x1236: 'swa', 0x123e: 'shwa',
  0x1266: 'bwa', 0x1276: 'twa', 0x127e: 'chwa', 0x1296: 'nwa', 0x129e: 'nywa',
  0x12de: 'zwa', 0x12e6: 'zhwa', 0x12f6: 'dwa', 0x1306: 'jwa', 0x1326: 'twa',
  0x132e: 'chwa', 0x1336: 'pwa', 0x133e: 'tswa', 0x134e: 'fwa',
  0x124b: 'kwa', 0x128b: 'hwa', 0x12b3: 'kwa', 0x1313: 'gwa',
};

const ETHIOPIC_PUNCT = {
  0x1361: ' ',
  0x1362: '. ',
  0x1363: ', ',
  0x1364: '; ',
  0x1365: ': ',
  0x1366: ': ',
  0x1367: '? ',
  0x1368: '. ',
};

/**
 * Transliterates Ethiopic/Amharic text into readable phonetic Latin syllables
 * so devices without a native am-ET TTS pack can still speak Amharic aloud.
 */
export function transliterateEthiopicToPhonetic(text = '') {
  if (!/[\u1200-\u137F]/.test(text)) return text;

  let out = '';
  for (const ch of text) {
    const code = ch.codePointAt(0);
    if (ETHIOPIC_PUNCT[code]) {
      out += ETHIOPIC_PUNCT[code];
      continue;
    }
    if (ETHIOPIC_LABIALIZED[code]) {
      out += ETHIOPIC_LABIALIZED[code];
      continue;
    }
    if (code >= 0x1369 && code <= 0x1371) {
      out += String(code - 0x1368);
      continue;
    }
    if (code >= 0x1200 && code <= 0x1357) {
      let matched = false;
      for (const [base, cons] of ETHIOPIC_BASES) {
        if (code >= base && code < base + 8) {
          const order = code - base;
          const vowels = cons === '' ? ETHIOPIC_GLOTTAL_VOWELS : ETHIOPIC_VOWELS;
          if (order === 5) {
            out += cons ? `${cons}i` : 'i';
          } else {
            out += `${cons}${vowels[order] || ''}`;
          }
          matched = true;
          break;
        }
      }
      if (!matched) out += ch;
      continue;
    }
    out += ch;
  }
  return out.replace(/\s+/g, ' ').trim();
}

export function normalizeLangTag(lang = '') {
  const parts = String(lang).replace(/_/g, '-').split('-').filter(Boolean);
  if (parts.length === 0) return '';
  if (parts.length === 1) return parts[0].toLowerCase();
  return `${parts[0].toLowerCase()}-${parts[1].toUpperCase()}`;
}

export function formatAccentLabel(lang) {
  const norm = normalizeLangTag(lang);
  if (!norm) return 'System default';
  return ACCENT_LABELS[norm] || norm;
}

export function inferVoiceGender(voice) {
  const haystack = `${voice?.name || ''} ${voice?.voiceURI || ''}`.toLowerCase();
  if (!haystack.trim()) return 'neutral';

  if (/\bfemale\b/.test(haystack)) return 'female';
  if (/\bmale\b/.test(haystack)) return 'male';

  const tokens = haystack.split(/[^a-z0-9]+/).filter(Boolean);
  if (tokens.some((t) => FEMALE_HINTS.includes(t))) return 'female';
  if (tokens.some((t) => MALE_HINTS.includes(t))) return 'male';
  return 'neutral';
}

export function getAvailableAccents(voices = []) {
  const seen = new Set(Object.keys(ACCENT_LABELS).filter((k) => k !== 'auto'));
  for (const v of voices) {
    const norm = normalizeLangTag(v.lang);
    if (norm) seen.add(norm);
  }
  return [
    { value: 'auto', label: ACCENT_LABELS.auto },
    ...[...seen].map((code) => ({
      value: code,
      label: formatAccentLabel(code),
      installedCount: voices.filter((v) => normalizeLangTag(v.lang) === code).length,
    })),
  ];
}

export function filterVoicesByPreferences(voices = [], { accent = 'auto', gender = 'any' } = {}) {
  const targetAccent = accent && accent !== 'auto' ? normalizeLangTag(accent) : '';
  const targetPrefix = targetAccent ? targetAccent.split('-')[0] : '';
  const hasRegion = targetAccent.includes('-');

  return voices.filter((v) => {
    const vLang = normalizeLangTag(v.lang);
    const vPrefix = vLang.split('-')[0];
    if (targetAccent && (hasRegion ? vLang !== targetAccent : vPrefix !== targetPrefix)) {
      return false;
    }
    if (gender && gender !== 'any') {
      return inferVoiceGender(v) === gender;
    }
    return true;
  });
}

export function resolveBestVoice(voices = [], { voiceURI = '', accent = 'auto', gender = 'any' } = {}) {
  const targetAccent = accent && accent !== 'auto' ? normalizeLangTag(accent) : '';
  const targetLangPrefix = targetAccent ? targetAccent.split('-')[0] : '';
  const targetGender = gender || 'any';

  if (voiceURI) {
    const explicit = voices.find((v) => v.voiceURI === voiceURI);
    if (explicit) {
      const vg = inferVoiceGender(explicit);
      const eLang = normalizeLangTag(explicit.lang);
      const exactAccentMatch = !targetAccent || eLang === targetAccent;
      const exactLangMatch = !targetLangPrefix || eLang.split('-')[0] === targetLangPrefix;
      const exactGenderMatch = targetGender === 'any' || vg === targetGender;
      return {
        voice: explicit,
        pitch: computePitchAdjustment(targetGender, vg),
        exactAccentMatch,
        exactLangMatch,
        exactGenderMatch,
        detectedGender: vg,
      };
    }
  }

  if (!voices.length) {
    return {
      voice: null,
      pitch: computePitchAdjustment(targetGender, 'neutral'),
      exactAccentMatch: false,
      exactLangMatch: false,
      exactGenderMatch: targetGender === 'any',
      detectedGender: 'neutral',
    };
  }

  let bestVoice = null;
  let bestScore = -Infinity;

  for (const v of voices) {
    const vLang = normalizeLangTag(v.lang);
    const vPrefix = vLang.split('-')[0];
    const vg = inferVoiceGender(v);
    let score = 0;

    if (targetAccent) {
      if (vLang === targetAccent) score += 200;
      else if (vPrefix === targetLangPrefix) score += 50;
      else score -= 100;
    } else if (v.default) {
      score += 20;
    }

    if (targetGender !== 'any') {
      if (vg === targetGender) score += 80;
      else if (vg === 'neutral') score += 20;
      else score -= 20;
    }

    if (/natural|neural|online/i.test(v.name || '')) score += 8;
    if (vLang.startsWith('en') && !targetAccent) score += 5;

    if (score > bestScore) {
      bestScore = score;
      bestVoice = v;
    }
  }

  const detectedGender = inferVoiceGender(bestVoice);
  const bestLang = normalizeLangTag(bestVoice?.lang);
  const exactAccentMatch = !targetAccent || bestLang === targetAccent;
  const exactLangMatch = !targetLangPrefix || bestLang.split('-')[0] === targetLangPrefix;
  const exactGenderMatch = targetGender === 'any' || detectedGender === targetGender;

  return {
    voice: bestVoice,
    pitch: computePitchAdjustment(targetGender, detectedGender),
    exactAccentMatch,
    exactLangMatch,
    exactGenderMatch,
    detectedGender,
  };
}

function computePitchAdjustment(targetGender, matchedVoiceGender) {
  if (targetGender === 'female') {
    return matchedVoiceGender === 'female' ? 1.02 : 1.18;
  }
  if (targetGender === 'male') {
    return matchedVoiceGender === 'male' ? 0.96 : 0.82;
  }
  return 1.0;
}

export function describeResolvedVoice(resolved, targetGender = 'any', targetAccent = 'auto') {
  if (!resolved?.voice) return 'Using system default speech voice';
  const suffix =
    targetGender && targetGender !== 'any' && !resolved.exactGenderMatch
      ? ` • ${targetGender} vocal pitch applied`
      : '';
  const fallbackNote =
    targetAccent && targetAccent !== 'auto' && !resolved.exactLangMatch
      ? ` • Phonetic fallback for ${formatAccentLabel(targetAccent)}`
      : '';
  return `Active voice: ${resolved.voice.name} (${resolved.voice.lang})${suffix}${fallbackNote}`;
}

/**
 * Determines the effective speech accent & spoken text (with Ethiopic phonetic fallback
 * when no native Amharic TTS voice is installed on the device).
 */
export function prepareSpeechPayload(text, voices = [], prefs = {}, appLanguage = 'en') {
  const hasEth = /[\u1200-\u137F]/.test(text || '');
  let effectiveAccent = prefs.accent || 'auto';

  if (effectiveAccent === 'auto') {
    if (hasEth || appLanguage === 'am') {
      effectiveAccent = 'am-ET';
    } else if (appLanguage === 'om') {
      effectiveAccent = 'om-ET';
    }
  }

  const resolved = resolveBestVoice(voices, {
    voiceURI: prefs.voiceURI || '',
    accent: effectiveAccent,
    gender: prefs.gender || 'any',
  });

  const needsEthiopicFallback =
    hasEth && voices.length > 0 && !resolved.exactLangMatch;

  const spokenText = needsEthiopicFallback
    ? transliterateEthiopicToPhonetic(text)
    : text;

  const lang = resolved.voice?.lang || (effectiveAccent !== 'auto' ? effectiveAccent : 'en-US');

  return {
    spokenText,
    resolved,
    lang,
    usedPhoneticFallback: needsEthiopicFallback,
    effectiveAccent,
  };
}

export class NaviTTSEngine {
  constructor({ onStateChange, onParagraphChange, onComplete }) {
    this.onStateChange = onStateChange || (() => {});
    this.onParagraphChange = onParagraphChange || (() => {});
    this.onComplete = onComplete || (() => {});

    this.blocks = [];
    this.currentIndex = 0;
    this.rate = 1.1;
    this.voiceURI = '';
    this.accent = 'auto';
    this.gender = 'any';
    this.language = 'en';
    this.status = 'idle'; // 'idle' | 'speaking' | 'paused'
    this._sessionToken = 0;
  }

  get isSupported() {
    return typeof window !== 'undefined' && 'speechSynthesis' in window;
  }

  getVoices() {
    if (!this.isSupported) return [];
    return window.speechSynthesis.getVoices() || [];
  }

  setRate(newRate) {
    const num = Number(newRate) || 1.1;
    this.rate = Math.max(MIN_SPEECH_SPEED, Math.min(MAX_SPEECH_SPEED, num));
    if (this.status === 'speaking' && this.blocks.length > 0) {
      this._speakFrom(this.currentIndex);
    }
  }

  setLanguage(lang = 'en') {
    this.language = lang || 'en';
  }

  setVoicePreferences({ voiceURI = '', accent = 'auto', gender = 'any', language = null } = {}) {
    this.voiceURI = voiceURI || '';
    this.accent = accent || 'auto';
    this.gender = gender || 'any';
    if (language) this.language = language;
  }

  getResolvedVoiceInfo(overridePrefs = null) {
    const prefs = overridePrefs || {
      voiceURI: this.voiceURI,
      accent: this.accent,
      gender: this.gender,
    };
    return resolveBestVoice(this.getVoices(), prefs);
  }

  _buildUtterance(text, overridePrefs = null) {
    const prefs = overridePrefs || {
      voiceURI: this.voiceURI,
      accent: this.accent,
      gender: this.gender,
    };
    const payload = prepareSpeechPayload(text, this.getVoices(), prefs, this.language);
    const utterance = new SpeechSynthesisUtterance(payload.spokenText);
    utterance.rate = this.rate;
    if (payload.resolved.voice) {
      utterance.voice = payload.resolved.voice;
      utterance.lang = payload.resolved.voice.lang;
    } else {
      utterance.lang = payload.lang;
    }
    utterance.pitch = payload.resolved.pitch;
    return { utterance, payload };
  }

  loadBlocks(speakableBlocks = [], startIndex = 0) {
    this.stop(false);
    this.blocks = speakableBlocks;
    this.currentIndex = Math.max(0, Math.min(startIndex, Math.max(0, speakableBlocks.length - 1)));
  }

  play(startIndex = null) {
    if (this.blocks.length === 0) return false;
    if (startIndex !== null && startIndex >= 0 && startIndex < this.blocks.length) {
      this.currentIndex = startIndex;
    }
    this._speakFrom(this.currentIndex);
    return true;
  }

  speakThenPlay(introText, startIndex = 0) {
    if (!introText) {
      return this.play(startIndex);
    }
    if (!this.isSupported) {
      return this.play(startIndex);
    }
    this._sessionToken += 1;
    const token = this._sessionToken;
    window.speechSynthesis.cancel();
    const { utterance } = this._buildUtterance(introText);

    this.status = 'speaking';
    this.onStateChange('speaking', startIndex);

    utterance.onend = () => {
      if (token !== this._sessionToken || this.status !== 'speaking') return;
      if (this.blocks.length > 0) {
        this._speakFrom(startIndex);
      } else {
        this.status = 'idle';
        this.onStateChange('idle', 0);
      }
    };
    utterance.onerror = () => {
      if (token !== this._sessionToken) return;
      this.status = 'idle';
      this.onStateChange('idle', this.currentIndex);
    };
    window.speechSynthesis.speak(utterance);
    return true;
  }

  pause() {
    if (this.status !== 'speaking') return;
    this._sessionToken += 1;
    if (this.isSupported) {
      window.speechSynthesis.cancel();
    }
    this.status = 'paused';
    this.onStateChange(this.status, this.currentIndex);
  }

  toggle(startIndex = null) {
    if (this.status === 'speaking') {
      this.pause();
    } else {
      this.play(startIndex);
    }
  }

  stop(notify = true) {
    this._sessionToken += 1;
    if (this.isSupported) {
      window.speechSynthesis.cancel();
    }
    this.status = 'idle';
    if (notify) {
      this.onStateChange(this.status, this.currentIndex);
    }
  }

  speakOneShot(text, overridePrefs = null) {
    if (!text) return;
    this._sessionToken += 1;
    const token = this._sessionToken;
    if (!this.isSupported) {
      this.status = 'idle';
      return;
    }
    window.speechSynthesis.cancel();
    const { utterance } = this._buildUtterance(text, overridePrefs);

    this.status = 'speaking';
    this.onStateChange('speaking', this.currentIndex);

    utterance.onend = () => {
      if (token !== this._sessionToken) return;
      this.status = 'idle';
      this.onStateChange('idle', this.currentIndex);
    };
    utterance.onerror = () => {
      if (token !== this._sessionToken) return;
      this.status = 'idle';
      this.onStateChange('idle', this.currentIndex);
    };
    window.speechSynthesis.speak(utterance);
  }

  _speakFrom(index) {
    if (index < 0 || index >= this.blocks.length) {
      this.status = 'idle';
      this.onStateChange('idle', this.currentIndex);
      this.onComplete();
      return;
    }

    this.currentIndex = index;
    this.status = 'speaking';
    this.onParagraphChange(index, this.blocks[index]);
    this.onStateChange('speaking', index);

    if (!this.isSupported) {
      return;
    }

    this._sessionToken += 1;
    const token = this._sessionToken;
    window.speechSynthesis.cancel();

    const block = this.blocks[index];
    const { utterance } = this._buildUtterance(block.text);

    utterance.onend = () => {
      if (token !== this._sessionToken || this.status !== 'speaking') return;
      this._speakFrom(index + 1);
    };

    utterance.onerror = () => {
      if (token !== this._sessionToken) return;
      this.status = 'paused';
      this.onStateChange('paused', this.currentIndex);
    };

    window.speechSynthesis.speak(utterance);
  }
}
