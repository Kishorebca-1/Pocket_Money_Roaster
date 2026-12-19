import type { AiLanguage, DetectedLanguage, DetectedScript } from '../types/index.js';

const BENGALI_RANGE = /[\u0980-\u09FF]/;
const LATIN_RANGE = /[A-Za-z]/;

const BANGLISH_MARKERS = [
  'ami', 'amar', 'amake', 'aj', 'aaj', 'kheyechi', 'khelam', 'khelum', 'kinlam', 'kinechi', 'kinbo',
  'taka', 'takar', 'kemon', 'keno', 'kothay', 'onek', 'onekta', 'beshi', 'khabo', 'khai', 'khacchi',
  'bhai', 'holo', 'hoyeche', 'diyechi', 'diye', 'korechi', 'korte', 'korlam', 'theke', 'lagbe', 'laglo',
  'khub', 'bhalo', 'kharap', 'jol', 'khabar', 'khawar', 'bazar', 'bari', 'office', 'school', 'college',
  'bus', 'rent', 'niyechi', 'nilam', 'gechi', 'gelam', 'chilo', 'chhilo', 'ache', 'achhe', 'meye', 'chele',
] as const;

const HINGLISH_MARKERS = [
  'maine', 'mera', 'meri', 'mere', 'mujhe', 'khaya', 'khaye', 'khai', 'liya', 'liye', 'kharid', 'kharida',
  'kharidi', 'paise', 'paisa', 'rupaye', 'rupee', 'bahut', 'bohot', 'thoda', 'thodi', 'khana', 'khaana',
  'peeya', 'piya', 'pi', 'kyun', 'kya', 'hai', 'hain', 'tha', 'thi', 'gaya', 'gayi', 'kiya', 'kiye',
  'dost', 'doston', 'party', 'subah', 'shaam', 'sham', 'raat', 'auto', 'metro', 'rickshaw', 'bhaiya',
  'yaar', 'abhi', 'aaj', 'kal', 'ko', 'se', 'ka', 'ki', 'ke', 'mein', 'me', 'chala', 'gaya', 'kharch',
  'kharcha', 'bacha', 'bachaya', 'sasta', 'mehenga', 'mast', 'maza', 'masti', 'movie', 'picture',
] as const;

const BANGLISH_SET = new Set<string>(BANGLISH_MARKERS);
const HINGLISH_SET = new Set<string>(HINGLISH_MARKERS);

function words(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

export function detectScript(text: string): DetectedScript {
  const hasBengali = BENGALI_RANGE.test(text);
  const hasLatin = LATIN_RANGE.test(text);
  if (hasBengali && hasLatin) return 'mixed';
  if (hasBengali) return 'bengali';
  return 'latin';
}

export interface LanguageDetection {
  language: DetectedLanguage;
  script: DetectedScript;
}

/**
 * Detects the language of a user message. Uses the user's explicit choice when given.
 * Bengali script input is never transliterated: explicit `bengali` always maps to the
 * Bengali script, and auto-detection preserves whichever script the user typed.
 */
export function detectLanguage(text: string, override: AiLanguage = 'auto'): LanguageDetection {
  const script = detectScript(text);

  if (override === 'bengali') return { language: 'bengali', script: 'bengali' };
  if (override === 'banglish') return { language: 'banglish', script: 'latin' };
  if (override === 'hinglish') return { language: 'hinglish', script: 'latin' };

  if (script === 'bengali' || script === 'mixed') {
    return { language: 'bengali', script };
  }

  const tokens = words(text);
  let banglish = 0;
  let hinglish = 0;
  for (const token of tokens) {
    if (BANGLISH_SET.has(token)) banglish += 1;
    if (HINGLISH_SET.has(token)) hinglish += 1;
  }

  if (banglish > hinglish) return { language: 'banglish', script: 'latin' };
  if (hinglish > banglish) return { language: 'hinglish', script: 'latin' };
  return { language: 'english', script: 'latin' };
}

const SCRIPT_RULES: Record<DetectedLanguage, string> = {
  english: 'Respond in English using Latin script.',
  hinglish: 'Respond in Hinglish (Hindi + English) written in Roman/Latin script, natural and conversational.',
  banglish: 'Respond in Roman Bengali (Banglish), Bengali words written in Latin script. Do NOT use Bengali script.',
  bengali: 'Respond in Bengali using Bengali script (বাংলা অক্ষর). Never transliterate into Roman script.',
};

const ROAST_MODE_RULES: Record<string, string> = {
  friendly: 'Tone: Friendly — playful, warm, light-hearted teasing. Keep it gentle.',
  savage: 'Tone: Savage — clever, sarcastic and properly funny. Sharp but never cruel.',
  ultra_savage: 'Tone: Ultra Savage — dramatic, exaggerated and entertainingly brutal, like a hilarious roast show. Still warm underneath.',
};

export function getScriptInstruction(language: DetectedLanguage): string {
  return SCRIPT_RULES[language];
}

export function getRoastModeInstruction(mode: string): string {
  return ROAST_MODE_RULES[mode] ?? ROAST_MODE_RULES.savage!;
}
