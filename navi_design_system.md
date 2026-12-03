---
name: "Navi — Accessible Browser Design System"
description: "High-contrast, tactile, and voice-first design system for Navi, an AI-powered accessible web browser."
---

## Overview

Navi ("Browse Beyond Sight.") is an intelligent, accessible desktop web browser built primarily for blind, low-vision, keyboard-first, and screen-reader users. The interface balances calm editorial clarity with unmistakable interactive affordances: high-contrast typography, generous hit targets, clear keyboard shortcut badges, and an always-reachable voice and speech control bar. Every surface prioritizes legibility, predictable ARIA landmarks, and instant spoken or visual state feedback without decorative clutter.

## Colors

The palette pairs a deep, high-contrast **Crimson Focus** primary (`#780026` / `#9F1239`) with a calm **Cyan-Teal** secondary (`#006781`) for AI assistant and live speech indicators. Warm off-white surfaces (`#FFF8F7` and `#FFFFFF`) reduce glare while maintaining crisp WCAG AA/AAA text contrast (`#251819`).

- **Primary:** Reserved for primary browser actions, active microphone state, and key focus rings.
- **Secondary:** Signals AI explanations, spoken playback progress, and image description cards.
- **Tertiary:** Confirms safe, verified, or completed accessibility actions.
- **Error:** Flags invalid URLs, form errors, or microphone permission blocks, always paired with an icon and spoken/text explanation.

```yaml
colors:
  light:
    primary: "#780026"
    on-primary: "#FFFFFF"
    primary-container: "#9F1239"
    on-primary-container: "#FFADB6"
    secondary: "#006781"
    on-secondary: "#FFFFFF"
    secondary-container: "#8FDFFF"
    on-secondary-container: "#00647D"
    tertiary: "#004231"
    on-tertiary: "#FFFFFF"
    tertiary-container: "#005C45"
    on-tertiary-container: "#88D2B5"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
    error-container: "#FFDAD6"
    on-error-container: "#93000A"
    background: "#FFF8F7"
    on-background: "#251819"
    surface: "#FFF8F7"
    surface-dim: "#EDD4D5"
    surface-bright: "#FFF8F7"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#FFF0F0"
    surface-container: "#FFE9EA"
    surface-container-high: "#FCE2E3"
    surface-container-highest: "#F6DDDE"
    on-surface: "#251819"
    surface-variant: "#FDDADC"
    on-surface-variant: "#594143"
    outline: "#8C7072"
    outline-variant: "#E0BEC1"
    inverse-surface: "#3C2C2E"
    inverse-on-surface: "#FFECED"
    inverse-primary: "#FFB2BA"
  dark:
    primary: "#FFB2BA"
    on-primary: "#670020"
    primary-container: "#9F1239"
    on-primary-container: "#FFADB6"
    secondary: "#81D1F0"
    on-secondary: "#003544"
    secondary-container: "#006F8A"
    on-secondary-container: "#BEEBFF"
    tertiary: "#8BD5B8"
    on-tertiary: "#003829"
    tertiary-container: "#005C45"
    on-tertiary-container: "#88D2B5"
    error: "#FFB4AB"
    on-error: "#690005"
    error-container: "#93000A"
    on-error-container: "#FFDAD6"
    background: "#1D1011"
    on-background: "#F6DDDE"
    surface: "#1D1011"
    surface-dim: "#1D1011"
    surface-bright: "#453536"
    surface-container-lowest: "#170B0C"
    surface-container-low: "#251819"
    surface-container: "#2A1C1D"
    surface-container-high: "#352627"
    surface-container-highest: "#413132"
    on-surface: "#F6DDDE"
    surface-variant: "#594143"
    on-surface-variant: "#E0BEC1"
    outline: "#A8898C"
    outline-variant: "#594143"
    inverse-surface: "#F6DDDE"
    inverse-on-surface: "#3C2C2E"
    inverse-primary: "#B32446"
```

## Typography

Navi uses **Work Sans** for clear, geometric UI headings and navigation landmarks, **Source Sans 3** for high-legibility webpage body copy and AI explanations, and **Source Code Pro** for URLs, keyboard shortcut keycaps, and ARIA landmark tags. Sizes are tuned for effortless scanning at 100%–200% zoom.

```yaml
typography:
  display-lg:
    fontFamily: "Work Sans"
    fontSize: 40px
    fontWeight: 700
    lineHeight: 48px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Work Sans"
    fontSize: 30px
    fontWeight: 700
    lineHeight: 38px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Work Sans"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Work Sans"
    fontSize: 22px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: 0px
  title-lg:
    fontFamily: "Work Sans"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  title-md:
    fontFamily: "Work Sans"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Source Sans 3"
    fontSize: 18px
    fontWeight: 400
    lineHeight: 28px
    letterSpacing: 0px
  body-md:
    fontFamily: "Source Sans 3"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Source Sans 3"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Work Sans"
    fontSize: 15px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0.1px
  label-md:
    fontFamily: "Work Sans"
    fontSize: 13px
    fontWeight: 600
    lineHeight: 18px
    letterSpacing: 0.2px
  label-sm:
    fontFamily: "Work Sans"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.25px
  mono-md:
    fontFamily: "Source Code Pro"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0px
  mono-sm:
    fontFamily: "Source Code Pro"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.25px
```

## Layout & Spacing

Desktop browser layout (`1280px`+) uses a **Command-Top + Focused Reader** structure: a unified top browser & voice/speech bar (`surface-container-low`), a centered high-contrast webpage reader (`max-w-prose` / `720px–780px` reading column on `surface-container-lowest`), and a right-hand collapsible AI Assistant & Image Description drawer (`360px–400px`). A strict `4px` / `8px` spacing grid keeps hit targets at `44px–48px` minimum height while preserving compact utility density.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 40px
  page-margin: 24px
```

## Elevation & Depth

Navi uses **Tonal Layers + Crisp 1px/2px Outlines** rather than heavy drop shadows. Background chrome sits on `surface` / `surface-container-low`, interactive cards sit on `surface-container-lowest` with `outline-variant` (`1px`) borders, and active/spoken-highlight blocks use a `2px` `primary` or `secondary` border with a soft tonal container fill (`primary-container` or `surface-container`). Focus states always render a clear `2px` high-contrast ring.

## Shapes

Navi uses **Soft Pill** geometry: `16px` (`rounded-lg`) for webpage reader cards and AI assistant panels, `12px` (`rounded-md`) for inputs and secondary cards, and full pill (`rounded-full`) for voice microphone, speech playback, and quick-prompt chips so tactile controls are immediately distinguishable from static content.

```yaml
rounded:
  sm: 6px
  DEFAULT: 10px
  md: 12px
  lg: 16px
  xl: 24px
  full: 9999px
```

## Motion & Micro-interaction

Motion is crisp, predictable, and strictly respects `prefers-reduced-motion`. Interactive button presses and focus transitions resolve in `100ms`, while the AI Assistant drawer and spoken-paragraph highlight transitions settle in `200ms`. Nothing loops or pulses decoratively; active microphone state uses a clear static badge and solid color shift rather than distracting animations.

```yaml
motion:
  state-change:
    duration: 100ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 200ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone of voice:** Calm, direct, and reassuring — written to sound natural when read aloud by a screen reader or TTS voice. Avoid marketing buzzwords or vague status text.
- **Capitalisation:** Sentence case for headings, buttons, and AI responses; Title Case only for proper nouns and product names.
- **Terminology:** Use "Speak command" (not "Dictate"), "Read page" (not "Listen"), "AI Assistant" (not "Copilot"), and "Image description" (not "Alt text preview").
- **Button and action labels:** Action-oriented verb phrases paired with keyboard shortcut keycaps where relevant (e.g., `Pause reading`, `Summarize page`, `Describe image`).
- **Empty, loading, and error states:** Always state what happened and the single next action (e.g., "Microphone muted. Press M or select Start voice command to speak.").

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Chip** → `@components/chip.html` — `chip-action`, `chip-input`, `chip-with-icon`
- **Searchbar** → `@components/searchbar.html` — `searchbar-standard`, `searchbar-with-suggestions`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`
