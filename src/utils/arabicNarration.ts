export interface AndroidArabicTtsBridge {
  getVoicesJson: () => string;
  speak: (id: string, text: string, rate: number, pitch: number, voiceName: string) => boolean;
  stop: () => void;
}

export interface AndroidTtsEventPayload {
  id: string;
  event: 'start' | 'done' | 'error';
  error?: string;
}

declare global {
  interface Window {
    AndroidArabicTTS?: AndroidArabicTtsBridge;
    __onAndroidTtsEvent?: (payload: AndroidTtsEventPayload) => void;
  }
}

export interface ArabicVoiceOption {
  name: string;
  lang: string;
  label: string;
  source: 'android' | 'web';
  localService?: boolean;
  webVoice?: SpeechSynthesisVoice;
}

export interface ArabicNarratorProfile {
  id: string;
  name: string;
  subtitle: string;
  preferredLangs: string[];
  pitch: number;
  rateMultiplier: number;
}

export const ARABIC_NARRATOR_PROFILES: ArabicNarratorProfile[] = [
  {
    id: 'historian-calm',
    name: 'الراوي التاريخي الرصين',
    subtitle: 'نبرة وقورة متزنة — مثالية للسير والأحداث الكبرى',
    preferredLangs: ['ar-sa', 'ar-xa', 'ar-jo', 'ar-eg', 'ar'],
    pitch: 0.94,
    rateMultiplier: 0.96,
  },
  {
    id: 'documentary-fusha',
    name: 'المعلّق الوثائقي الفصيح',
    subtitle: 'إلقاء واضح مشرق — مناسب للوثائق والمواثيق',
    preferredLangs: ['ar-sa', 'ar-ae', 'ar-xa', 'ar-eg', 'ar'],
    pitch: 1.0,
    rateMultiplier: 1.0,
  },
  {
    id: 'epic-battler',
    name: 'راوي الملاحم والفتوحات',
    subtitle: 'إيقاع حماسي متدفق — مناسب للمعارك والفتوحات',
    preferredLangs: ['ar-eg', 'ar-sa', 'ar-sy', 'ar'],
    pitch: 1.04,
    rateMultiplier: 1.04,
  },
  {
    id: 'manuscript-sage',
    name: 'القارئ التراثي الهادئ',
    subtitle: 'تلاوة متأنية مريحة للاستماع الطويل',
    preferredLangs: ['ar-sa', 'ar-kw', 'ar-eg', 'ar'],
    pitch: 0.89,
    rateMultiplier: 0.9,
  },
];

const ARABIC_LANG_RE = /^ar(?:[-_][a-z0-9]+)*$/i;

/**
 * Strictly validates that a voice locale/language is Arabic (`ar*`).
 * Never accepts `en*` or any non-Arabic language.
 */
export function isStrictArabicLang(lang?: string | null): boolean {
  if (!lang) return false;
  const normalized = lang.trim().toLowerCase().replace(/_/g, '-');
  return ARABIC_LANG_RE.test(normalized);
}

export function isAndroidTtsBridgePresent(): boolean {
  return typeof window !== 'undefined' && Boolean(window.AndroidArabicTTS);
}

const LOCALE_LABELS: Record<string, string> = {
  'ar-sa': 'العربية — السعودية',
  'ar-eg': 'العربية — مصر',
  'ar-ae': 'العربية — الإمارات',
  'ar-jo': 'العربية — الأردن',
  'ar-kw': 'العربية — الكويت',
  'ar-qa': 'العربية — قطر',
  'ar-lb': 'العربية — لبنان',
  'ar-ma': 'العربية — المغرب',
  'ar-xa': 'العربية الفصحى',
  ar: 'العربية',
};

function formatArabicVoiceLabel(name: string, lang: string): string {
  const norm = lang.trim().toLowerCase().replace(/_/g, '-');
  const regionLabel = LOCALE_LABELS[norm] || `العربية (${lang})`;
  const shortName = name
    .replace(/Microsoft\s+/i, '')
    .replace(/Google\s+/i, '')
    .replace(/\s*\(Natural\)/i, ' طبيعي')
    .trim();
  return shortName ? `${shortName} — ${regionLabel}` : regionLabel;
}

function voicePriorityScore(lang: string, preferredLangs: string[]): number {
  const norm = lang.trim().toLowerCase().replace(/_/g, '-');
  const idx = preferredLangs.findIndex((p) => norm === p || norm.startsWith(p));
  if (idx !== -1) return idx;
  if (norm.startsWith('ar-sa')) return 10;
  if (norm.startsWith('ar-eg')) return 11;
  if (norm.startsWith('ar-ae')) return 12;
  return 20;
}

export interface AndroidVoicesSnapshot {
  ready: boolean;
  arabicSupported: boolean;
  voices: ArabicVoiceOption[];
}

export function getAndroidArabicVoicesSnapshot(): AndroidVoicesSnapshot {
  if (!isAndroidTtsBridgePresent()) {
    return { ready: false, arabicSupported: false, voices: [] };
  }
  try {
    const raw = window.AndroidArabicTTS!.getVoicesJson();
    const parsed = JSON.parse(raw || '{}') as {
      ready?: boolean;
      arabicSupported?: boolean;
      voices?: Array<{
        name?: string;
        locale?: string;
        label?: string;
        networkRequired?: boolean;
      }>;
    };
    const strictVoices: ArabicVoiceOption[] = (parsed.voices || [])
      .filter((v) => isStrictArabicLang(v.locale))
      .map((v) => {
        const lang = (v.locale || 'ar-SA').trim();
        const name = (v.name || 'default-ar-SA').trim();
        return {
          name,
          lang,
          label: v.label || formatArabicVoiceLabel(name, lang),
          source: 'android' as const,
          localService: !v.networkRequired,
        };
      });

    return {
      ready: Boolean(parsed.ready),
      arabicSupported: Boolean(parsed.arabicSupported) && strictVoices.length > 0,
      voices: strictVoices,
    };
  } catch {
    return { ready: false, arabicSupported: false, voices: [] };
  }
}

export function getStrictArabicWebVoices(): ArabicVoiceOption[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return [];
  }
  const all = window.speechSynthesis.getVoices() || [];
  // Strictly filter for ar* languages only — never fall back to voices[0] or non-Arabic voices
  return all
    .filter((v) => isStrictArabicLang(v.lang))
    .map((v) => ({
      name: v.name,
      lang: v.lang,
      label: formatArabicVoiceLabel(v.name, v.lang),
      source: 'web' as const,
      localService: v.localService,
      webVoice: v,
    }));
}

export function pickBestArabicVoice(
  voices: ArabicVoiceOption[],
  profile: ArabicNarratorProfile,
  preferredVoiceName?: string
): ArabicVoiceOption | null {
  const strict = voices.filter((v) => isStrictArabicLang(v.lang));
  if (strict.length === 0) return null;

  if (preferredVoiceName) {
    const exact = strict.find((v) => v.name === preferredVoiceName);
    if (exact) return exact;
  }

  const sorted = [...strict].sort((a, b) => {
    const localDiff = Number(Boolean(b.localService)) - Number(Boolean(a.localService));
    const scoreA = voicePriorityScore(a.lang, profile.preferredLangs);
    const scoreB = voicePriorityScore(b.lang, profile.preferredLangs);
    if (scoreA !== scoreB) return scoreA - scoreB;
    return localDiff;
  });

  return sorted[0] || null;
}

export function prepareArabicSpeechText(text: string): string {
  return text
    .replace(/[«»"""]/g, ' ')
    .replace(/[﴿﴾()[\]]/g, ' ')
    .replace(/ﷺ/g, 'صلى الله عليه وسلم')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Splits long Arabic paragraphs into ~200-char chunks along natural Arabic punctuation
 * so Web Speech API and Android TTS play smoothly without timeouts or truncation.
 */
export function chunkArabicText(rawText: string, maxLen = 200): string[] {
  const cleaned = prepareArabicSpeechText(rawText);
  if (!cleaned) return [];
  if (cleaned.length <= maxLen) return [cleaned];

  // Split keeping punctuation attached to the preceding clause
  const rawSegments = cleaned
    .split(/(?<=[.؟!؛،:\n—])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  let buffer = '';

  const pushWordWrapped = (longSegment: string) => {
    const words = longSegment.split(/\s+/);
    let current = '';
    for (const word of words) {
      if (!current) {
        current = word;
      } else if (current.length + 1 + word.length <= maxLen) {
        current += ' ' + word;
      } else {
        chunks.push(current);
        current = word;
      }
    }
    if (current) chunks.push(current);
  };

  for (const seg of rawSegments) {
    if (seg.length > maxLen) {
      if (buffer) {
        chunks.push(buffer);
        buffer = '';
      }
      pushWordWrapped(seg);
      continue;
    }

    if (!buffer) {
      buffer = seg;
    } else if (buffer.length + 1 + seg.length <= maxLen) {
      buffer += ' ' + seg;
    } else {
      chunks.push(buffer);
      buffer = seg;
    }
  }

  if (buffer) chunks.push(buffer);
  return chunks;
}
