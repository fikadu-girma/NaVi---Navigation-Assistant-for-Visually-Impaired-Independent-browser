/**
 * Multilingual Voice Command Engine using Web Speech Recognition
 * with accessible error handling for English (en-US), Amharic (am-ET), and Afaan Oromo (om-ET).
 */

export function mapLanguageToRecognitionLocale(lang = 'en') {
  const raw = String(lang || '').toLowerCase();
  if (raw.startsWith('am')) return 'am-ET';
  if (raw.startsWith('om')) return 'om-ET';
  return 'en-US';
}

export class NaviVoiceEngine {
  constructor({ onListeningChange, onResult, onError }) {
    this.onListeningChange = onListeningChange || (() => {});
    this.onResult = onResult || (() => {});
    this.onError = onError || (() => {});
    this.isListening = false;
    this.recognition = null;
    this.lang = 'en-US';
  }

  setLanguage(lang = 'en') {
    this.lang = mapLanguageToRecognitionLocale(lang);
  }

  get isSupported() {
    if (typeof window === 'undefined') return false;
    return Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
  }

  start() {
    if (!this.isSupported) {
      this.onError('Speech recognition is unavailable in this environment. Type a command in the voice bar instead.');
      return false;
    }

    if (this.isListening) {
      this.stop();
      return false;
    }

    try {
      const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
      const rec = new SpeechRec();
      rec.lang = this.lang || 'en-US';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.continuous = false;

      rec.onstart = () => {
        this.isListening = true;
        this.onListeningChange(true);
      };

      rec.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript || '';
        this.isListening = false;
        this.onListeningChange(false);
        if (transcript.trim()) {
          this.onResult(transcript.trim());
        }
      };

      rec.onerror = (event) => {
        this.isListening = false;
        this.onListeningChange(false);
        const msgMap = {
          'not-allowed': 'Microphone permission blocked. Allow microphone access or type a command.',
          'no-speech': 'No speech heard. Press M or select Speak command to try again.',
          network: 'Voice recognition service offline. Type your command in the voice palette instead.',
          'audio-capture': 'No microphone detected. Type your command in the voice palette instead.',
          'language-not-supported': `Speech recognition for ${this.lang} is unavailable on this device. Type your command in the voice bar instead.`,
        };
        this.onError(msgMap[event.error] || `Microphone stopped (${event.error}). Press M to try again.`);
      };

      rec.onend = () => {
        if (this.isListening) {
          this.isListening = false;
          this.onListeningChange(false);
        }
      };

      this.recognition = rec;
      rec.start();
      return true;
    } catch (err) {
      this.isListening = false;
      this.onListeningChange(false);
      this.onError(`Unable to start microphone: ${err.message}`);
      return false;
    }
  }

  stop() {
    if (this.recognition) {
      try {
        this.recognition.stop();
      } catch {
        // ignore
      }
    }
    this.isListening = false;
    this.onListeningChange(false);
  }
}
