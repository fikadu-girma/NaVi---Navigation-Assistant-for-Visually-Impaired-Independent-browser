/**
 * Multilingual Online & Offline Voice-Guided Exam Engine for Navi Browser.
 * Supports English (en), Amharic (am), and Afaan Oromo (om).
 * Extracts ordered questions from HTML exam pages, JSON/text/PDF exams,
 * or generated study quizzes from PDF books & PowerPoint decks.
 */

import { normalizeAppLanguage } from './i18n.js';

function cleanText(t) {
  return (t || '').replace(/\s+/g, ' ').trim();
}

function hasEthiopic(t) {
  return /[\u1200-\u137F]/.test(t || '');
}

function resolveActionUrl(rawAction, pageUrl) {
  if (!rawAction) return pageUrl;
  try {
    return new URL(rawAction, pageUrl).toString();
  } catch {
    return rawAction;
  }
}

function getPromptFromContainer(doc, box) {
  const labelledBy = box.getAttribute?.('aria-labelledby');
  if (labelledBy) {
    const parts = labelledBy
      .split(/\s+/)
      .map((id) => cleanText(doc.getElementById?.(id)?.textContent || ''))
      .filter(Boolean);
    if (parts.length > 0) return parts.join(' ');
  }
  const ariaLabel = cleanText(box.getAttribute?.('aria-label') || '');
  if (ariaLabel) return ariaLabel;

  const promptEl =
    box.querySelector('legend, h2, h3, h4, .qtext, .prompt, .question-text, [role="heading"]') ||
    box.querySelector('p, .title, label');
  return cleanText(promptEl?.textContent || '');
}

/**
 * Extract structured questions from an HTML Document (Accessible HTML forms,
 * Google/Microsoft Forms ARIA radiogroups, Moodle/Canvas quizzes, etc.).
 */
export function extractExamFromDocument(doc, pageUrl) {
  if (!doc) return null;
  const title = cleanText(doc.title) || 'Online Exam';
  const questions = [];
  const usedInputs = new Set();

  const containers = [
    ...doc.querySelectorAll(
      'fieldset, [role="radiogroup"], [role="listitem"], .question, .que, [data-question], .quiz-question, .exam-question, .form-group'
    ),
  ];

  for (const box of containers) {
    if (questions.length >= 100) break;

    const nativeRadios = [...box.querySelectorAll('input[type="radio"]')].filter((el) => !usedInputs.has(el));
    const nativeCheckboxes = [...box.querySelectorAll('input[type="checkbox"]')].filter((el) => !usedInputs.has(el));
    const ariaRadios = [...box.querySelectorAll('[role="radio"]')].filter((el) => !usedInputs.has(el));
    const ariaCheckboxes = [...box.querySelectorAll('[role="checkbox"]')].filter((el) => !usedInputs.has(el));
    const textInput = [...box.querySelectorAll('textarea, input[type="text"], input[type="number"], select, [role="textbox"]')].find(
      (el) => !usedInputs.has(el)
    );

    const radios = nativeRadios.length > 0 ? nativeRadios : ariaRadios;
    const checkboxes = nativeCheckboxes.length > 0 ? nativeCheckboxes : ariaCheckboxes;

    if (radios.length === 0 && checkboxes.length === 0 && !textInput) continue;

    const prompt = getPromptFromContainer(doc, box);
    if (!prompt) continue;

    if (radios.length > 0 || checkboxes.length > 0) {
      const inputs = radios.length > 0 ? radios : checkboxes;
      const type = radios.length > 0 ? 'mcq' : 'checkbox';
      const options = [];
      inputs.forEach((inp, idx) => {
        usedInputs.add(inp);
        const inpId = inp.getAttribute?.('id');
        const explicitLabel = inpId ? doc.querySelector(`label[for="${inpId}"]`) : null;
        const parentLabel = inp.closest ? inp.closest('label') : null;
        const label =
          cleanText(
            explicitLabel?.textContent ||
              parentLabel?.textContent ||
              inp.getAttribute?.('aria-label') ||
              inp.getAttribute?.('data-value') ||
              inp.textContent ||
              inp.value ||
              ''
          ) || `Option ${String.fromCharCode(65 + idx)}`;
        options.push({
          key: String.fromCharCode(65 + idx),
          label,
          value: inp.getAttribute?.('value') || inp.getAttribute?.('data-value') || label,
          inputName: inp.getAttribute?.('name') || `q-${questions.length + 1}`,
          inputId: inpId || '',
        });
      });

      questions.push({
        index: questions.length + 1,
        id: `q-${questions.length + 1}`,
        prompt,
        type,
        inputName: inputs[0].getAttribute?.('name') || `q-${questions.length + 1}`,
        options,
        selectedAnswer: null,
        confirmed: false,
      });
    } else if (textInput) {
      usedInputs.add(textInput);
      const isSelect = textInput.tagName?.toLowerCase() === 'select';
      const options = isSelect
        ? [...textInput.querySelectorAll('option')]
            .filter((o) => cleanText(o.textContent) && o.getAttribute('value') !== '')
            .map((o, idx) => ({
              key: String.fromCharCode(65 + idx),
              label: cleanText(o.textContent),
              value: o.getAttribute('value') || cleanText(o.textContent),
              inputName: textInput.getAttribute('name') || `q-${questions.length + 1}`,
            }))
        : [];

      questions.push({
        index: questions.length + 1,
        id: `q-${questions.length + 1}`,
        prompt,
        type: isSelect && options.length > 0 ? 'mcq' : 'text',
        inputName: textInput.getAttribute?.('name') || `q-${questions.length + 1}`,
        options,
        selectedAnswer: null,
        confirmed: false,
      });
    }
  }

  const remainingRadios = [...doc.querySelectorAll('input[type="radio"]')].filter((el) => !usedInputs.has(el));
  const byName = new Map();
  for (const r of remainingRadios) {
    const name = r.getAttribute('name') || 'radio-group';
    if (!byName.has(name)) byName.set(name, []);
    byName.get(name).push(r);
  }
  for (const [name, group] of byName.entries()) {
    if (questions.length >= 100) break;
    const first = group[0];
    const prevBlock = first.closest('div, section, li, p')?.previousElementSibling || first.parentElement;
    const prompt =
      cleanText(first.getAttribute('aria-label') || '') ||
      cleanText(prevBlock?.textContent || '') ||
      `Question ${questions.length + 1}`;
    const options = group.map((inp, idx) => {
      usedInputs.add(inp);
      const inpId = inp.getAttribute('id');
      const explicitLabel = inpId ? doc.querySelector(`label[for="${inpId}"]`) : null;
      const parentLabel = inp.closest ? inp.closest('label') : null;
      const label =
        cleanText(explicitLabel?.textContent || parentLabel?.textContent || inp.value || '') ||
        `Option ${String.fromCharCode(65 + idx)}`;
      return {
        key: String.fromCharCode(65 + idx),
        label,
        value: inp.getAttribute('value') || label,
        inputName: name,
        inputId: inpId || '',
      };
    });
    questions.push({
      index: questions.length + 1,
      id: `q-${questions.length + 1}`,
      prompt,
      type: 'mcq',
      inputName: name,
      options,
      selectedAnswer: null,
      confirmed: false,
    });
  }

  if (questions.length === 0) {
    return null;
  }

  const form = doc.querySelector('form');
  const rawAction = form?.getAttribute('action') || '';
  return {
    title,
    url: pageUrl,
    isOffline: pageUrl.startsWith('navi://') || pageUrl.startsWith('file://'),
    formAction: rawAction ? resolveActionUrl(rawAction, pageUrl) : pageUrl,
    formMethod: (form?.getAttribute('method') || 'POST').toUpperCase(),
    questions,
    submitted: false,
    submissionReceipt: null,
  };
}

const ETHIOPIC_OPT_TO_LATIN = {
  ሀ: 'A',
  ለ: 'B',
  ሐ: 'C',
  መ: 'D',
};

function mapOptionKey(rawKey) {
  const k = String(rawKey || '').trim();
  if (ETHIOPIC_OPT_TO_LATIN[k]) return ETHIOPIC_OPT_TO_LATIN[k];
  return k.toUpperCase();
}

/**
 * Parse plain text, Markdown, or PDF-extracted exam papers into structured ordered questions.
 * Supports English, Amharic (ጥያቄ / ሀ-መ / መልስ), and Afaan Oromo (Gaaffii / A-D / Deebii).
 */
export function extractExamFromText(title, rawText, url = 'navi://offline-exam') {
  if (!rawText) return null;

  const trimmed = rawText.trim();
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed);
      const list = Array.isArray(parsed) ? parsed : parsed.questions;
      if (Array.isArray(list) && list.length > 0) {
        const questions = list.map((q, idx) => ({
          index: idx + 1,
          id: `q-${idx + 1}`,
          prompt: cleanText(q.prompt || q.question || ''),
          type: Array.isArray(q.options) && q.options.length > 0 ? 'mcq' : 'text',
          inputName: `q-${idx + 1}`,
          options: (q.options || []).map((opt, oIdx) =>
            typeof opt === 'string'
              ? { key: String.fromCharCode(65 + oIdx), label: opt, value: String.fromCharCode(65 + oIdx) }
              : {
                  key: opt.key || String.fromCharCode(65 + oIdx),
                  label: opt.label || opt.text || String(opt),
                  value: opt.value || opt.key || String.fromCharCode(65 + oIdx),
                }
          ),
          correctAnswer: q.answer || q.correctAnswer || null,
          selectedAnswer: null,
          confirmed: false,
        }));
        return {
          title: parsed.title || title || 'Offline Exam',
          url,
          isOffline: true,
          questions,
          submitted: false,
          submissionReceipt: null,
        };
      }
    } catch {
      // Not valid JSON, continue with text parser
    }
  }

  const lines = rawText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const questions = [];
  let current = null;

  for (const line of lines) {
    const qMatch = line.match(/^(?:Question\s+|Q\.?\s*|ጥያቄ\s+|Gaaffii\s+)?(\d+)[.):፦]\s+(.+)$/i);
    const optMatch =
      line.match(/^\(?([A-Da-dሀለሐመ])\)\s+(.+)$/) ||
      line.match(/^([A-Da-dሀለሐመ])[.):፦]\s+(.+)$/);

    if (qMatch && !optMatch) {
      if (current) questions.push(current);
      current = {
        index: questions.length + 1,
        id: `q-${questions.length + 1}`,
        prompt: cleanText(qMatch[2]),
        type: 'text',
        inputName: `q-${questions.length + 1}`,
        options: [],
        correctAnswer: null,
        selectedAnswer: null,
        confirmed: false,
      };
      continue;
    }

    if (optMatch && current) {
      current.type = 'mcq';
      const key = mapOptionKey(optMatch[1]);
      current.options.push({
        key,
        label: cleanText(optMatch[2]),
        value: key,
      });
      continue;
    }

    const ansKeyMatch = line.match(/^(?:Answer|Correct|መልስ|ትክክለኛ መልስ|Deebii)\s*[:፦]\s*([A-Da-dሀለሐመ]|.+)$/i);
    if (ansKeyMatch && current) {
      const val = cleanText(ansKeyMatch[1]);
      current.correctAnswer = /^[A-Da-dሀለሐመ]$/.test(val) ? mapOptionKey(val) : val;
    }
  }

  if (current) questions.push(current);
  if (questions.length < 1) return null;

  return {
    title: title || 'Document Exam',
    url,
    isOffline: true,
    questions,
    submitted: false,
    submissionReceipt: null,
  };
}

/**
 * Generates an interactive study quiz from an opened PDF book, PowerPoint deck, or web article.
 * Works with English, Amharic (Ethiopic), and Afaan Oromo content.
 */
export function generateStudyQuizFromPage(page, lang = 'en') {
  const code = normalizeAppLanguage(lang);
  const paras = (page?.blocks || []).filter(
    (b) => b.type === 'paragraph' && b.text.length > (hasEthiopic(b.text) ? 25 : 60)
  );
  if (paras.length === 0) return null;

  const questions = [];
  const candidateSentences = [];

  for (const p of paras) {
    const sents = p.text
      .split(/(?<=[.!?።፧])\s+/)
      .filter((s) => s.length > (hasEthiopic(s) ? 20 : 45) && s.length < 220);
    for (const s of sents) {
      candidateSentences.push({ sentence: s, section: p.sectionTitle || page.title });
    }
  }

  const pickDistractors = (correctWord, sentenceIsEthiopic) => {
    const pool = sentenceIsEthiopic
      ? ['ብርሃን', 'ባሕር', 'ተደራሽነት', 'መረጃ', 'ቴክኖሎጂ', 'ሳይንስ', 'ትምህርት', 'ተፈጥሮ']
      : code === 'om'
      ? ['ifaa', 'galaana', 'dhaqqabummaa', 'odeeffannoo', 'teeknooloojii', 'saayinsii', 'barnoota', 'uumama']
      : ['photosynthesis', 'bioluminescence', 'accessibility', 'navigation', 'wavelength', 'architecture', 'algorithm', 'spectrum', 'ecosystem', 'radiation'];
    return pool
      .filter((w) => w.toLowerCase() !== correctWord.toLowerCase())
      .slice(0, 3)
      .map((w) => (hasEthiopic(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)));
  };

  for (let i = 0; i < Math.min(5, candidateSentences.length); i++) {
    const { sentence, section } = candidateSentences[i];
    const isEth = hasEthiopic(sentence);
    const words = isEth
      ? sentence.match(/[\u1200-\u137F]{3,}/g) || []
      : sentence.match(/\b[A-Za-z']{6,}\b/g) || [];
    const skipList = ['because', 'through', 'between', 'within', 'during', 'another', 'akkasumas', 'keessatti', 'irratti'];
    const targetWord = words.find((w) => !skipList.includes(w.toLowerCase()));
    if (!targetWord) continue;

    const blanked = sentence.replace(targetWord, '_____');
    const distractors = pickDistractors(targetWord, isEth);
    const rawOptions = [targetWord, ...distractors];
    const shift = i % rawOptions.length;
    const rotated = [...rawOptions.slice(shift), ...rawOptions.slice(0, shift)];
    const correctIdx = rotated.indexOf(targetWord);
    const correctKey = String.fromCharCode(65 + correctIdx);

    const prompt =
      code === 'am'
        ? `ከ ${section}፦ ዓረፍተ ነገሩን ያሟሉ — "${blanked}"`
        : code === 'om'
        ? `${section} irraa: Hima kana guuti — "${blanked}"`
        : `From ${section}: Complete this study concept — "${blanked}"`;

    questions.push({
      index: questions.length + 1,
      id: `q-${questions.length + 1}`,
      prompt,
      type: 'mcq',
      inputName: `study-q-${questions.length + 1}`,
      options: rotated.map((opt, idx) => ({
        key: String.fromCharCode(65 + idx),
        label: opt,
        value: String.fromCharCode(65 + idx),
      })),
      correctAnswer: correctKey,
      selectedAnswer: null,
      confirmed: false,
    });
  }

  if (questions.length === 0) return null;

  const titlePrefix =
    code === 'am' ? 'የጥናት ፈተና፦ ' : code === 'om' ? 'Qormaata Qo\'annoo: ' : 'Study Quiz: ';

  return {
    title: `${titlePrefix}${page.title}`,
    url: `navi://study-quiz`,
    isOffline: true,
    questions,
    submitted: false,
    submissionReceipt: null,
  };
}

export function formatQuestionForSpeech(question, totalQuestions, lang = 'en') {
  const code = normalizeAppLanguage(lang);
  if (!question) {
    if (code === 'am') return 'ምንም ጥያቄ አልተመረጠም።';
    if (code === 'om') return 'Gaaffiin hin filatamne.';
    return 'No question selected.';
  }

  if (code === 'am') {
    const header = `ጥያቄ ${question.index} ከ ${totalQuestions}፦ ${question.prompt}`;
    if (question.options && question.options.length > 0) {
      const opts = question.options.map((o) => `ምርጫ ${o.key}፦ ${o.label}`).join('። ');
      const status = question.confirmed ? ` አሁን የተመዘገበ መልስ፦ ${question.selectedAnswer}።` : '';
      return `${header}። ${opts}።${status} መልስ እና ምርጫዎን ይናገሩ፣ ለምሳሌ መልስ A።`;
    }
    const status = question.confirmed ? ` አሁን የተመዘገበ መልስ፦ ${question.selectedAnswer}።` : '';
    return `${header}።${status} መልስ እና የእርስዎን መልስ ይናገሩ።`;
  }

  if (code === 'om') {
    const header = `Gaaffii ${question.index} / ${totalQuestions}: ${question.prompt}`;
    if (question.options && question.options.length > 0) {
      const opts = question.options.map((o) => `Filannoo ${o.key}: ${o.label}`).join('. ');
      const status = question.confirmed ? ` Deebii amma galmaa'e: ${question.selectedAnswer}.` : '';
      return `${header}. ${opts}.${status} Deebii fi filannoo kee dubbadhu, fakkeenyaaf deebii A.`;
    }
    const status = question.confirmed ? ` Deebii amma galmaa'e: ${question.selectedAnswer}.` : '';
    return `${header}.${status} Deebii kee dubbadhu.`;
  }

  const header = `Question ${question.index} of ${totalQuestions}: ${question.prompt}`;
  if (question.options && question.options.length > 0) {
    const opts = question.options.map((o) => `Option ${o.key}: ${o.label}`).join('. ');
    const status = question.confirmed
      ? ` Currently recorded answer: ${question.selectedAnswer}.`
      : '';
    return `${header}. ${opts}.${status} Say answer followed by your choice, for example answer A.`;
  }
  const status = question.confirmed
    ? ` Currently recorded answer: ${question.selectedAnswer}.`
    : '';
  return `${header}.${status} Say answer followed by your response.`;
}

export function formatExamReviewSpeech(exam, lang = 'en') {
  const code = normalizeAppLanguage(lang);
  if (!exam?.questions?.length) {
    if (code === 'am') return 'ምንም የፈተና ጥያቄዎች የሉም።';
    if (code === 'om') return 'Gaaffileen qormaataa hin jiran.';
    return 'No exam questions available.';
  }
  const answeredCount = exam.questions.filter((q) => q.confirmed).length;

  if (code === 'am') {
    const summary = exam.questions
      .map((q) => {
        if (!q.confirmed) return `ጥያቄ ${q.index}፦ ገና አልተመለሰም`;
        const opt = q.options?.find((o) => o.key === q.selectedAnswer || o.value === q.selectedAnswer);
        const ansDesc = opt ? `ምርጫ ${opt.key}፣ ${opt.label}` : q.selectedAnswer;
        return `ጥያቄ ${q.index}፦ ${ansDesc}`;
      })
      .join('። ');
    return `የ${exam.title} ግምገማ። ${answeredCount} ከ ${exam.questions.length} ጥያቄዎች ተመልሰዋል። ${summary}። ዝግጁ ሲሆኑ ፈተናውን አስገባ ይበሉ።`;
  }

  if (code === 'om') {
    const summary = exam.questions
      .map((q) => {
        if (!q.confirmed) return `Gaaffii ${q.index}: hin deebi'in`;
        const opt = q.options?.find((o) => o.key === q.selectedAnswer || o.value === q.selectedAnswer);
        const ansDesc = opt ? `Filannoo ${opt.key}, ${opt.label}` : q.selectedAnswer;
        return `Gaaffii ${q.index}: ${ansDesc}`;
      })
      .join('. ');
    return `Ilaalcha qormaata ${exam.title}. Gaaffilee ${answeredCount} / ${exam.questions.length} deebi'aniiru. ${summary}. Yeroo qophooftu qormaata ergi jedhi.`;
  }

  const summary = exam.questions
    .map((q) => {
      if (!q.confirmed) return `Question ${q.index}: not answered yet`;
      const opt = q.options?.find((o) => o.key === q.selectedAnswer || o.value === q.selectedAnswer);
      const ansDesc = opt ? `Option ${opt.key}, ${opt.label}` : q.selectedAnswer;
      return `Question ${q.index}: ${ansDesc}`;
    })
    .join('. ');
  return `Exam review for ${exam.title}. ${answeredCount} of ${exam.questions.length} questions answered. ${summary}. Say submit exam when ready.`;
}

export function gradeAndSummarizeSubmission(exam, lang = 'en') {
  const code = normalizeAppLanguage(lang);
  const total = exam.questions.length;
  const answered = exam.questions.filter((q) => q.confirmed).length;
  let gradable = 0;
  let correct = 0;

  for (const q of exam.questions) {
    if (q.correctAnswer) {
      gradable += 1;
      const expected = String(q.correctAnswer).trim().toLowerCase();
      const actual = String(q.selectedAnswer || '').trim().toLowerCase();
      if (actual && actual === expected) {
        correct += 1;
      }
    }
  }

  const submittedAt = new Date().toISOString();
  const timeStr = new Date(submittedAt).toLocaleTimeString();

  let spokenReceipt;
  if (code === 'am') {
    const scoreLine = gradable > 0 ? ` ውጤት፦ ${correct} ከ ${gradable} ትክክል።` : '';
    spokenReceipt = `ፈተናው በ${timeStr} በተሳካ ሁኔታ ገብቷል። ${answered} ከ ${total} መልሶች ተመዝግበዋል።${scoreLine}`;
  } else if (code === 'om') {
    const scoreLine = gradable > 0 ? ` Qabxii: ${correct} / ${gradable} sirrii.` : '';
    spokenReceipt = `Qormaanni sa'aatii ${timeStr} irratti milkaa'inaan ergameera. Deebiiwwan ${answered} / ${total} galmaa'aniiru.${scoreLine}`;
  } else {
    const scoreLine = gradable > 0 ? ` Score: ${correct} out of ${gradable} correct.` : '';
    spokenReceipt = `Exam submitted successfully at ${timeStr}. Recorded ${answered} of ${total} answers.${scoreLine}`;
  }

  return {
    submittedAt,
    answered,
    total,
    gradable,
    correct,
    spokenReceipt,
  };
}

/**
 * Parses spoken responses during an active Exam session (English, Amharic, Afaan Oromo).
 */
export function parseExamVoiceReply(transcript, currentQuestion, hasPendingAnswer = false, pendingSubmit = false) {
  const raw = cleanText(transcript);
  const text = raw.toLowerCase().replace(/[።፧.!?]+$/g, '').trim();
  if (!text) return null;

  if (pendingSubmit) {
    if (/^(confirm|confirm submit|yes|yes submit|submit|submit exam|finalize|አረጋግጥ|ማስገባቱን አረጋግጥ|አዎ|አዎ አስገባ|ላክ|mirkaneessi|erguu mirkaneessi|eeyyee|ergi)$/.test(text)) {
      return { intent: 'exam_confirm_submit' };
    }
    if (/^(cancel|no|wait|go back|review|change|ሰርዝ|አይ|ተመለስ|ቀይር|haqi|lakki|duubatti|jijjiiri)$/.test(text)) {
      return { intent: 'exam_cancel_submit' };
    }
  }

  if (hasPendingAnswer) {
    if (/^(confirm|confirm answer|yes|yes confirm|save|save answer|record|record it|correct|that is right|አረጋግጥ|መልሱን አረጋግጥ|አዎ|አስቀምጥ|ትክክል ነው|mirkaneessi|deebii mirkaneessi|eeyyee|olkaa'i|sirriidha)$/.test(text)) {
      return { intent: 'exam_confirm_answer' };
    }
    if (/^(cancel|no|change|change answer|retry|try again|wrong|clear|ሰርዝ|አይ|መልስ ቀይር|ቀይር|እንደገና|haqi|lakki|deebii jijjiiri|jijjiiri)$/.test(text)) {
      return { intent: 'exam_cancel_answer' };
    }
  }

  if (/^(repeat|repeat question|read question|read again|ድገም|ጥያቄውን ድገም|ጥያቄውን አንብብ|irra deebi'i|gaaffii dubbisi)$/.test(text)) {
    return { intent: 'exam_repeat' };
  }
  if (/^(next|next question|skip question|ቀጣይ|ቀጣይ ጥያቄ|gaaffii itti aanu|itti aanu)$/.test(text)) {
    return { intent: 'exam_next' };
  }
  if (/^(previous|prev|previous question|last question|ቀዳሚ|ቀዳሚ ጥያቄ|gaaffii darbe|darbe)$/.test(text)) {
    return { intent: 'exam_prev' };
  }
  if (/^(review|review answers|read my answers|check answers|ገምግም|መልሶችን ገምግም|deebiiwwan ilaali|ilaali)$/.test(text)) {
    return { intent: 'exam_review' };
  }
  if (/^(submit|submit exam|finish exam|done with exam|አስገባ|ፈተናውን አስገባ|ጨርሻለሁ|ergi|qormaata ergi|xumureera)$/.test(text)) {
    return { intent: 'exam_request_submit' };
  }
  if (/^(exit exam|close exam|stop exam|ከፈተና ውጣ|ፈተና ዝጋ|qormaata keessaa bahi|qormaata dhaabi)$/.test(text)) {
    return { intent: 'exam_exit' };
  }

  const gotoMatch = text.match(/^(?:go to |open |ወደ |gara )?(?:question|ጥያቄ|gaaffii)\s*#?(\d+)$/);
  if (gotoMatch) {
    return { intent: 'exam_goto', index: Number(gotoMatch[1]) - 1 };
  }

  const optExplicit = text.match(
    /^(?:answer|option|choose|select|pick|it is|i choose|መልስ|ምርጫ|deebii|filannoo)?\s*(?:option\s*|ምርጫ\s*|filannoo\s*)?([a-dሀለሐመ])$/i
  );
  if (optExplicit && currentQuestion?.options?.length) {
    const key = mapOptionKey(optExplicit[1]);
    const found = currentQuestion.options.find((o) => o.key === key);
    if (found) {
      return { intent: 'exam_propose_answer', answer: found.key, label: `Option ${found.key}: ${found.label}` };
    }
  }

  const answerPhrase = raw.match(/^(?:my answer is|the answer is|answer|reply|write|type|መልሴ|መልስ|deebiin koo|deebii)\s+(.+)$/i);
  if (answerPhrase) {
    const ans = cleanText(answerPhrase[1]);
    if (currentQuestion?.options?.length) {
      const mappedKey = /^[a-dሀለሐመ]$/i.test(ans) ? mapOptionKey(ans) : ans;
      const matchedOpt = currentQuestion.options.find(
        (o) => o.label.toLowerCase().includes(ans.toLowerCase()) || o.key.toLowerCase() === mappedKey.toLowerCase()
      );
      if (matchedOpt) {
        return { intent: 'exam_propose_answer', answer: matchedOpt.key, label: `Option ${matchedOpt.key}: ${matchedOpt.label}` };
      }
    }
    return { intent: 'exam_propose_answer', answer: ans, label: ans };
  }

  if (currentQuestion?.type === 'text' && !/^(go back|stop|pause|dark mode|light mode|new tab|close tab)/.test(text)) {
    return { intent: 'exam_propose_answer', answer: raw, label: raw };
  }

  return null;
}
