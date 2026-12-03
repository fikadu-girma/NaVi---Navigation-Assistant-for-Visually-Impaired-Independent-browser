/**
 * Text-to-Speech engine for Navi Browser.
 * Manages paragraph-by-paragraph narration, speed adjustments, and one-shot announcements.
 */

export const SPEECH_SPEEDS = [0.9, 1.0, 1.1, 1.25, 1.5, 1.75, 2.0];

export class NaviTTSEngine {
  constructor({ onStateChange, onParagraphChange, onComplete }) {
    this.onStateChange = onStateChange || (() => {});
    this.onParagraphChange = onParagraphChange || (() => {});
    this.onComplete = onComplete || (() => {});

    this.blocks = [];
    this.currentIndex = 0;
    this.rate = 1.1;
    this.voiceURI = '';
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
    this.rate = Number(newRate) || 1.1;
    if (this.status === 'speaking' && this.blocks.length > 0) {
      this._speakFrom(this.currentIndex);
    }
  }

  setVoice(voiceURI) {
    this.voiceURI = voiceURI || '';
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

  speakOneShot(text) {
    if (!text) return;
    this._sessionToken += 1;
    const token = this._sessionToken;
    if (!this.isSupported) {
      this.status = 'idle';
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = this.rate;
    const chosenVoice = this.getVoices().find((v) => v.voiceURI === this.voiceURI);
    if (chosenVoice) utterance.voice = chosenVoice;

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
    utterance.rate = this.rate;
    const chosenVoice = this.getVoices().find((v) => v.voiceURI === this.voiceURI);
    if (chosenVoice) utterance.voice = chosenVoice;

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
