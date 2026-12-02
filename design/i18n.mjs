// Shared language infrastructure. No storage writes, remote translation or price mutation.
export const languages = Object.freeze(['de', 'en']);
export const languageNames = Object.freeze({de: 'Deutsch', en: 'English'});
export const localeFor = language => language === 'en' ? 'en-GB' : 'de-DE';
export const languageFor = value => languages.includes(value) ? value : null;

export function formatPersonUnit(value, language = 'de') {
  const english=language==='en';
  return String(value)
    .replace(/(?:\bpro\s+)?\b1\s+(?:erwachsener|erwachsene(?:\s+person)?|adult)\b/gi,
      english?'per adult':'pro erwachsene Person')
    .replace(/(?:\bpro\s+)?\b1\s+Person\b/gi,english?'per person':'pro Person');
}

export function resolveLanguage({search = '', saved = null, browserLanguages = []} = {}) {
  const explicit = languageFor(new URLSearchParams(search).get('lang'));
  if (explicit) return explicit;
  const stored = languageFor(saved);
  if (stored) return stored;
  for (const value of browserLanguages) {
    if (typeof value !== 'string') continue;
    const language = languageFor(value.toLowerCase().split('-')[0]);
    if (language) return language;
  }
  return 'de';
}

export function languageLink(href, language, baseUrl) {
  if (!languageFor(language)) return href;
  try {
    const base = new URL(baseUrl), url = new URL(href, base);
    // Do not pass a UI preference to source/merchant links or another app.
    const directory = base.pathname.slice(0, base.pathname.lastIndexOf('/') + 1);
    if (!['http:', 'https:'].includes(url.protocol) || url.origin !== base.origin || !url.pathname.startsWith(directory)) return href;
    url.searchParams.set('lang', language);
    return url.pathname + url.search + url.hash;
  } catch { return href; }
}

export function formatAmount(value, language = 'de', {fixed = false} = {}) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return null;
  if (value > 0 && value < .01) return language === 'en' ? '<0.01' : '<0,01';
  return new Intl.NumberFormat(localeFor(language), {minimumFractionDigits: fixed ? 2 : 0, maximumFractionDigits: 2}).format(value);
}

export function formatDate(value, language = 'de') {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(value + 'T00:00:00Z');
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) return null;
  return new Intl.DateTimeFormat(localeFor(language), {day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC'}).format(date);
}

export function translate(messages, language, key, values = {}) {
  const text = messages[languageFor(language) || 'de']?.[key];
  if (typeof text !== 'string') throw new Error('Missing UI translation: ' + language + '/' + key);
  return text.replace(/\{([A-Za-z][A-Za-z0-9_]*)\}/g, (_, name) => {
    if (!Object.hasOwn(values, name)) throw new Error('Missing UI value: ' + name);
    return String(values[name]);
  });
}

const editorialFields = new Set(['name', 'unit', 'conditions', 'purchaseNote']);
export function editorialText(record, field, language, translations = {}) {
  if (!editorialFields.has(field)) throw new Error('Not a translatable editorial field: ' + field);
  const original = record?.[field];
  if (typeof original !== 'string') return {text: '', language: null, translated: false, state: 'missing'};
  if (language !== 'en') return {text: original, language: 'de', translated: false, state: 'original'};
  const entry = translations[record.id]?.[field];
  // A source edit invalidates that field's translation. Original facts stay untouched.
  if (entry?.sourceText === original && typeof entry.text === 'string' && entry.text.trim()) {
    return {text: entry.text, language: 'en', translated: true, state: 'translated'};
  }
  return {text: original, language: 'de', translated: false, state: entry ? 'stale' : 'untranslated'};
}
