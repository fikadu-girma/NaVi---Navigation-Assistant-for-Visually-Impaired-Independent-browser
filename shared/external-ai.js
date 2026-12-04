import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_ENV_PATH = path.resolve(__dirname, '../.env');

export const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';

/**
 * Loads key=value pairs from .env into process.env without overwriting existing variables.
 */
export function loadEnvFile(envPath = DEFAULT_ENV_PATH) {
  try {
    if (!fs.existsSync(envPath)) return false;
    const raw = fs.readFileSync(envPath, 'utf-8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq === -1) continue;
      const key = trimmed.slice(0, eq).trim();
      let val = trimmed.slice(eq + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (key && !(key in process.env)) {
        process.env[key] = val;
      }
    }
    return true;
  } catch {
    return false;
  }
}

export function getExternalAiDefaults() {
  const hasGeminiKey = Boolean(process.env.GEMINI_API_KEY?.trim());
  const configured = (process.env.NAVI_AI_PROVIDER || '').trim().toLowerCase();
  const defaultProvider = configured || (hasGeminiKey ? 'gemini' : 'local');
  const defaultGeminiModel = process.env.NAVI_GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
  return {
    defaultProvider,
    hasGeminiKey,
    defaultGeminiModel,
  };
}

export async function handleExternalAI({
  provider,
  apiKey,
  endpoint,
  model,
  pageTitle,
  pageContext,
  question,
  language = 'en',
  fetchImpl = fetch,
}) {
  const langInstruction =
    language === 'am'
      ? 'Respond in clear, natural Amharic (አማርኛ).'
      : language === 'om'
      ? 'Respond in clear, natural Afaan Oromo (Afaan Oromoo).'
      : 'Respond in clear, natural English.';
  const systemPrompt = `You are Navi AI, an accessible web assistant for blind and visually impaired users. ${langInstruction} Answer concisely, calmly, and directly in plain text suitable for text-to-speech. Never ask for or reference private form data.`;
  const userPrompt = `Webpage title: ${pageTitle || 'Webpage'}\n\nRelevant page content:\n${(pageContext || '').slice(0, 6000)}\n\nUser request: ${question}`;

  if (provider === 'ollama') {
    const url = `${(endpoint || 'http://127.0.0.1:11434').replace(/\/$/, '')}/api/chat`;
    const res = await fetchImpl(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: model || 'llama3.2',
        stream: false,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
    });
    if (!res.ok) throw new Error(`Ollama returned ${res.status}`);
    const data = await res.json();
    return data.message?.content || 'No response from Ollama.';
  }

  if (provider === 'gemini') {
    const effectiveKey = (apiKey || process.env.GEMINI_API_KEY || '').trim();
    if (!effectiveKey) throw new Error('Gemini API key is required.');
    const targetModel = (model || process.env.NAVI_GEMINI_MODEL || DEFAULT_GEMINI_MODEL).trim();
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(targetModel)}:generateContent?key=${encodeURIComponent(effectiveKey)}`;
    const res = await fetchImpl(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }] }],
      }),
    });
    if (!res.ok) {
      const errBody = await res.text().catch(() => '');
      throw new Error(`Gemini returned ${res.status}${errBody ? `: ${errBody.slice(0, 180)}` : ''}`);
    }
    const data = await res.json();
    return data.candidates?.[0]?.content?.parts?.[0]?.text || 'No response from Gemini.';
  }

  if (provider === 'openai') {
    const effectiveKey = (apiKey || process.env.OPENAI_API_KEY || '').trim();
    if (!effectiveKey) throw new Error('OpenAI-compatible API key is required.');
    const url = `${(endpoint || 'https://api.openai.com/v1').replace(/\/$/, '')}/chat/completions`;
    const res = await fetchImpl(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${effectiveKey}`,
      },
      body: JSON.stringify({
        model: model || 'gpt-4o-mini',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
    });
    if (!res.ok) throw new Error(`API returned ${res.status}`);
    const data = await res.json();
    return data.choices?.[0]?.message?.content || 'No response from provider.';
  }

  throw new Error('Unsupported AI provider.');
}
