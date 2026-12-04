/**
 * Text-to-Speech engine for Navi Browser.
 * Manages paragraph-by-paragraph narration, accent & gender voice selection,
 * speed adjustments, and one-shot announcements.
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
};

const FEMALE_HINTS = [
  'female', 'woman', 'girl', 'zira', 'hazel', 'susan', 'catherine', 'linda',
  'heera', 'aria', 'jenny', 'sonia', 'libby', 'natasha', 'clara', 'neerja',
  'molly', 'emily', 'maisie', 'michelle', 'ana', 'samantha', 'victoria',
  'karen', 'moira', 'tessa', 'fiona', 'serena', 'allison', 'ava', 'kate',
  'veena', 'lekha', 'ellen', 'amelie', 'aurelie', 'monica', 'paulina',
];

const MALE_HINTS = [
  'male', 'man', 'boy', 'david', 'mark', 'george', 'james', 'richard',
  'ravi', 'sean', 'guy', 'ryan', 'william', 'liam', 'prabhat', 'mitchell',
  'connor', 'luke', 'christopher', 'eric', 'steffan', 'roger', 'alex',
  'daniel', 'fred', 'oliver', 'rishi', 'aaron', 'arthur', 'gordon', 'lee',
  'thomas', 'jorge', 'diego', 'carlos',
];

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

  // Check explicit 'female' before 'male' since 'female' contains 'male'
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

  return voices.filter((v) => {
    const vLang = normalizeLangTag(v.lang);
    if (targetAccent && vLang !== targetAccent) {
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
      const exactAccentMatch = !targetAccent || normalizeLangTag(explicit.lang) === targetAccent;
      const exactGenderMatch = targetGender === 'any' || vg === targetGender;
      return {
        voice: explicit,
        pitch: computePitchAdjustment(targetGender, vg),
        exactAccentMatch,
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
  const exactAccentMatch = !targetAccent || normalizeLangTag(bestVoice?.lang) === targetAccent;
  const exactGenderMatch = targetGender === 'any' || detectedGender === targetGender;

  return {
    voice: bestVoice,
    pitch: computePitchAdjustment(targetGender, detectedGender),
    exactAccentMatch,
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

export function describeResolvedVoice(resolved, targetGender = 'any') {
  if (!resolved?.voice) return 'Using system default speech voice';
  const suffix =
    targetGender && targetGender !== 'any' && !resolved.exactGenderMatch
      ? ` • ${targetGender} vocal pitch applied`
      : '';
  return `Active voice: ${resolved.voice.name} (${resolved.voice.lang})${suffix}`;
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

  setVoicePreferences({ voiceURI = '', accent = 'auto', gender = 'any' } = {}) {
    this.voiceURI = voiceURI || '';
    this.accent = accent || 'auto';
    this.gender = gender || 'any';
  }

  getResolvedVoiceInfo(overridePrefs = null) {
    const prefs = overridePrefs || {
      voiceURI: this.voiceURI,
      accent: this.accent,
      gender: this.gender,
    };
    return resolveBestVoice(this.getVoices(), prefs);
  }

  _configureUtterance(utterance, overridePrefs = null) {
    utterance.rate = this.rate;
    const resolved = this.getResolvedVoiceInfo(overridePrefs);
    if (resolved.voice) {
      utterance.voice = resolved.voice;
      utterance.lang = resolved.voice.lang;
    } else if (this.accent && this.accent !== 'auto') {
      utterance.lang = this.accent;
    }
    utterance.pitch = resolved.pitch;
    return resolved;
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
    const utterance = new SpeechSynthesisUtterance(introText);
    this._configureUtterance(utterance);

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
    const utterance = new SpeechSynthesisUtterance(text);
    this._configureUtterance(utterance, overridePrefs);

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
    const utterance = new SpeechSynthesisUtterance(block.text);
    this._configureUtterance(utterance);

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
