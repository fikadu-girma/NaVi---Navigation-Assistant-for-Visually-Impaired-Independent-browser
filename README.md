# Navi Browser — Browse Beyond Sight

**Navi** (*Navigation Assistant for Visually Impaired*) is an independent, AI-powered accessible web browser designed for both **desktop computers** (Windows, macOS, Linux via Electron + Chromium) and **mobile devices** (Android & iOS via Capacitor + responsive PWA companion).

## Key Capabilities

- **Dual Browsing Modes (Switch Anytime)**
  - **Reader View:** High-contrast, distraction-free reading column with semantic landmarks, clickable headings, inline links, and synthesized **AI Image Description** cards.
  - **Live Web View:** Real Chromium engine (`<webview>` on desktop) with injected accessibility overrides (High Contrast Light/Dark, Dyslexia-friendly spacing, strong focus rings, and live spoken paragraph highlighting).
  - **Split View:** Side-by-side Live Website + Reader/AI Sync.
- **Voice Command & Text-to-Speech**
  - **Speak Command (`M`):** Natural voice navigation (`"go to wikipedia.org"`, `"search solar eclipses"`, `"read page"`, `"next heading"`, `"summarize page"`, `"dark mode"`, `"switch to tab 2"`) with an accessible typed fallback bar.
  - **Read Aloud (`Space`):** Paragraph-by-paragraph TTS playback (`0.9x`–`2.0x`), speed controls, voice selector, and live `aria-live="polite"` status announcements.
- **On-Device AI Assistant (`A`)**
  - Works out of the box with zero API keys required: **Page Summary**, **Explain Simply**, **List Headings**, **Key Terms**, **Image Descriptions**, and grounded **Q&A** with section citations.
  - Optional external provider support (Ollama local LLM, Gemini, or OpenAI-compatible API) in Settings. Form inputs are never sent to AI providers.
- **Independent Browser Features**
  - Multi-tab browsing (`Ctrl+T`, `Ctrl+W`), back/forward history, unified URL & DuckDuckGo/Wikipedia search omnibox (`Ctrl+L`), persistent bookmarks & history, and **Privacy Tracker Shield**.

## Running Navi Browser

### 1. Desktop Browser (Electron + Chromium)
```bash
npm install
npm start
```

### 2. Mobile Companion / Web Standalone Server
```bash
npm run build
npm run server
# Open http://localhost:4173 on desktop or http://<your-lan-ip>:4173 on your phone
```

### 3. Android Mobile App (Capacitor)
```bash
npm run mobile:android
npx cap open android
```

## Testing
```bash
npm test
```
